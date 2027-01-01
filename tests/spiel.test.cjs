// Ausführen mit: node tests/spiel.test.cjs (nur Entwicklung, kein Build-Schritt).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');

class Element {
  constructor() { this.value = ''; this.hidden = false; this.disabled = false; this.textContent = ''; this.events = {}; this.options = []; this.classList = { add() {}, remove() {} }; this.style = {}; }
  addEventListener(name, fn) { this.events[name] = fn; }
  replaceChildren(...options) { this.options = options; this.value = options[0]?.value || ''; }
  add(option) { this.options.push(option); if (!this.value) this.value = option.value; }
  showModal() { this.open = true; } close() { this.open = false; }
  getBoundingClientRect() { return this.bounds || {width: 720, height: 648}; }
  setAttribute(name, value) { (this.attributes ||= {})[name] = value; }
  focus() {} setPointerCapture() {} remove() {}
}
async function boot(extra = {}) {
  const elements = new Map();
  const get = id => { if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id); };
  get('thinking').value = '2';
  get('canvas').getContext = () => new Proxy({}, { get: (_, key) => key === 'measureText' ? text => ({width: text.length * 10}) : () => {} });
  const events = {}, docEvents = {};
  // Vollbild wird nur nachgebildet, wenn ein Test es anfordert – sonst kennt
  // das Dokument kein documentElement und der Knopf muss verborgen bleiben.
  const vollbild = extra.vollbild ? {aktiv:false, optionen:null, fehler:extra.vollbild.fehler,
    element: { requestFullscreen(optionen) {
      if (vollbild.fehler) return Promise.reject(Error('abgelehnt'));
      vollbild.aktiv = true; vollbild.optionen = optionen; return Promise.resolve();
    } } } : null;
  const storage = extra.storage instanceof Map ? extra.storage : new Map(Object.entries(extra.storage || {}));
  const localStorage = extra.storageDefekt
    ? { getItem() { throw Error('gesperrt'); }, setItem() { throw Error('gesperrt'); } }
    : { getItem: key => storage.has(key) ? storage.get(key) : null, setItem: (key,value) => storage.set(key,String(value)) };
  const fehlendeBilder = extra.fehlendeBilder || [];
  const context = vm.createContext({ localStorage, console, setTimeout, clearTimeout, requestAnimationFrame() {},
    matchMedia: query => ({ matches: !!extra.displayMode && query.includes(`display-mode: ${extra.displayMode}`) }),
    Option: function(text, value) { this.text = text; this.value = value; },
    Image: class { set src(value) { this.naturalWidth = 100; this.naturalHeight = 100;
      queueMicrotask(() => fehlendeBilder.some(name => value.includes(name)) ? this.onerror() : this.onload()); } },
    document: { hidden: false, getElementById: get, querySelector: get, addEventListener(name,fn) { docEvents[name] = fn; }, createElement: () => new Element(),
      documentElement: vollbild ? vollbild.element : undefined,
      get fullscreenElement() { return vollbild && vollbild.aktiv ? vollbild.element : null; },
      exitFullscreen: vollbild ? () => { vollbild.aktiv = false; return Promise.resolve(); } : undefined,
      head: { append(script) {
      queueMicrotask(() => { try {
        const code = extra[script.src] ?? fs.readFileSync(path.join(root, script.src), 'utf8');
        vm.runInContext(code, context); script.onload();
      } catch (_) { script.onerror(); } });
    } } }
  });
  context.window = context;
  context.addEventListener = (name,fn) => { events[name] = fn; };
  vm.runInContext(fs.readFileSync(path.join(root,'aufgaben.js'),'utf8'), context);
  if (extra.catalog) context.KRONK_KATALOG.push(extra.catalog);
  let source = fs.readFileSync(path.join(root,'spiel.js'),'utf8');
  source = source.replace('  init();', `  window.test = {
    resizeCanvas, draw, start, step, pause, chooseTopic, updateGrades, updateTopics, updateSelected, validate, makeRow,
    get state() { return {mode, questions, index, score, camera, row, oldRows, player, hold, thinking, apexUsed, spielart, sinkt, laufzeit}; },
    keys, pointers, constants: {W,H,GAP,GRAVITY,JUMP,SPEED,ROW_Y,SINK_TIME,SINK_SPEED,HOVER},
    position(x, y, vy) { player.x=x; player.y=y; player.vy=vy; },
    fixture(q) { selected = {id:'test', fach:'Test', klasse:5, thema:'Test', data:{mischen:false,fragen:q}}; mode='ready'; }
  }; window.ready = init();`);
  vm.runInContext(source, context);
  await context.ready;
  return {t:context.test, get, events, docEvents, context, storage, vollbild};
}
module.exports = (async () => {
  const {t,get,events,docEvents,context} = await boot();
  assert.equal(t.state.mode,'ready');
  assert.deepEqual(get('subject').options.map(o=>o.value),['Deutsch','Mathematik','Religion']);
  assert.equal(t.state.thinking,2);
  get('grade').value='6'; t.updateTopics();
  assert.equal(get('topic').options.length,2);
  get('topic').value='deutsch-6-satzglieder'; t.updateSelected(); t.start();
  assert.equal(t.state.questions.length,20);
  assert.ok(context.KRONK_SAMMLUNGEN['deutsch-6-satzglieder'].fragen.some(f=>f.frage===get('question').textContent));
  t.chooseTopic(); get('subject').value='Religion'; t.updateGrades();
  assert.deepEqual(get('grade').options.map(o=>o.value),['6','7']);
  assert.equal(get('topic').value,'religion-6-feste');
  t.start(); assert.equal(t.state.questions.length,20);
  t.chooseTopic();
  const q = {frage:'Testfrage',antworten:[{text:'Ja',richtig:true},{text:'Nein',richtig:false}]};
  // Mehr Flugzeit ohne längere Denkpause; Kronk bleibt auch nach dem Kamerawechsel im Bild.
  const allCorrect = {...q,antworten:[{text:'Links',richtig:true},{text:'Mitte',richtig:true},{text:'Rechts',richtig:true}]};
  for (const seconds of [0,2]) {
    t.fixture([allCorrect,allCorrect,allCorrect]); get('thinking').value=String(seconds); t.start();
    for (let jump=0;jump<2;jump++) {
      assert.equal(t.state.row.y-t.state.camera,410);
      assert.equal(t.state.player.y-t.state.camera,515);
      let steps=0, top=Infinity;
      while(t.state.index===jump && steps<1200) {
        top=Math.min(top,t.state.player.y-t.state.camera-95);
        t.step(1/120); steps++;
      }
      const flight=steps/120-seconds;
      assert.ok(flight>2.14 && flight<2.20,`Flugzeit: ${flight}`);
      assert.ok(flight>1.75*1.16,'Mindestens 16 Prozent mehr Zeit als zuvor');
      assert.ok(top>=10 && top<=17,`Unveränderter Sprungscheitel: ${top}`);
      assert.equal(t.state.index,jump+1);
    }
  }
  // Retina-Auflösung folgt der tatsächlich eingepassten Fläche, auch nach Drehung/Zoom.
  const canvas = get('canvas'), field = get('.playfield');
  for (const dpr of [1, 2, 3]) {
    context.devicePixelRatio = dpr;
    for (const bounds of [{width:744,height:640},{width:820,height:350}]) {
      field.bounds = bounds; t.resizeCanvas();
      const width = Math.min(bounds.width, bounds.height * 600 / 540);
      const expectedWidth = Math.round(width*dpr) - Math.round(width*dpr) % dpr;
      const expectedHeight = Math.round(expectedWidth*540/600) - Math.round(expectedWidth*540/600) % dpr;
      assert.equal(canvas.width, expectedWidth);
      assert.equal(canvas.height, expectedHeight);
      // Die eingepasste Fläche darf höchstens ein CSS-Pixel kleiner sein.
      assert.ok(width - canvas.width/dpr < 1, `zu klein eingepasst: ${canvas.width/dpr} statt ${width}`);
      t.draw(); assert.equal(canvas.width, expectedWidth);
      // CSS-Größe und Zeichenfläche müssen exakt der Pixeldichte entsprechen,
      // sonst skaliert der Browser nach und alles wirkt verschwommen.
      const cssWidth = parseFloat(canvas.style.width), cssHeight = parseFloat(canvas.style.height);
      assert.ok(Number.isInteger(cssWidth) && Number.isInteger(cssHeight), `krumme CSS-Größe: ${cssWidth}x${cssHeight}`);
      assert.equal(cssWidth*dpr, canvas.width);
      assert.equal(cssHeight*dpr, canvas.height);
      // Die Zentrierung rastet auf ganze Gerätepixel ein statt auf halbe.
      assert.equal(canvas.style.transform, 'none');
      for (const side of ['left','top']) {
        const value = parseFloat(canvas.style[side]);
        assert.ok(Math.abs(value*dpr - Math.round(value*dpr)) < 1e-6, `${side} nicht auf Gerätepixel: ${value}`);
      }
      assert.ok(Math.abs(parseFloat(canvas.style.left)*2 + cssWidth - bounds.width) <= 1.001/dpr, 'waagerecht zentriert');
      assert.ok(Math.abs(parseFloat(canvas.style.top)*2 + cssHeight - bounds.height) <= 1.001/dpr, 'senkrecht zentriert');
    }
  }
  assert.equal(t.constants.SPEED,480);
  assert.equal(t.constants.JUMP,700); assert.equal(t.constants.GRAVITY,600); assert.equal(t.constants.GAP,105);
  // Seitliche Eingabe beeinflusst Sprunghöhe und Fallgeschwindigkeit in keinem Zeitschritt.
  const trajectories = [];
  for (const direction of ['', 'ArrowLeft', 'ArrowRight']) {
    t.fixture([q,q]); get('thinking').value='0'; t.start();
    if (direction) t.keys.add(direction);
    const trajectory = [];
    for (let i=0;i<200;i++) { t.step(1/120); trajectory.push([t.state.player.y,t.state.player.vy]); }
    trajectories.push(trajectory);
  }
  assert.deepEqual(trajectories[0],trajectories[1]); assert.deepEqual(trajectories[0],trajectories[2]);
  // Lange Antworten vergrößern die Zeichenfläche; die einzige Frage bleibt unter dem Canvas.
  t.fixture([{...q,antworten:q.antworten.map(a=>({...a,text:a.text.repeat(250)}))}]); t.start();
  assert.ok(canvas.height/canvas.width > 540/600);
  const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.equal((html.match(/id="question"/g)||[]).length,1);
  assert.ok(html.indexOf('id="question"') > html.indexOf('</canvas>'));
  const key = (name,type='keydown') => events[type]({key:name,target:{tagName:'CANVAS'},preventDefault(){},repeat:false});
  // Tatsächliche Physik, alle fünf Denkzeiten, Steuerung vor/am/nach dem Scheitel.
  for (const seconds of [0,1,2,4,6,8,10]) {
    t.fixture([q,q]); get('thinking').value=String(seconds); t.start();
    key('ArrowLeft'); const x=t.state.player.x; t.step(1/120); assert.ok(t.state.player.x < x); key('ArrowLeft','keyup');
    for(let i=0;i<200 && !t.state.apexUsed;i++) t.step(1/120);
    assert.equal(t.state.apexUsed,true);
    t.step(1/120);
    assert.equal(t.state.thinking,seconds);
    if(seconds===0) { assert.equal(t.state.hold,0); assert.ok(t.state.player.vy>0); assert.doesNotMatch(get('status').textContent,/Denkpause/); }
    else { assert.ok(t.state.hold>0); const y=t.state.player.y; key('ArrowRight'); t.step(1/120); assert.equal(t.state.player.y,y); key('ArrowRight','keyup'); }
    const y=t.state.player.y, hold=t.state.hold; t.pause(); t.step(1); assert.equal(t.state.player.y,y); assert.equal(t.state.hold,hold); t.pause();
    get('left').events.pointerdown({preventDefault(){},pointerId:1}); const px=t.state.player.x; t.step(1/120); assert.ok(t.state.player.x<px);
    get('left').events.pointercancel({pointerId:1}); assert.equal(t.pointers.size,0);
    events.blur(); assert.equal(t.state.mode,'paused'); assert.equal(t.keys.size,0); t.pause();
    context.document.hidden=true; docEvents.visibilitychange(); assert.equal(t.state.mode,'paused'); context.document.hidden=false;
    t.chooseTopic(); assert.equal(t.state.hold,0); assert.equal(t.state.player,null); assert.equal(t.state.oldRows.length,0); assert.equal(t.state.score,0);
  }
  // Jede Plattformmitte von beiden äußersten Landepositionen bei 0 s erreichbar.
  let routes=0;
  for(const count of [2,3,4]) for(const origin of [28,572]) for(let target=0;target<count;target++) {
    const allRight={frage:'Erreichbarkeit',antworten:Array.from({length:count},(_,i)=>({text:String(i),richtig:true}))};
    t.fixture([allRight,allRight]); get('thinking').value='0'; t.start(); t.position(origin,t.state.player.y,t.state.player.vy);
    const p=t.state.row.platforms[target], goal=p.x+p.width/2;
    for(let i=0;i<300 && t.state.index===0;i++) {
      t.keys.clear(); const dx=goal-t.state.player.x;
      if(Math.abs(dx)>t.constants.SPEED/120/2) t.keys.add(dx>0?'ArrowRight':'ArrowLeft');
      t.step(1/120);
    }
    assert.equal(t.state.score,100,`Route ${count}/${origin}/${target}`); assert.equal(t.state.index,1); routes++;
    assert.equal(get('question').textContent,t.state.row.q.frage);
    assert.equal(t.state.row.y-t.state.camera,t.constants.ROW_Y);
  }
  // Falsche Landung bricht, zeigt alle Lösungen; Neustart behält Sammlung.
  t.fixture([q,q]); t.start();
  const wrong=t.state.row.platforms.find(p=>!p.richtig); t.position(wrong.x+wrong.width/2,t.state.row.y-.5,100); t.step(1/120);
  assert.equal(wrong.broken,true);
  for(let i=0;i<600 && t.state.mode==='playing';i++) t.step(1/120);
  assert.equal(t.state.mode,'lost'); assert.deepEqual(get('feedback-correct').options.map(o=>o.textContent),['Ja']);
  t.start(); assert.equal(t.state.score,0); assert.equal(t.state.index,0); assert.equal(t.state.oldRows.length,0); assert.equal(t.state.hold,0);
  // Verfehlen und vollständiger Sieg.
  t.position(300,t.state.row.y-.5,100); t.step(1/120);
  for(let i=0;i<600 && t.state.mode==='playing';i++) t.step(1/120);
  assert.equal(t.state.mode,'lost');
  t.fixture([q]); t.start(); const right=t.state.row.platforms.find(p=>p.richtig); t.position(right.x+right.width/2,t.state.row.y-.5,100); t.step(1/120);
  assert.equal(t.state.mode,'won'); assert.equal(t.state.score,100);
  // Ein beschädigter oder gesperrter Spielstand darf das Spiel nie blockieren.
  for (const kaputt of [
    {kronk_fehler:'{kaputt'}, {kronk_fehler:'"text"'}, {kronk_gesamtpunkte:'abc'},
    {kronk_gesamtpunkte:'-5'}, {kronk_freigeschaltet:'nichts'}, {kronk_freigeschaltet:'[1,2]'}
  ]) {
    const b = await boot({storage: kaputt});
    assert.equal(b.t.state.mode, 'ready', `blockiert bei ${JSON.stringify(kaputt)}`);
    assert.match(b.get('score').textContent, /Gesamt 0$/);
    assert.deepEqual(b.get('kronk-select').options.map(o=>o.value), ['kronk']);
  }
  {
    const b = await boot({storageDefekt: true});
    assert.equal(b.t.state.mode, 'ready');
    b.t.fixture([q]); b.get('thinking').value='0'; b.t.start();
    const right = b.t.state.row.platforms.find(p=>p.richtig);
    b.t.position(right.x+right.width/2, b.t.state.row.y-.5, 100); b.t.step(1/120);
    assert.equal(b.t.state.mode, 'won', 'gesperrter Speicher darf den Sprung nicht abbrechen');
  }
  // Unbekannte Kronks und fremde Kennungen werden verworfen, nicht übernommen.
  {
    const b = await boot({storage: {
      kronk_gesamtpunkte:'3000', kronk_freigeschaltet:'["kronk","kronk_gold","hack"]', kronk_aktiv:'hack',
      kronk_fehler: JSON.stringify({'religion-6-feste':['Frage, die es nicht mehr gibt'], 'weg':['x']})
    }});
    assert.deepEqual(b.get('kronk-select').options.map(o=>o.value), ['kronk','kronk_gold']);
    assert.equal(b.get('kronk-select').value, 'kronk');
    assert.match(b.get('score').textContent, /Gesamt 3\.000$/);
    // Verwaiste Merkzettel-Einträge werden beim Start aufgeräumt.
    assert.equal(b.storage.get('kronk_fehler'), '{}');
  }
  // Fehlt ein Kronk-Bild, bleibt der bisherige stehen, statt ewig zu laden.
  {
    const b = await boot({fehlendeBilder:['kronk_gold'], storage:{kronk_gesamtpunkte:'3000', kronk_freigeschaltet:'["kronk","kronk_gold"]'}});
    const auswahl = {value:'kronk_gold'};
    await b.get('kronk-select').events.change({target: auswahl});
    assert.equal(auswahl.value, 'kronk');
    assert.match(b.get('status').textContent, /nicht laden/);
  }
  {
    const b = await boot({fehlendeBilder:['kronk-normal']});
    assert.equal(b.t.state.mode, 'error');
    assert.match(b.get('panel-text').textContent, /Kronk-Bilder fehlen/);
  }
  // Vollbild: nur anbieten, wenn der Browser es kann.
  assert.equal(get('fullscreen').hidden, true, 'ohne Unterstützung kein Knopf');
  {
    const b = await boot({vollbild:{}});
    const button = b.get('fullscreen');
    assert.equal(button.hidden, false);
    assert.equal(button.textContent, 'Vollbild');
    assert.equal(button.attributes['aria-pressed'], 'false');
    await button.events.click();
    assert.equal(b.vollbild.aktiv, true);
    assert.equal(b.vollbild.optionen.navigationUI, 'hide');
    assert.equal(button.textContent, 'Vollbild beenden');
    assert.equal(button.attributes['aria-pressed'], 'true');
    await button.events.click();
    assert.equal(b.vollbild.aktiv, false);
    assert.equal(button.textContent, 'Vollbild');
    // Taste F schaltet ebenfalls, auch mitten im Spiel.
    b.t.fixture([q]); b.get('thinking').value='0'; b.t.start();
    await b.events.keydown({key:'f',target:{tagName:'CANVAS'},preventDefault(){},repeat:false});
    assert.equal(b.vollbild.aktiv, true);
    assert.equal(b.t.state.mode, 'playing', 'Vollbild pausiert das Spiel nicht');
    // Das Spielfeld wird nach dem Wechsel neu vermessen.
    b.get('.playfield').bounds = {width:500, height:450};
    b.context.document.addEventListener; b.docEvents.fullscreenchange();
    assert.equal(b.get('canvas').width, 500);
  }
  {
    // Lehnt der Browser ab, bleibt das Spiel ruhig und sagt Bescheid.
    const b = await boot({vollbild:{fehler:true}});
    await b.get('fullscreen').events.click();
    assert.equal(b.vollbild.aktiv, false);
    assert.match(b.get('status').textContent, /nicht einschalten/);
  }
  // Als installierte App ist ohnehin keine Leiste im Bild.
  {
    const b = await boot({vollbild:{}, displayMode:'standalone'});
    assert.equal(b.get('fullscreen').hidden, true);
  }
  // ---- Landeanflug -------------------------------------------------------
  {
    const b = await boot();
    const landung = () => {
      b.get('gamemode').value = 'landung';

      b.t.fixture([q,q]); b.t.start();
    };
    landung();
    const {ROW_Y, HOVER, SINK_TIME, SINK_SPEED} = b.t.constants;
    assert.equal(b.t.state.spielart, 'landung');
    assert.equal(b.t.state.player.y, ROW_Y - HOVER, 'Kronk schwebt über der Reihe');
    assert.equal(b.t.state.hold, SINK_TIME);
    assert.equal(b.t.state.sinkt, false);
    // Vor Ablauf der Zeit bleibt die Höhe unverändert, seitlich geht es weiter.
    const hoehe = b.t.state.player.y;
    b.t.keys.add('ArrowLeft');
    for (let i=0;i<120;i++) b.t.step(1/120);
    b.t.keys.clear();
    assert.equal(b.t.state.player.y, hoehe, 'Kronk sinkt nicht vor der Zeit');
    assert.ok(b.t.state.player.x < 300, 'seitliche Steuerung wirkt beim Schweben');
    assert.ok(Math.abs(b.t.state.hold - (SINK_TIME - 1)) < 1e-6);
    assert.ok(Math.abs(b.t.state.laufzeit - 1) < 1e-6, 'die Rundenzeit läuft mit');
    // Nach Ablauf der 10 Sekunden sinkt er von allein und landet.
    for (let i=0;i<120*(SINK_TIME-1) && !b.t.state.sinkt;i++) b.t.step(1/120);
    assert.equal(b.t.state.sinkt, true);
    const schritte = Math.ceil(HOVER / SINK_SPEED * 120) + 2;
    for (let i=0;i<schritte;i++) b.t.step(1/120);
    assert.ok(b.t.state.index === 1 || b.t.state.row.platforms.some(p=>p.broken),
      'nach dem Sinken ist die Karte unter Kronk ausgewertet');
  }
  {
    // Sofort landen: ↓ lässt Kronk vor Ablauf der Zeit sinken.
    const b = await boot();
    b.get('gamemode').value = 'landung';
    const allCorrect2 = {frage:'Landen',antworten:[{text:'A',richtig:true},{text:'B',richtig:true}]};
    b.t.fixture([allCorrect2,allCorrect2]); b.t.start();
    const ziel = b.t.state.row.platforms[0];
    b.t.position(ziel.x + ziel.width/2, b.t.state.player.y, 0);
    b.events.keydown({key:'ArrowDown',target:{tagName:'CANVAS'},preventDefault(){},repeat:false});
    assert.equal(b.t.state.sinkt, true);
    assert.equal(b.t.state.hold, 0);
    for (let i=0;i<200 && b.t.state.index===0;i++) b.t.step(1/120);
    assert.equal(b.t.state.index, 1, 'richtige Karte zählt auch beim schnellen Landen');
    assert.equal(b.t.state.score, 100);
    assert.equal(b.t.state.player.y, b.t.state.row.y - b.t.constants.HOVER, 'danach schwebt er wieder');
    assert.equal(b.t.state.hold, b.t.constants.SINK_TIME);
    assert.ok(b.t.state.laufzeit > 0);
  }
  {
    // Antippen wählt nur das Ziel; erst Landen löst den Sinkflug aus, und zwar über der Tafel.
    const b = await boot();
    b.get('gamemode').value = 'landung';
    const beide = {frage:'Ziel',antworten:[{text:'A',richtig:true},{text:'B',richtig:true},{text:'C',richtig:true}]};
    b.t.fixture([beide,beide]); b.t.start();
    assert.equal(b.get('drop').hidden, false, 'Landeknopf gehört immer zum Landeanflug');
    const taste = key => b.events.keydown({key,target:{tagName:'CANVAS'},preventDefault(){},repeat:false});
    const mitte = b.t.state.row.platforms[2].x + b.t.state.row.platforms[2].width/2, reihe = b.t.state.row.y;
    taste('3');
    b.t.step(1/120); assert.ok(b.t.state.player.x > 300 && b.t.state.player.x < mitte, 'Kronk gleitet zum Ziel');
    taste('ArrowDown'); assert.equal(b.t.state.sinkt, false, 'unterwegs wird noch nicht gelandet');
    for (let i=0;i<120 && !b.t.state.sinkt;i++) b.t.step(1/120);
    assert.equal(b.t.state.sinkt, true); assert.ok(Math.abs(b.t.state.player.x - mitte) < 1e-6);
    for (let i=0;i<200 && b.t.state.index===0;i++) b.t.step(1/120);
    assert.equal(b.t.state.index, 1);
    assert.ok(b.t.state.row.y > reihe, 'im Landeanflug geht es nach unten');
    // Ohne Landen bleibt er über dem Ziel, bis die Zeit abläuft.
    taste('1'); for (let i=0;i<120;i++) b.t.step(1/120);
    assert.equal(b.t.state.sinkt, false); assert.equal(b.t.state.index, 1);
  }
  {
    // Sieg zeigt Gesamtzeit und merkt sich die Bestzeit je Sammlung.
    const b = await boot();
    b.get('gamemode').value = 'landung';
    const eins = {frage:'Nur eine',antworten:[{text:'A',richtig:true},{text:'B',richtig:true}]};
    b.t.fixture([eins]); b.t.start();
    const ziel1 = b.t.state.row.platforms[0];
    b.t.position(ziel1.x + ziel1.width/2, b.t.state.player.y, 0);
    b.events.keydown({key:'ArrowDown',target:{tagName:'CANVAS'},preventDefault(){},repeat:false});
    for (let i=0;i<200 && b.t.state.mode==='playing';i++) b.t.step(1/120);
    assert.equal(b.t.state.mode,'won');
    assert.match(b.get('panel-text').textContent, /Gesamtzeit 0:0\d\./);
    assert.match(b.get('panel-text').textContent, /neue Bestzeit/);
    const gespeichert = JSON.parse(b.storage.get('kronk_bestzeit'));
    assert.ok(gespeichert.test > 0, 'Bestzeit gespeichert');
    // Zweite, langsamere Runde überschreibt die Bestzeit nicht.
    b.t.start();
    const ziel2 = b.t.state.row.platforms[0];
    b.t.position(ziel2.x + ziel2.width/2, b.t.state.player.y, 0);
    for (let i=0;i<120*3;i++) b.t.step(1/120);
    b.events.keydown({key:'ArrowDown',target:{tagName:'CANVAS'},preventDefault(){},repeat:false});
    for (let i=0;i<200 && b.t.state.mode==='playing';i++) b.t.step(1/120);
    assert.equal(b.t.state.mode,'won');
    assert.match(b.get('panel-text').textContent, /Deine Bestzeit/);
    assert.equal(JSON.parse(b.storage.get('kronk_bestzeit')).test, gespeichert.test, 'langsamere Runde ändert nichts');
  }
  {
    // Falsche Karte beendet die Runde wie im Sprungmodus.
    const b = await boot();
    b.get('gamemode').value = 'landung';
    b.t.fixture([q,q]); b.t.start();
    const falsch = b.t.state.row.platforms.find(p=>!p.richtig);
    b.t.position(falsch.x+falsch.width/2, b.t.state.player.y, 0);
    b.events.keydown({key:'ArrowDown',target:{tagName:'CANVAS'},preventDefault(){},repeat:false});
    for (let i=0;i<900 && b.t.state.mode==='playing';i++) b.t.step(1/120);
    assert.equal(b.t.state.mode,'lost');
    assert.equal(falsch.broken,true);
  }
  // Die Spielart bleibt für die nächste Sitzung gespeichert.
  {
    const b = await boot({storage:{kronk_spielart:'landung'}});
    assert.equal(b.get('gamemode').value, 'landung');
    assert.equal(b.get('time-label').hidden, true, 'Denkpause gehört nicht zum Landeanflug');
  }
  // Schema, fehlende Datei, Syntaxfehler und abweichende Kennung.
  for(const data of [null,{fragen:[]},{fragen:[null]},{fragen:[{...q,antworten:[null,null]}]},{fragen:[{...q,antworten:[{text:'Nein',richtig:false},{text:'Auch nein',richtig:false}]}]}]) assert.throws(()=>t.validate(data));
  for(const [file,code] of [['fehlt.js',undefined],['kaputt.js','(()'],['falsche-id.js','window.KRONK_SAMMLUNGEN.anders = {};']]) {
    const extra={catalog:{id:'defekt',fach:'Defekt',klasse:9,thema:'Defekt',datei:'aufgaben/'+file}};
    if(code!==undefined) extra['aufgaben/'+file]=code;
    const b=await boot(extra);
    assert.equal(b.t.state.mode,'ready'); assert.match(b.get('load-errors').textContent,new RegExp(file.replace('.','\\.')));
    assert.equal(b.get('subject').options.length,3); assert.equal(b.get('load-errors').hidden,false);
  }
  console.log(`OK: Retina/Drehung/Zoom, Frage nur unten, lange Antworten, höherer Sprung mit mehr Flugzeit, Auswahl, Inhalte, 7 Denkzeiten, ${routes} Querwechsel ohne Denkpause, Tastatur/Pointer, Pause, Landungen, Neustart, Sieg, Landeanflug mit Zeit und Bestzeit, Vollbild, beschädigter/gesperrter Spielstand, fehlende Kronk-Bilder und 3 Ladefehler.`);
})();
