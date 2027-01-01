/* Kronk springt! Kein Framework, kein Server, keine externen Dienste. */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const canvas = $("canvas"), ctx = canvas.getContext("2d");
  const W = 600, H = 540, GRAVITY = 600, JUMP = 700, SPEED = 480;
  // Landeanflug: Kronk schwebt HOVER Pixel über der Reihe, sinkt nach
  // SINK_TIME Sekunden (oder auf Knopfdruck) mit SINK_SPEED nach unten.
  const SINK_TIME = 10, SINK_SPEED = 850, HOVER = 185, ABSTIEG = 300;
  const ZIELFLUG = 1100; // Tempo, mit dem Kronk eine angetippte Tafel ansteuert
  const ROW_Y = 410, START_Y = 515, GAP = START_Y - ROW_Y;
  let canvasDpr = 0, renderHeight = H;
  
  function resizeCanvas() {
    const field = document.querySelector(".playfield");
    const bounds = field.getBoundingClientRect();
    const displayWidth = Math.min(bounds.width, bounds.height * W / renderHeight);
    if (displayWidth <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    canvasDpr = dpr;
    // Erst die Gerätepixel festlegen, dann die CSS-Größe exakt daraus
    // zurückrechnen. Würden beide getrennt gerundet, passte das Verhältnis
    // nicht mehr genau zur Pixeldichte und der Browser müsste das fertige
    // Bild um Bruchteile eines Pixels skalieren – alles wirkte verwaschen.
    // Bei ganzzahliger Pixeldichte zusätzlich auf ein Vielfaches davon
    // abrunden, damit die CSS-Größe eine ganze Zahl bleibt: Browser legen
    // CSS-Pixel auf ein 1/64-Raster, krumme Werte verschieben die Fläche
    // wieder um Bruchteile eines Gerätepixels.
    const raster = Number.isInteger(dpr) ? dpr : 1;
    const trim = value => Math.max(raster, value - value % raster);
    const width = trim(Math.round(displayWidth * dpr));
    const height = trim(Math.round(width * renderHeight / W));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width; canvas.height = height;
    }
    // Der sichtbare Rahmen sitzt an der Zeichenfläche selbst, damit um sie
    // herum keine andersfarbigen Streifen stehen bleiben.
    if (canvas.style) {
      canvas.style.width = `${width / dpr}px`;
      canvas.style.height = `${height / dpr}px`;
      // Zentrierung selbst rechnen und auf das Gerätepixelraster einrasten.
      // Über top/left 50 Prozent plus translate(-50%,-50%) landet die Fläche
      // sonst auf einem halben Pixel und wird ebenfalls weichgezeichnet.
      const originX = bounds.left || 0, originY = bounds.top || 0;
      const left = originX + (bounds.width - width / dpr) / 2;
      const top = originY + (bounds.height - height / dpr) / 2;
      canvas.style.left = `${Math.round(left * dpr) / dpr - originX}px`;
      canvas.style.top = `${Math.round(top * dpr) / dpr - originY}px`;
      canvas.style.transform = "none";
    }
    ctx.setTransform(width / W, 0, 0, height / renderHeight, 0, 0);
  }
  
  const images = {};
  let mode = "loading", questions = [], index = 0, score = 0, camera = 0;
  let row, oldRows = [], player, last = 0, accumulator = 0, hold = 0, apexUsed = false, thinking = 2;
  let failText = "", facing = 1, celebration = 0;
  let spielart = "sprung", sinkt = false;
  let gewaehlt = null;               // zuletzt angetippte Tafel im Landeanflug
  let ziel = null, landenBeiAnkunft = false; // angetippte Tafel, die Kronk gerade ansteuert
  let laufzeit = 0, letzteZeit = -1, bestzeiten = {};
  const keys = new Set(), pointers = new Map();
  
  const shuffle = list => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  
  let collections = [], selected = null;
  let uhr = 0; // Taktgeber für Animationen, läuft nur während der Runde

  // --- KRONK CHARAKTER, FREISCHALT-SYSTEM & LERNSTAND ---
  const kronkLevel = [
    { id: 'kronk', name: 'Standard Kronk', pointsNeeded: 0 },
    { id: 'kronk_silber', name: 'Silberner Kronk', pointsNeeded: 1000, spur: ['#ffffff', '#dbe6f7'] },
    { id: 'kronk_gold', name: 'Goldener Kronk', pointsNeeded: 2500, spur: ['#ffd54a', '#fff3b8'] },
    { id: 'kronk_kapitaen', name: 'Kapitän Kronk', pointsNeeded: 5000, spur: ['#7fd4ff', '#ffffff'] },
    { id: 'kronk_galaxie', name: 'Galaxie-Kronk', pointsNeeded: 10000, spur: ['#ff9be8', '#c79bff', '#ffffff'] }
  ];
  window.KRONK_FIGUREN = kronkLevel; // start.js zeigt auch gesperrte Figuren
  let gesamtPunkte = 0;
  let freigeschalteteKronks = ['kronk'];
  let aktiverKronk = 'kronk';
  
  let fehlerSpeicher = {}; 
  let consecutiveCorrect = 0;
  let currentThinking = 2;

  // Der Spielstand liegt im Browser und kann beschädigt, veraltet oder
  // gesperrt sein (privates Fenster, volle Quote). Ein kaputter Eintrag darf
  // das Spiel nie blockieren: Im Zweifel gilt der Standardwert.
  const MAX_FEHLER = 50;
  function leseSpeicher(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function leseJson(key) {
    const raw = leseSpeicher(key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (_) { return null; }
  }
  function istTextliste(value) {
    return Array.isArray(value) && value.every(v => typeof v === "string");
  }

  function ladeSpielstand() {
    const punkte = Number(leseSpeicher('kronk_gesamtpunkte'));
    gesamtPunkte = Number.isFinite(punkte) && punkte > 0 ? Math.floor(punkte) : 0;

    const bekannt = kronkLevel.map(char => char.id);
    const chars = leseJson('kronk_freigeschaltet');
    freigeschalteteKronks = istTextliste(chars) ? chars.filter(id => bekannt.includes(id)) : [];
    if (!freigeschalteteKronks.includes('kronk')) freigeschalteteKronks.unshift('kronk');

    const aktiv = leseSpeicher('kronk_aktiv');
    aktiverKronk = freigeschalteteKronks.includes(aktiv) ? aktiv : 'kronk';

    spielart = leseSpeicher('kronk_spielart') === 'landung' ? 'landung' : 'sprung';

    bestzeiten = {};
    const zeiten = leseJson('kronk_bestzeit');
    if (zeiten && typeof zeiten === "object" && !Array.isArray(zeiten)) {
      for (const [id, wert] of Object.entries(zeiten)) {
        const zahl = Number(wert);
        if (Number.isFinite(zahl) && zahl > 0) bestzeiten[id] = zahl;
      }
    }

    const fehler = leseJson('kronk_fehler');
    fehlerSpeicher = {};
    if (fehler && typeof fehler === "object" && !Array.isArray(fehler)) {
      for (const [id, liste] of Object.entries(fehler)) {
        if (istTextliste(liste) && liste.length) fehlerSpeicher[id] = liste.slice(-MAX_FEHLER);
      }
    }
  }

  // Fragen, die es nicht mehr gibt (umformuliert, gelöscht, Sammlung
  // entfernt), sonst wächst der Merkzettel mit jeder Änderung weiter.
  function raeumeFehlerAuf() {
    let geaendert = false;
    for (const id of Object.keys(bestzeiten)) {
      if (!collections.some(c => c.id === id)) { delete bestzeiten[id]; geaendert = true; }
    }
    for (const id of Object.keys(fehlerSpeicher)) {
      const collection = collections.find(c => c.id === id);
      const fragen = collection ? collection.data.fragen.map(q => q.frage) : [];
      const bereinigt = fehlerSpeicher[id].filter(text => fragen.includes(text)).slice(-MAX_FEHLER);
      if (bereinigt.length !== fehlerSpeicher[id].length) geaendert = true;
      if (bereinigt.length) fehlerSpeicher[id] = bereinigt; else { delete fehlerSpeicher[id]; geaendert = true; }
    }
    if (geaendert) speichereSpielstand();
  }

  function speichereSpielstand() {
    // Schlägt das Schreiben fehl, läuft das Spiel ohne gespeicherten Stand
    // weiter – ein geworfener Fehler würde sonst mitten im Sprung landen.
    try {
      localStorage.setItem('kronk_gesamtpunkte', gesamtPunkte);
      localStorage.setItem('kronk_freigeschaltet', JSON.stringify(freigeschalteteKronks));
      localStorage.setItem('kronk_aktiv', aktiverKronk);
      localStorage.setItem('kronk_fehler', JSON.stringify(fehlerSpeicher));
      localStorage.setItem('kronk_spielart', spielart);
      localStorage.setItem('kronk_bestzeit', JSON.stringify(bestzeiten));
    } catch (_) { /* privates Fenster oder Speicher voll */ }
  }

  function aktualisiereKronkMenue() {
    const select = $("kronk-select");
    if (!select) return;
    select.replaceChildren();
    kronkLevel.forEach(char => {
      if (freigeschalteteKronks.includes(char.id)) {
        select.add(new Option(char.name, char.id));
      }
    });
    select.value = aktiverKronk;
  }

  const unlockQueue = [];
  function showNextUnlock() {
    if (!unlockQueue.length || $("unlock-dialog").open) return;
    const char = unlockQueue.shift();
    clearInput();
    $("unlock-title").textContent = char.name;
    $("unlock-image").src = `assets/${char.id}-jubel.png`;
    $("unlock-image").alt = char.name;
    $("unlock-description").textContent = `Stark gemacht! Du hast ${gesamtPunkte.toLocaleString("de-DE")} Gesamtpunkte gesammelt und einen neuen Kronk freigeschaltet.`;
    $("unlock-continue").textContent = unlockQueue.length ? "Nächsten Kronk ansehen" : mode === "playing" ? "Weiterspielen" : "Weiter";
    $("unlock-dialog").showModal();
  }
  function closeUnlock() {
    $("unlock-dialog").close();
    clearInput(); accumulator = 0; last = 0;
    if (unlockQueue.length) showNextUnlock();
    else (mode === "playing" ? canvas : $("start")).focus({preventScroll:true});
  }
  $("unlock-continue").addEventListener("click", closeUnlock);
  $("unlock-dialog").addEventListener("cancel", e => { e.preventDefault(); closeUnlock(); });
  
  function pruefeFreischaltungen() {
    let neuFreigeschaltet = false;
    kronkLevel.forEach(char => {
      if (gesamtPunkte >= char.pointsNeeded && !freigeschalteteKronks.includes(char.id)) {
        freigeschalteteKronks.push(char.id);
        neuFreigeschaltet = true;
        unlockQueue.push(char);
      }
    });
    if (neuFreigeschaltet) {
      speichereSpielstand();
      aktualisiereKronkMenue();
    }
  }

  function zeitText(sekunden) {
    const ganz = Math.max(0, Math.floor(sekunden));
    return `${Math.floor(ganz / 60)}:${String(ganz % 60).padStart(2, "0")}`;
  }
  // Im Landeanflug läuft die Zeit mit; sie steht neben den Punkten.
  function zeigePunkte() {
    const basis = `${score} Punkte · Gesamt ${gesamtPunkte.toLocaleString("de-DE")}`;
    $("score").textContent = spielart === "landung" ? `${basis} · Zeit ${zeitText(laufzeit)}` : basis;
    letzteZeit = Math.floor(laufzeit);
  }
  // Schreibt nur, wenn sich der Text wirklich ändert: sonst meldet sich die
  // Vorlesehilfe bei jedem Einzelbild neu.
  function setzeStatus(text) {
    if ($("status").textContent !== text) $("status").textContent = text;
  }

  // Zeigt die Bedienelemente, die zur gewählten Spielart gehören.
  function uebernehmeSpielart() {
    if ($("gamemode")) $("gamemode").value = spielart;
    if ($("drop")) $("drop").hidden = spielart !== "landung";
    const spiel = document.querySelector(".game");
    spiel.classList.remove("landung"); if (spielart === "landung") spiel.classList.add("landung");
    $("hinweise").textContent = HINWEISE[spielart];
    $("spielname").textContent = spielart === "landung" ? "landet!" : "springt!";
    if ($("feedback-settings")) $("feedback-settings").hidden = spielart === "landung";
  }

  const ERKLAERUNG = {
    sprung: "Kronk springt von allein. Lenke ihn nach links oder rechts, bis er auf der richtigen Tafel landet: Tafel antippen, eine Spielfeldhälfte gedrückt halten oder ← → drücken. Falsche Tafeln brechen weg.",
    landung: "Kronk schwebt am Fallschirm. Wähle dein Ziel und drücke dann auf „Landen“ (oder ↓). Die Uhr läuft mit. Nach 10 Sekunden sinkt er von allein."
  };
  const HINWEISE = {
    sprung: "Tafel antippen oder links/rechts halten · Tastatur: ← → oder Ziffern 1–4 · P: Pause",
    landung: "Tafel antippen, dann „Landen“ (oder noch einmal antippen) · Tastatur: ← → oder 1–4, dann ↓ · P: Pause"
  };
  const AUFTRAG = { sprung: "Lenke Kronk auf die richtige Tafel!", landung: "Ziel wählen, dann „Landen“ drücken!" };

  function gradeTitle(grade) { return String(grade) === "E" ? "E-Jahrgang" : `Klasse ${grade}`; }
  function collectionTitle(c) { return `${c.fach} · ${gradeTitle(c.klasse)} · ${c.thema}${c.beispiel ? " (Beispiel)" : ""}`; }
  function fillSelect(id, options) {
    const select = $(id), previous = select.value;
    select.replaceChildren(...options.map(([value, text]) => new Option(text, value)));
    if (options.some(([value]) => value === previous)) select.value = previous;
    select.disabled = !options.length;
  }
  function updateTopics() {
    const matches = collections.filter(c => c.fach === $("subject").value && String(c.klasse) === $("grade").value);
    fillSelect("topic", matches.map(c => [c.id, c.thema + (c.beispiel ? " (Beispiel)" : "")]));
    updateSelected();
  }
  function updateGrades() {
    const grades = [...new Set(collections.filter(c => c.fach === $("subject").value).map(c => String(c.klasse)))].sort((a,b) => a === "E" ? 1 : b === "E" ? -1 : Number(a)-Number(b));
    fillSelect("grade", grades.map(g => [g, gradeTitle(g)]));
    updateTopics();
  }
  function updateSelected() {
    selected = collections.find(c => c.id === $("topic").value) || null;
    $("start").disabled = !selected || mode === "loading";
    $("set-title").textContent = selected ? collectionTitle(selected) : "Keine Sammlung verfügbar";
    $("collection-info").textContent = selected ? `${selected.data.fragen.length} Aufgaben${selected.beispiel ? " · Kleine Beispielsammlung zum Ausprobieren" : ""}` : "";
  }
  function resetRound() {
    closeFeedback();
    renderHeight = H;
    questions = []; index = 0; score = 0; camera = 0; oldRows = []; row = null; player = null;
    hold = 0; apexUsed = false; failText = ""; celebration = 0; accumulator = 0; last = 0; facing = 1;
    sinkt = false; ziel = null; gewaehlt = null; landenBeiAnkunft = false; laufzeit = 0; letzteZeit = -1;
    renderAnswerControls();
    clearInput(); zeigePunkte();
    $("pause").disabled = true; $("pause").textContent = "Pause";
  }
  function chooseTopic() {
    resetRound(); mode = "ready";
    showPanel("Hoch hinaus mit Kronk!", ERKLAERUNG[spielart], "Los geht’s!", true);
    $("selection").hidden = false; $("choose-topic").hidden = true;
    $("question").textContent = "Bereit für den nächsten Sprung?";
    $("progress").textContent = "Mit Kronk nach oben";
    $("status").textContent = "Wähle ein Thema und starte das Spiel.";
    aktualisiereKronkMenue(); uebernehmeSpielart();
    updateSelected(); $("subject").focus({preventScroll:true});
  }
  
  function loadCollection(entry) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let timer;
      const done = error => {
        clearTimeout(timer); script.remove();
        if (error) reject(Error(`${entry.datei}: ${error.message}`));
        else resolve({...entry, data: window.KRONK_SAMMLUNGEN[entry.id]});
      };
      script.onload = () => {
        try { validate(window.KRONK_SAMMLUNGEN[entry.id]); done(); }
        catch (error) { done(error); }
      };
      script.onerror = () => done(Error("Datei konnte nicht geladen werden. Dateiname und Groß-/Kleinschreibung prüfen."));
      timer = setTimeout(() => done(Error("Laden dauert zu lange. Verbindung prüfen und Seite neu laden.")), 10000);
      script.src = entry.datei;
      document.head.append(script);
    });
  }
  
  async function loadCollections() {
    const list = window.KRONK_KATALOG;
    if (!Array.isArray(list) || !list.length || !window.KRONK_SAMMLUNGEN) throw Error("Die zentrale Liste aufgaben.js fehlt oder ist fehlerhaft.");
    const ids = new Set(), files = new Set(), labels = new Set(), errors = [];
    for (const entry of list) {
      try {
        if (!entry || ![entry.id, entry.fach, entry.thema, entry.datei].every(v => typeof v === "string" && v.trim()) ||
            !(entry.klasse === "E" || (Number.isInteger(entry.klasse) && entry.klasse >= 1)) || !/^aufgaben\/[a-z0-9-]+\.js$/.test(entry.datei) ||
            (entry.beispiel !== undefined && typeof entry.beispiel !== "boolean")) throw Error("Ungültiger Katalogeintrag in aufgaben.js: id, fach, klasse, thema und datei prüfen.");
        const label = JSON.stringify([entry.fach, entry.klasse, entry.thema]);
        if (ids.has(entry.id) || files.has(entry.datei) || labels.has(label)) throw Error(`Doppelter Katalogeintrag: ${entry.id}`);
        ids.add(entry.id); files.add(entry.datei); labels.add(label);
        collections.push(await loadCollection(entry));
      } catch (error) { errors.push(error.message); }
    }
    $("load-errors").textContent = errors.length ? "Diese Sammlungen sind nicht verfügbar:\n" + errors.join("\n") : "";
    $("load-errors").hidden = !errors.length;
    if (!collections.length) throw Error("Keine gültige Aufgabensammlung verfügbar. Bitte die unten genannten Dateien korrigieren und die Seite neu laden.");
    fillSelect("subject", [...new Set(collections.map(c => c.fach))].map(f => [f,f]));
    updateGrades();
  }

  function validate(data) {
    if (!data || !Array.isArray(data.fragen) || !data.fragen.length) throw Error("Keine gültigen Aufgaben registriert. Kennung in der Aufgabendatei mit id in aufgaben.js vergleichen; mindestens eine Frage eintragen.");
    if (data.mischen !== undefined && typeof data.mischen !== "boolean") throw Error("mischen muss true oder false sein.");
    data.fragen.forEach((q, i) => {
      if (!q || typeof q.frage !== "string" || !q.frage.trim() || !Array.isArray(q.antworten) || q.antworten.length < 2 || q.antworten.length > 4 ||
          q.antworten.some(a => !a || typeof a.text !== "string" || !a.text.trim() || typeof a.richtig !== "boolean") || !q.antworten.some(a => a.richtig)) {
        throw Error(`Frage ${i + 1}: Fragetext, 2–4 Antworten und mindestens einmal richtig: true erforderlich.`);
      }
      if (q.antworten.some(a => a.warum !== undefined && typeof a.warum !== "string")) {
        throw Error(`Frage ${i + 1}: warum muss Text sein.`);
      }
      if (q.erklaerung !== undefined && typeof q.erklaerung !== "string") throw Error(`Frage ${i + 1}: erklaerung muss Text sein.`);
    });
  }
  
  function makeRow(y, previousX = null) {
    const q = questions[index];
    const answers = shuffle(q.antworten);
    const gap = 12, margin = 26, width = (W - margin * 2 - gap * (answers.length - 1)) / answers.length;
    // After a correct landing, usually require a new horizontal position.
    // Keep a small random chance, so the previous lane is not always wrong.
    if (previousX !== null) {
      const sameLane = answers.findIndex((a, i) => {
        const x = margin + i * (width + gap);
        return previousX >= x && previousX <= x + width;
      });
      const wrongLanes = answers.map((a, i) => a.richtig ? -1 : i).filter(i => i >= 0);
      if (sameLane >= 0 && answers[sameLane].richtig && wrongLanes.length && Math.random() < 0.9) {
        const other = wrongLanes[Math.floor(Math.random() * wrongLanes.length)];
        [answers[sameLane], answers[other]] = [answers[other], answers[sameLane]];
      }
    }
    return { y, q, geboren: uhr, platforms: answers.map((a, i) => ({
      ...a, 
      x: margin + i * (width + gap), 
      width, 
      broken: false
    })) };
  }
  
  function clearInput() {
    keys.clear(); pointers.clear();
    $("left").classList.remove("held"); $("right").classList.remove("held");
  }
  
  function showPanel(title, text, button, settings = false) {
    $("panel-title").textContent = title; $("panel-text").textContent = text;
    $("start").textContent = button;
    // Denkpause gehört zum Springen, „Sofort landen“ zum Landeanflug.
    $("time-label").hidden = !settings || spielart === "landung";
    $("selection").hidden = mode !== "ready" && mode !== "error";
    $("choose-topic").hidden = !["paused", "won", "lost"].includes(mode);
    $("overlay").hidden = false; clearInput();
  }
  
  function attr(element, name, value) {
    if (typeof element.setAttribute === "function") element.setAttribute(name, value);
  }

  // Kronk auf die Mitte einer Antwortkarte setzen – gemeinsame Grundlage
  // für die Ziffern 1–4 und die Antwortknöpfe.
  function aimAt(i) {
    if (mode !== "playing" || !row || !player || !row.platforms[i]) return;
    const p = row.platforms[i];
    if (sinkt) return;
    ziel = Math.max(28, Math.min(W - 28, p.x + p.width / 2)); landenBeiAnkunft = false;
    $("status").textContent = `Feld ${i + 1} gewählt · „${p.text}“`;
  }

  // Dieselbe Runde ohne Blick aufs Spielfeld: je Antwort ein echter Knopf.
  function renderAnswerControls() {
    const box = $("answer-controls");
    if (!box) return;
    if (!row) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    box.replaceChildren(...row.platforms.map((p, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = `${i + 1}. ${p.text}`;
      attr(button, "aria-label", `Antwort ${i + 1} von ${row.platforms.length}: ${p.text}`);
      button.addEventListener("click", () => aimAt(i));
      return button;
    }));
  }

  function setQuestion() {
    $("question").textContent = row.q.frage;
    const karte = document.querySelector(".question");
    karte.classList.remove("neu"); void karte.offsetWidth; karte.classList.add("neu");
    zeigePunkte();
    $("progress").textContent = `Aufgabe ${index + 1} von ${questions.length}`;
    $("status").textContent = AUFTRAG[spielart];
    renderHeight = Math.max(H, row.y - camera + 16 + rowHeight(row) + 24);
    renderAnswerControls();
    resizeCanvas();
  }
  
  function start() {
    if (!selected || !["ready", "won", "lost"].includes(mode)) return;
    resetRound();
    const data = selected.data;
    
    let fehlerFuerThema = fehlerSpeicher[selected.id] || [];
    if (data.mischen) {
      let baseFragen = data.fragen.slice();
      let priorisiert = baseFragen.filter(q => fehlerFuerThema.includes(q.frage));
      let normal = baseFragen.filter(q => !fehlerFuerThema.includes(q.frage));
      questions = [...shuffle(priorisiert), ...shuffle(normal)];
    } else {
      questions = data.fragen.slice();
    }

    spielart = $("gamemode") && $("gamemode").value === "landung" ? "landung" : "sprung";
    uebernehmeSpielart(); speichereSpielstand();

    thinking = Number($("thinking").value); 
    if (![0, 1, 2, 4, 6, 8, 10].includes(thinking)) thinking = 2;
    currentThinking = thinking;
    consecutiveCorrect = 0;
    
    index = 0; score = 0; camera = 0; oldRows = []; laufzeit = 0; letzteZeit = -1;
    row = makeRow(ROW_Y);
    player = spielart === "landung"
      ? { x: W / 2, y: ROW_Y - HOVER, vy: 0 }
      : { x: W / 2, y: START_Y, vy: -JUMP };
    hold = spielart === "landung" ? SINK_TIME : 0;
    sinkt = false; ziel = null; gewaehlt = null; landenBeiAnkunft = false; apexUsed = false; failText = ""; celebration = 0; accumulator = 0;
    mode = "playing"; clearInput(); $("overlay").hidden = true;
    $("pause").disabled = false; $("pause").textContent = "Pause"; setQuestion(); canvas.focus({preventScroll:true});
  }
  
  // Landen auslösen: nur im Landeanflug. Ist Kronk noch unterwegs zu einer
  // angetippten Tafel, landet er, sobald er über ihr steht.
  function starteSinkflug() {
    if (mode !== "playing" || spielart !== "landung" || sinkt || !player) return;
    if (ziel !== null) { landenBeiAnkunft = true; return; }
    hold = 0; sinkt = true;
    setzeStatus("Kronk sinkt – jetzt zählt die Karte unter ihm!");
  }

  function pause() {
    if ($("unlock-dialog").open) return;
    if (mode === "playing") {
      mode = "paused"; $("pause").textContent = "Weiter";
      showPanel("Kurze Pause", "Kronk wartet auf dich. Dein Spielstand bleibt erhalten.", "Weiterspielen");
    } else if (mode === "paused") {
      mode = "playing"; $("pause").textContent = "Pause"; $("overlay").hidden = true; accumulator = 0; last = 0; canvas.focus({preventScroll:true});
    }
  }
  
  function closeFeedback() {
    if ($("feedback-dialog").open) $("feedback-dialog").close();
  }

  function showFeedback() {
    const q = row.q;
    const chosen = row.platforms.find(p => p.broken);
    const correct = q.antworten.filter(a => a.richtig);
    $("overlay").hidden = true;
    $("feedback-title").textContent = chosen ? "Schau dir die Lösung an" : "Die Plattform knapp verfehlt";
    $("feedback-intro").textContent = chosen
      ? "Diese Antwort passt noch nicht. Vergleiche sie mit der Lösung und probiere die Aufgabe danach noch einmal."
      : "Das war ein verfehlter Sprung. Nimm dir Zeit für die Lösung und versuche es noch einmal.";
    $("feedback-progress").textContent = index + " von " + questions.length + " Aufgaben geschafft · " + score + " Punkte";
    $("feedback-question").textContent = q.frage;
    $("feedback-chosen-block").hidden = !chosen;
    $("feedback-chosen").textContent = chosen ? chosen.text : "";
    // Rückmeldung auf den eigenen Denkfehler, nicht nur auf die Lösung.
    const warum = chosen && typeof chosen.warum === "string" ? chosen.warum.trim() : "";
    $("feedback-chosen-why").textContent = warum;
    $("feedback-chosen-why").hidden = !warum;
    $("feedback-correct-title").textContent = correct.length === 1 ? "Die richtige Antwort" : "Die richtigen Antworten";
    $("feedback-correct").replaceChildren(...correct.map(a => {
      const item = document.createElement("li");
      item.textContent = a.text;
      return item;
    }));
    $("feedback-explanation-block").hidden = !q.erklaerung || !q.erklaerung.trim();
    $("feedback-explanation").textContent = q.erklaerung || "";
    $("feedback-reflection").textContent = correct.length === 1
      ? "Erkläre dir kurz: Warum passt diese Antwort zur Aufgabe?"
      : "Erkläre dir kurz: Warum passen diese Antworten zur Aufgabe? Für den Sprung genügt eine davon.";
    $("feedback-thinking").value = $("thinking").value;
    $("feedback-settings").open = false;
    $("feedback-dialog").showModal();
    $("feedback-title").focus({preventScroll:true});
    $("feedback-dialog").scrollTop = 0;
  }

  function retryQuestion() {
    if (mode !== "lost" || !row) return;
    const requested = Number($("feedback-thinking").value);
    if ([0, 1, 2, 4, 6, 8, 10].includes(requested)) {
      thinking = requested;
      $("thinking").value = String(thinking);
    }
    closeFeedback();
    row = makeRow(row.y);
    camera = row.y - ROW_Y;
    player = spielart === "landung"
      ? { x: W / 2, y: row.y - HOVER, vy: 0 }
      : { x: W / 2, y: row.y + GAP, vy: -JUMP };
    hold = spielart === "landung" ? SINK_TIME : 0;
    sinkt = false; ziel = null; gewaehlt = null; landenBeiAnkunft = false; apexUsed = false; failText = ""; celebration = 0;
    accumulator = 0; last = 0; facing = 1;
    consecutiveCorrect = 0; currentThinking = thinking;
    mode = "playing"; clearInput(); $("overlay").hidden = true;
    $("pause").disabled = false; $("pause").textContent = "Pause";
    setQuestion(); canvas.focus({preventScroll:true});
  }

  $("feedback-retry").addEventListener("click", retryQuestion);
  $("feedback-restart").addEventListener("click", () => {
    $("thinking").value = $("feedback-thinking").value;
    start();
  });
  $("feedback-topics").addEventListener("click", chooseTopic);
  $("feedback-dialog").addEventListener("cancel", e => {
    e.preventDefault(); chooseTopic();
  });

  function finish(won) {
    mode = won ? "won" : "lost";
    $("pause").disabled = true;
    clearInput();
    if (won) {
      let text = `Kronk hat alle ${questions.length} Aufgaben geschafft. ${score} Punkte!`;
      if (spielart === "landung") {
        const beste = selected ? bestzeiten[selected.id] : undefined;
        const neu = !beste || laufzeit < beste;
        if (selected && neu) { bestzeiten[selected.id] = laufzeit; speichereSpielstand(); }
        text += ` Gesamtzeit ${zeitText(laufzeit)}.`;
        text += neu ? " Das ist deine neue Bestzeit!" : ` Deine Bestzeit für diese Sammlung: ${zeitText(beste)}.`;
      }
      showPanel(spielart === "landung" ? "Sicher gelandet!" : "Ganz oben angekommen!", text, "Noch einmal spielen", true);
    } else {
      showFeedback();
    }
    $("status").textContent = won ? "Alle Aufgaben geschafft!" : "Lernpause: Lösung ansehen und erneut üben.";
  }

  // Sagt in Worten, worauf Kronk gerade zielt – auch für Vorlesehilfen.
  function aimLabel() {
    if (!row || !player) return "Kronk lässt sich weiter steuern";
    const i = row.platforms.findIndex(p => player.x >= p.x && player.x <= p.x + p.width);
    return i < 0 ? "Noch kein Feld unter Kronk" : `Ziel: Feld ${i + 1} · „${row.platforms[i].text}“`;
  }

  function step(dt) {
    if (mode !== "playing" || $("unlock-dialog").open) return;
    
    const left = keys.has("ArrowLeft") || [...pointers.values()].includes(-1);
    const right = keys.has("ArrowRight") || [...pointers.values()].includes(1);
    const direction = Number(right) - Number(left);
    if (direction) facing = direction;
    if (direction) { ziel = null; landenBeiAnkunft = false; }
    if (ziel !== null) {
      const rest = ziel - player.x, weg = ZIELFLUG * dt;
      if (Math.abs(rest) > 1) facing = Math.sign(rest);
      if (Math.abs(rest) <= weg) {
        player.x = ziel; ziel = null;
        if (landenBeiAnkunft) { landenBeiAnkunft = false; starteSinkflug(); }
      } else player.x += Math.sign(rest) * weg;
    } else if (!(spielart === "landung" && sinkt)) {   // Im Sinkflug ist die Wahl getroffen.
      player.x = Math.max(28, Math.min(W - 28, player.x + direction * SPEED * dt));
    }
    const previousY = player.y;
    
    if (spielart === "landung") {
      laufzeit += dt;
      if (Math.floor(laufzeit) !== letzteZeit) zeigePunkte();
      if (sinkt) {
        player.y += SINK_SPEED * dt;
      } else {
        hold = Math.max(0, hold - dt);
        setzeStatus(hold
          ? `${aimLabel()} · jetzt „Landen“ drücken`
          : "Kronk sinkt – jetzt zählt die Karte unter ihm!");
        if (!hold && ziel === null) sinkt = true;
      }
    } else if (hold > 0) {
      hold = Math.max(0, hold - dt);
      setzeStatus(`Denkpause · ${Math.ceil(hold)} s · ${aimLabel()}`);
      if (!hold) setzeStatus("Jetzt auf der richtigen Antwort landen!");
    } else {
      player.vy += GRAVITY * dt;
      if (!apexUsed && player.vy >= 0) {
        apexUsed = true;
        if (currentThinking > 0) { hold = currentThinking; player.vy = 0; }
      }
      player.y += player.vy * dt;
    }
    celebration = Math.max(0, celebration - dt);
    
    const faellt = spielart === "landung" ? sinkt : player.vy > 0;
    if (!failText && faellt && previousY <= row.y && player.y >= row.y) {
      const hit = row.platforms.find(p => !p.broken && player.x >= p.x && player.x <= p.x + p.width);
      if (hit) {
        if (hit.richtig) {
          consecutiveCorrect++;
          if (consecutiveCorrect >= 3 && currentThinking > 0.5) {
             currentThinking = Math.max(0, currentThinking - 0.5);
          }
          if (fehlerSpeicher[selected.id]) {
             fehlerSpeicher[selected.id] = fehlerSpeicher[selected.id].filter(f => f !== row.q.frage);
          }
          
          score += 100;
          gesamtPunkte += 100;
          pruefeFreischaltungen();
          speichereSpielstand();
          
          landeEffekte(player.x, row.y);

          // Grünes Aufleuchten auslösen
          const pf = document.querySelector(".playfield");
          pf.classList.remove("success-flash");
          void pf.offsetWidth;
          pf.classList.add("success-flash");

          zeigePunkte();
          hit.solved = true; hit.geloest = uhr;
          player.y = row.y; player.vy = -JUMP; hold = 0; apexUsed = false; celebration = .5;
          oldRows.push(row); oldRows = oldRows.slice(-1); index++;
          if (index === questions.length) { finish(true); return; }
          // Springen führt nach oben, der Landeanflug nach unten.
          row = makeRow(spielart === "landung" ? row.y + ABSTIEG : row.y - GAP, player.x);
          camera = row.y - ROW_Y;
          ziel = null;
          if (spielart === "landung") {
            // Nur optisch: Kronk gleitet in die neue Schwebehöhe, statt zu springen.
            versatz = player.y - (row.y - HOVER);
            player.y = row.y - HOVER; player.vy = 0; sinkt = false; hold = SINK_TIME;
            ziel = null; gewaehlt = null; landenBeiAnkunft = false;
          }
          setQuestion();
        } else {
          consecutiveCorrect = 0;
          currentThinking = thinking; 
          
          if (!fehlerSpeicher[selected.id]) fehlerSpeicher[selected.id] = [];
          if (!fehlerSpeicher[selected.id].includes(row.q.frage)) {
              fehlerSpeicher[selected.id].push(row.q.frage);
              fehlerSpeicher[selected.id] = fehlerSpeicher[selected.id].slice(-MAX_FEHLER);
              speichereSpielstand();
          }

          hit.broken = true; hit.bruch = uhr; bruchEffekte(player.x, row.y); failText = `„${hit.text}“ war hier nicht richtig.`;
          $("status").textContent = "Diese Plattform bricht weg …";
          
          const pf = document.querySelector(".playfield");
          pf.classList.remove("shake");
          void pf.offsetWidth;
          pf.classList.add("shake");
        }
      }
    }
    if (player.y - camera > H + 110) finish(false);
  }
  
  /* ================================================================
     Zeichnen: Höhenwelt, Antworttafeln, Figur, Effekte
     Alles hier ist reine Optik. Physik und Treffer rechnen weiter mit
     camera und player; gezeichnet wird mit der weich nachgeführten sicht.
     ================================================================ */
  const RUHIG = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let sicht = 0, versatz = 0, stauch = 0, neigung = 0, hoehe = 0, letztesX = null, spurZeit = 0;
  let effekte = [];

  const SURFACE = 26;                                  // Höhe der Landefläche mit Ziffer
  const CARD_PAD_TOP = 12, CARD_PAD_BOTTOM = 14, KANTE = 8;
  const ANSWER_SIZES = [24, 22, 20, 18, 16];
  const answerFont = size => `700 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const UI_FONT = '750 15px system-ui, -apple-system, "Segoe UI", sans-serif';
  const BLUE = "#293f77", BLUE_DARK = "#172b59", ORANGE = "#ff9900", RED = "#d3392c";
  // Farben je Tafel: [Leiste oben, Leiste unten, Kante, Fläche unten, Schrift].
  // Grün und Rot bleiben „richtig“ und „falsch“ vorbehalten.
  const TAFELN = [
    ["#4a7be0", "#2f59b5", "#1f3d82", "#e6eefd", BLUE_DARK],
    ["#9467dc", "#7346bb", "#4f2c8a", "#f0e9fc", "#35205f"],
    ["#2396b8", "#147594", "#0c5068", "#e2f3f9", "#0c4256"],
    ["#cc5ea9", "#a83f86", "#77275d", "#fbe9f5", "#5c1c47"]
  ];
  const TAFEL_RICHTIG = ["#45b87a", "#27804f", "#185b36", "#e3f7eb", "#17512f"];
  const TAFEL_FALSCH = ["#ea6457", "#c03024", "#8a1d14", "#fde8e5", "#7c1f16"];

  const mische = (a, b, t) => a + (b - a) * t;
  const klemme = t => Math.max(0, Math.min(1, t));

  // Farbverlauf mit Rückfallfarbe: in Testumgebungen ohne echten Canvas-Kontext
  // liefert createLinearGradient nichts, dann wird einfach die letzte Farbe benutzt.
  function vGradient(y0, y1, stops) {
    try {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      for (const [pos, color] of stops) g.addColorStop(pos, color);
      return g;
    } catch (_) { return stops[stops.length - 1][1]; }
  }

  function roundPath(x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function kreis(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function stern(x, y, r, zacken = 5, innen = .45) {
    ctx.beginPath();
    for (let k = 0; k < zacken * 2; k++) {
      const w = -Math.PI / 2 + k * Math.PI / zacken, q = k % 2 ? r * innen : r;
      ctx.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q);
    }
    ctx.closePath(); ctx.fill();
  }

  function textLines(text, maxWidth) {
    const lines = []; let line = "";
    for (const word of text.split(/\s+/)) {
      let next = line ? line + " " + word : word;
      if (ctx.measureText(next).width <= maxWidth) { line = next; continue; }
      if (line) lines.push(line);
      line = "";
      if (ctx.measureText(word).width <= maxWidth) { line = word; continue; }
      // Sehr lange Wörter werden getrennt – mit Bindestrich, damit die
      // Trennstelle als solche zu erkennen ist.
      for (const char of word) {
        if (line && ctx.measureText(line + char + "-").width > maxWidth) { lines.push(line + "-"); line = ""; }
        line += char;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  // Alle Karten einer Reihe teilen sich eine Schriftgröße: die größte,
  // bei der kein Antwortwort mitten im Wort umbrochen werden muss.
  function measureRow(r) {
    if (r.fontSize) return r;
    r.fontSize = ANSWER_SIZES[ANSWER_SIZES.length - 1];
    for (const size of ANSWER_SIZES) {
      ctx.font = answerFont(size);
      const passt = r.platforms.every(p =>
        p.text.split(/\s+/).every(word => ctx.measureText(word).width <= p.width - 26));
      if (passt) { r.fontSize = size; break; }
    }
    r.lineHeight = Math.round(r.fontSize * 1.14);
    return r;
  }
  function cardHeight(r, p) {
    measureRow(r);
    ctx.font = answerFont(r.fontSize);
    const lines = textLines(p.text, p.width - 26).length;
    return SURFACE + CARD_PAD_TOP + lines * r.lineHeight + CARD_PAD_BOTTOM;
  }
  function rowHeight(r) { return Math.max(...r.platforms.map(p => cardHeight(r, p))); }

  /* ---------------- Hintergrund: vom Boden bis zu den Sternen ---------------- */
  // Himmelsfarben (oben, Mitte, unten) für 0, 45, 75 und 100 Prozent der Route.
  const HIMMEL = [
    [0, [104, 173, 240], [178, 218, 250], [253, 247, 230]],
    [.45, [74, 134, 221], [156, 198, 245], [255, 229, 200]],
    [.75, [74, 78, 178], [184, 128, 205], [255, 190, 150]],
    [1, [35, 42, 120], [92, 104, 204], [206, 176, 242]]
  ];
  function himmelsfarbe(t, nr) {
    let i = 1; while (i < HIMMEL.length - 1 && t > HIMMEL[i][0]) i++;
    const a = HIMMEL[i - 1], b = HIMMEL[i], k = klemme((t - a[0]) / (b[0] - a[0]));
    return `rgb(${a[nr].map((v, n) => Math.round(mische(v, b[nr][n], k))).join(",")})`;
  }
  const CLOUDS = [
    { x: 96, y: 60, s: 1.00, d: .16 }, { x: 438, y: 150, s: .72, d: .16 },
    { x: 262, y: 292, s: .58, d: .30 }, { x: 508, y: 386, s: .88, d: .30 },
    { x: 58, y: 434, s: .66, d: .44 }, { x: 344, y: -26, s: .82, d: .44 }
  ];
  const STERNE = Array.from({ length: 46 }, (_, i) => ({ x: (i * 137.5) % W, y: (i * 89.3) % H, r: .8 + (i % 4) * .5 }));

  // Ein einziger Pfad, damit sich halbtransparente Teile nicht überlagern.
  function wolke(x, y, s) {
    ctx.beginPath();
    for (const [dx, dy, r] of [[0, 0, 24], [30, -13, 31], [64, 1, 22], [-20, 11, 13], [86, 11, 13], [32, 6, 20]]) {
      ctx.moveTo(x + (dx + r) * s, y + dy * s);
      ctx.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  function huegel(y, hoch, breite, phase, farbe, height) {
    ctx.fillStyle = farbe; ctx.beginPath(); ctx.moveTo(0, height);
    for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y - Math.sin(x / breite + phase) * hoch);
    ctx.lineTo(W, height); ctx.closePath(); ctx.fill();
  }
  // Rendsburger Hochbrücke mit Schwebefähre als ferne Silhouette
  function bruecke(y) {
    ctx.strokeStyle = "rgba(41,63,119,.34)"; ctx.lineJoin = "round";
    ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-10, y); ctx.lineTo(W + 10, y); ctx.stroke();
    ctx.lineWidth = 2.5; ctx.beginPath();
    const ober = x => y - 20 - 46 * Math.exp(-Math.pow((Math.abs(x - 300) - 120) / 62, 2));
    for (let x = 80; x < 520; x += 20) {
      ctx.moveTo(x, ober(x)); ctx.lineTo(x + 20, ober(x + 20));
      ctx.moveTo(x, y); ctx.lineTo(x, ober(x)); ctx.lineTo(x + 20, y);
    }
    for (const x of [180, 420]) {
      ctx.moveTo(x - 9, y); ctx.lineTo(x - 26, y + 210); ctx.moveTo(x + 9, y); ctx.lineTo(x + 26, y + 210);
      for (let k = 0; k < 5; k++) {
        const a = 9 + k * 3.4, b = 12.4 + k * 3.4;
        ctx.moveTo(x - a, y + k * 42); ctx.lineTo(x + b, y + (k + 1) * 42);
        ctx.moveTo(x + a, y + k * 42); ctx.lineTo(x - b, y + (k + 1) * 42);
      }
    }
    for (const x of [30, 90, 510, 570]) { ctx.moveTo(x - 5, y); ctx.lineTo(x - 12, y + 210); ctx.moveTo(x + 5, y); ctx.lineTo(x + 12, y + 210); }
    const f = 300 + (RUHIG ? 0 : Math.sin(uhr * .25) * 70);
    ctx.moveTo(f - 18, y); ctx.lineTo(f - 14, y + 112); ctx.moveTo(f + 18, y); ctx.lineTo(f + 14, y + 112);
    ctx.stroke();
    ctx.fillStyle = "rgba(41,63,119,.42)"; roundPath(f - 24, y + 110, 48, 15, 4); ctx.fill();
  }

  function drawSky(height) {
    ctx.fillStyle = vGradient(0, height, [[0, himmelsfarbe(hoehe, 1)], [.55, himmelsfarbe(hoehe, 2)], [1, himmelsfarbe(hoehe, 3)]]);
    ctx.fillRect(0, 0, W, height);

    const nacht = klemme((hoehe - .6) / .3);
    if (nacht > 0) {
      ctx.fillStyle = "#ffffff";
      STERNE.forEach((s, i) => {
        ctx.globalAlpha = nacht * (RUHIG ? .7 : .55 + .4 * Math.sin(uhr * 2 + i));
        kreis(s.x, ((s.y - sicht * .05) % height + height) % height, s.r);
      });
      ctx.globalAlpha = 1;
    }
    // Sonne, die beim Aufstieg sinkt; oben wartet der Mond.
    const sonneY = 96 + hoehe * 420;
    ctx.fillStyle = "#fff3c4";
    for (const [r, a] of [[92, .16], [66, .22], [46, .4]]) { ctx.globalAlpha = a * (1 - nacht); kreis(488, sonneY, r); }
    ctx.globalAlpha = 1 - nacht; ctx.fillStyle = "#ffd866"; kreis(488, sonneY, 32);
    ctx.globalAlpha = nacht;
    ctx.fillStyle = "#fdf6dc"; kreis(478, 92, 30);
    ctx.fillStyle = "rgba(190,176,220,.55)"; kreis(468, 84, 6); kreis(487, 101, 8); kreis(488, 80, 4);
    ctx.globalAlpha = 1;

    // Im Landeanflug kommt der Boden mit jeder Aufgabe näher.
    const boden = (spielart === "landung" ? hoehe * questions.length * GAP : -sicht) * .34;
    if (boden < 420) {
      bruecke(206 + boden * .8);
      huegel(404 + boden, 16, 92, .4, "#a9d3b4", height + 420);
      huegel(448 + boden, 20, 128, 2.2, "#7dbd92", height + 420);
    }

    const span = height + 260, breit = W + 240;
    for (const c of CLOUDS) {
      const y = ((c.y - sicht * c.d) % span + span) % span - 130;
      const x = (c.x + (RUHIG ? 0 : uhr * 20 * c.d) + 120) % breit - 120;
      ctx.globalAlpha = mische(.35 + c.d, .3, nacht);
      ctx.fillStyle = "#c5d9f1"; wolke(x, y + 5 * c.s, c.s);
      ctx.fillStyle = "#ffffff"; wolke(x, y, c.s);
    }
    ctx.globalAlpha = 1;
    drawRail(height);
  }

  // Höhenleiste am rechten Rand: Wie weit ist die Route geschafft?
  function drawRail(height) {
    if (!questions.length) return;
    const x = W - 18, top = 54, bottom = height - 54, h = bottom - top;
    if (h <= 20) return;
    ctx.fillStyle = "rgba(23,43,89,.22)"; roundPath(x - 1, top - 1, 11, h + 2, 6); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.75)"; roundPath(x, top, 9, h, 5); ctx.fill();
    const y = bottom - h * klemme(hoehe);
    const ab = spielart === "landung";
    ctx.fillStyle = ORANGE; roundPath(x, ab ? top : y, 9, ab ? y - top : bottom - y, 5); ctx.fill();
    ctx.fillStyle = "#ffffff"; kreis(x + 4.5, y, 9);
    ctx.fillStyle = ORANGE; kreis(x + 4.5, y, 6);
    if (ab) {                // Landeplatz ganz unten
      ctx.fillStyle = RED; roundPath(x - 9, bottom + 8, 27, 7, 3.5); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x, bottom + 8, 9, 7);
      return;
    }
    // Ziel-Fähnchen ganz oben
    ctx.fillStyle = RED;
    ctx.beginPath(); ctx.moveTo(x + 4, top - 34); ctx.lineTo(x - 16, top - 27); ctx.lineTo(x + 4, top - 20); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.fillRect(x + 3, top - 35, 3, 32);
  }

  /* ---------------- Antworttafeln ---------------- */
  function tafel(r, p, i, x, y, h) {
    const [hell, dunkel, kante, flaeche, schrift] = p.broken ? TAFEL_FALSCH : p.solved ? TAFEL_RICHTIG : TAFELN[i % 4];
    ctx.fillStyle = "rgba(16,30,66,.20)"; roundPath(x + 3, y + KANTE + 5, p.width - 6, h, 17); ctx.fill();
    ctx.fillStyle = kante; roundPath(x, y, p.width, h + KANTE, 17); ctx.fill();
    ctx.fillStyle = vGradient(y, y + h, [[0, "#ffffff"], [1, flaeche]]); roundPath(x, y, p.width, h, 16); ctx.fill();

    // Landefläche mit Ziffer – dieselbe Ziffer wie auf der Tastatur
    ctx.save(); roundPath(x, y, p.width, h, 16); ctx.clip();
    ctx.fillStyle = vGradient(y, y + SURFACE, [[0, hell], [1, dunkel]]); ctx.fillRect(x, y, p.width, SURFACE);
    ctx.fillStyle = "rgba(255,255,255,.28)"; roundPath(x + 6, y + 3, p.width - 12, 6, 3); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2.5; ctx.strokeStyle = dunkel; roundPath(x + 1, y + 1, p.width - 2, h - 2, 15); ctx.stroke();

    ctx.fillStyle = "#ffffff"; kreis(x + 20, y + 14, 10);
    ctx.fillStyle = kante; ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = "center"; ctx.fillText(String(i + 1), x + 20, y + 19.5);
    if (p.solved || p.broken) {
      ctx.fillStyle = "#ffffff"; ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = "right";
      ctx.fillText(p.solved ? "✓ RICHTIG" : "FALSCH", x + p.width - 12, y + 19);
    }
    ctx.font = answerFont(r.fontSize); ctx.textAlign = "center"; ctx.fillStyle = schrift;
    const baseline = y + SURFACE + CARD_PAD_TOP + Math.round(r.fontSize * 0.82);
    textLines(p.text, p.width - 26).forEach((s, n) =>
      ctx.fillText(s, x + p.width / 2, baseline + n * r.lineHeight));
  }

  // Falsche Tafel: bricht gezackt in zwei Hälften, die trudelnd fallen.
  function bruchTafel(r, p, i, y, h) {
    const t = RUHIG ? .12 : uhr - p.bruch, cx = p.x + p.width / 2, halb = p.width / 2 + 8;
    for (const seite of [-1, 1]) {
      ctx.save();
      ctx.globalAlpha = klemme(1.7 - t * 1.6);
      ctx.translate(cx + seite * (3 + t * 55), y + h / 2 + 560 * t * t); ctx.rotate(seite * t * 1.25);
      ctx.beginPath(); ctx.moveTo(seite * halb, -h / 2 - 8);
      for (let k = 0; k <= 6; k++) ctx.lineTo((k % 2 ? 9 : -9), -h / 2 - 8 + k * (h + 24) / 6);
      ctx.lineTo(seite * halb, h / 2 + 16); ctx.closePath(); ctx.clip();
      tafel(r, p, i, -p.width / 2, -h / 2, h);
      ctx.restore();
    }
  }

  function drawPlatform(r, p, i, y) {
    const h = cardHeight(r, p);
    if (p.broken) { bruchTafel(r, p, i, y, h); return; }
    // Neue Tafeln federn kurz nacheinander ins Bild.
    const t = RUHIG ? 1 : klemme((uhr - r.geboren - i * .05) / .3);
    if (t >= 1) { tafel(r, p, i, p.x, y, h); return; }
    const u = t - 1, s = .6 + .4 * (1 + 2.7 * u * u * u + 1.7 * u * u);
    ctx.save(); ctx.globalAlpha = klemme(t * 2.5);
    ctx.translate(p.x + p.width / 2, y + h / 2); ctx.scale(s, s);
    tafel(r, p, i, -p.width / 2, -h / 2, h);
    ctx.restore();
  }

  // Geschaffte Reihe: Die richtige Tafel leuchtet grün nach und gibt unter
  // Kronk nach. Danach bleibt ein schmaler Routenbalken stehen.
  function drawTrail(r) {
    const y = r.y - sicht;
    if (y < -60 || y > renderHeight + 60) return;
    r.platforms.forEach((p, i) => {
      if (!p.richtig) return;
      const t = p.solved && !RUHIG ? klemme((uhr - p.geloest) / .6) : 1;
      ctx.save();
      if (t < 1) {
        ctx.globalAlpha = 1 - t * t;
        tafel(r, p, i, p.x, y + 12 * Math.sin(Math.min(1, t * 2) * Math.PI) , cardHeight(r, p));
      }
      if (spielart !== "landung") {
        ctx.globalAlpha = .7 * t; ctx.fillStyle = ORANGE;
        roundPath(p.x + 6, y, p.width - 12, 8, 4); ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawRow(r, old = false) {
    if (old) { drawTrail(r); return; }
    const y = r.y - sicht;
    if (y < -260 || y > renderHeight + 160) return;
    measureRow(r);
    r.platforms.forEach((p, i) => drawPlatform(r, p, i, y));
  }

  /* ---------------- Zielhilfe, Denkpause, Serie ---------------- */
  function targetPlatform() {
    return row && row.platforms.find(p => player.x >= p.x && player.x <= p.x + p.width) || null;
  }

  function drawAim() {
    if (mode !== "playing" || !row || !player || failText) return;
    const rowY = row.y - sicht, py = player.y + versatz - sicht;
    if (py > rowY - 4) return;
    const target = targetPlatform();
    if (!target) return;
    if (spielart === "landung") {   // Peilstrahl von Kronk zur gewählten Tafel
      ctx.save(); ctx.fillStyle = vGradient(py, rowY, [[0, "rgba(255,214,102,0)"], [1, "rgba(255,214,102,.75)"]]);
      ctx.beginPath(); ctx.moveTo(player.x - 12, py + 6); ctx.lineTo(player.x + 12, py + 6);
      ctx.lineTo(target.x + target.width - 6, rowY); ctx.lineTo(target.x + 6, rowY); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    const h = cardHeight(row, target), puls = RUHIG ? .5 : .5 + .5 * Math.sin(uhr * 7);
    ctx.save(); ctx.strokeStyle = ORANGE;
    ctx.globalAlpha = .3; ctx.lineWidth = 9 + puls * 5; roundPath(target.x - 4, rowY - 4, target.width + 8, h + KANTE + 8, 20); ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  }
  // Landeschatten auf der Zielfläche – zeigt die Entfernung an
  function drawSchatten() {
    if (mode !== "playing" || !row || failText || !targetPlatform()) return;
    const rowY = row.y - sicht, py = player.y + versatz - sicht;
    if (py > rowY - 4) return;
    if (spielart === "landung") {   // Zielscheibe statt Schatten
      const mitte = Math.min(Math.max(player.x, 40), W - 40);
      ctx.save(); ctx.translate(mitte, rowY + SURFACE / 2); ctx.scale(1, .5);
      for (const [r, farbe] of [[22, "#ffffff"], [16, RED], [10, "#ffffff"], [5, RED]]) { ctx.fillStyle = farbe; kreis(0, 0, r); }
      ctx.restore(); return;
    }
    const near = Math.max(.18, Math.min(1, 1 - (rowY - py) / 380));
    ctx.save(); ctx.globalAlpha = .25 + near * .3; ctx.fillStyle = "#0b1736";
    ctx.beginPath(); ctx.ellipse(player.x, rowY + SURFACE / 2, 16 + near * 14, 4 + near * 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Denkpause: nur die verbleibenden Sekunden unter Kronk, ohne Ring.
  function drawHold() {
    if (!(hold > 0) || !player) return;
    const landung = spielart === "landung";
    if (landung && hold > 3) return;   // erst die letzten drei Sekunden warnen
    const cx = player.x, chipY = player.y + versatz - sicht + 10;
    ctx.save();
    ctx.fillStyle = "#ffffff"; roundPath(cx - 23, chipY - 2, 46, 34, 17); ctx.fill();
    ctx.fillStyle = landung ? RED : BLUE; roundPath(cx - 21, chipY, 42, 30, 15); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = '800 19px system-ui, sans-serif'; ctx.textAlign = "center";
    ctx.fillText(String(Math.ceil(hold)), cx, chipY + 21);
    ctx.restore();
  }

  // Serie: sichtbare Belohnung für mehrere richtige Antworten hintereinander
  function drawUhr() {
    const beste = selected && bestzeiten[selected.id], text = zeitText(laufzeit);
    ctx.save(); ctx.textAlign = "left";
    ctx.fillStyle = "rgba(16,30,66,.72)"; roundPath(14, 14, 104, beste ? 62 : 42, 16); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(35, 36, 9, 0, Math.PI * 2);
    const w = laufzeit * Math.PI * 2 / 10 - Math.PI / 2;
    ctx.moveTo(35, 36); ctx.lineTo(35 + Math.cos(w) * 7, 36 + Math.sin(w) * 7); ctx.moveTo(35, 27); ctx.lineTo(35, 22); ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.font = '800 23px system-ui, sans-serif'; ctx.fillText(text, 53, 44);
    if (beste) { ctx.font = '700 13px system-ui, sans-serif'; ctx.fillStyle = "#ffd866"; ctx.fillText(`Bestzeit ${zeitText(beste)}`, 26, 66); }
    ctx.restore();
  }
  function drawStreak() {
    if (spielart === "landung") { if (row) drawUhr(); return; }
    if (mode !== "playing" || consecutiveCorrect < 2) return;
    const text = `Serie × ${consecutiveCorrect}`;
    ctx.save(); ctx.font = UI_FONT;
    const w = ctx.measureText(text).width + 50, s = 1 + Math.max(0, stauch) * .18;
    ctx.translate(14, 14); ctx.scale(s, s);
    ctx.fillStyle = "#c26f00"; roundPath(0, 3, w, 34, 17); ctx.fill();
    ctx.fillStyle = vGradient(0, 34, [[0, "#ffc24d"], [1, ORANGE]]); roundPath(0, 0, w, 34, 17); ctx.fill();
    ctx.fillStyle = "#ffffff"; stern(19, 17.5, 10);
    ctx.fillStyle = BLUE_DARK; ctx.textAlign = "left"; ctx.fillText(text, 35, 22.5);
    ctx.restore();
  }

  /* ---------------- Effekte: Sterne, Staub, Punkte, Glitzerspur ---------------- */
  function effekt(e) {
    if (RUHIG && e.art !== "text") return;
    effekte.push({ vx: 0, vy: 0, g: 0, alter: 0, dauer: .7, r: 5, dreh: 0, ...e });
    if (effekte.length > 160) effekte.shift();
  }
  function landeEffekte(x, y) {
    stauch = 1;
    const farben = ["#ff9900", "#ffd54a", "#ffffff", "#45b87a", "#5b8cf0"];
    for (let i = 0; i < 18; i++) {
      const w = -Math.PI * (.08 + .84 * Math.random()), v = 140 + Math.random() * 240;
      effekt({ art: i % 3 ? "stern" : "punkt", x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, g: 620,
        farbe: farben[i % 5], r: 5 + Math.random() * 6, dauer: .6 + Math.random() * .4, dreh: Math.random() * 12 - 6 });
    }
    for (let i = 0; i < 8; i++) effekt({ art: "staub", x, y: y + 2, vx: (i - 3.5) * 36, vy: -14, farbe: "#ffffff", r: 9, dauer: .45 });
    effekt({ art: "text", text: "+100", x: Math.min(W - 70, x + 62), y: y - 128, vy: -110, farbe: "#ffffff", dauer: .9 });
  }
  function bruchEffekte(x, y) {
    for (let i = 0; i < 14; i++) effekt({ art: "splitter", x: x + (Math.random() - .5) * 90, y, vx: (Math.random() - .5) * 300,
      vy: -60 - Math.random() * 190, g: 900, farbe: i % 2 ? "#ea6457" : "#ffffff", r: 4 + Math.random() * 6, dauer: .9, dreh: Math.random() * 16 - 8 });
  }
  function drawEffekte(texte) {
    for (const e of effekte) {
      if ((e.art === "text") !== texte) continue;
      const t = e.alter / e.dauer, y = e.y - sicht;
      ctx.save(); ctx.globalAlpha = klemme((1 - t) * (e.art === "staub" ? .7 : 1.8)); ctx.fillStyle = e.farbe;
      if (e.art === "text") {
        ctx.font = '850 27px system-ui, sans-serif'; ctx.textAlign = "center"; ctx.lineJoin = "round";
        ctx.lineWidth = 6; ctx.strokeStyle = BLUE_DARK; ctx.strokeText(e.text, e.x, y); ctx.fillText(e.text, e.x, y);
      } else {
        ctx.translate(e.x, y); ctx.rotate(e.dreh * e.alter);
        if (e.art === "stern") stern(0, 0, e.r * (1 - t * .4));
        else if (e.art === "funkel") stern(0, 0, e.r * (1 - t), 4, .3);
        else if (e.art === "splitter") ctx.fillRect(-e.r, -e.r / 2, e.r * 2, e.r);
        else kreis(0, 0, e.art === "staub" ? e.r * (1 + t * 1.3) : e.r * .6);
      }
      ctx.restore();
    }
  }

  // Führt Kamera, Federung und Effekte weich nach; ändert nie die Spielphysik.
  function aktualisiereOptik(dt) {
    if (!player) { sicht = camera; versatz = 0; stauch = 0; neigung = 0; hoehe = spielart === "landung" ? 1 : 0; letztesX = null; effekte = []; return; }
    if (mode !== "playing") return;
    uhr += dt;
    const weg = questions.length ? index / questions.length : 0;
    const zielHoehe = spielart === "landung" ? 1 - weg : weg;
    if (RUHIG || Math.abs(camera - sicht) > GAP * 3) { sicht = camera; versatz = 0; }
    else { sicht += (camera - sicht) * (1 - Math.exp(-dt * 8)); versatz *= Math.exp(-dt * 8); }
    hoehe += (zielHoehe - hoehe) * (RUHIG ? 1 : 1 - Math.exp(-dt * 3));
    stauch = Math.max(0, stauch - dt * 4.5);
    const tempo = letztesX === null || !dt ? 0 : (player.x - letztesX) / dt / SPEED;
    letztesX = player.x;
    neigung += (Math.max(-1, Math.min(1, tempo)) * .2 - neigung) * (1 - Math.exp(-dt * 12));

    for (const e of effekte) { e.alter += dt; e.vy += e.g * dt; e.x += e.vx * dt; e.y += e.vy * dt; }
    effekte = effekte.filter(e => e.alter < e.dauer);
    // Besondere Kronks ziehen eine Spur hinter sich her.
    const spur = (kronkLevel.find(k => k.id === aktiverKronk) || {}).spur;
    spurZeit += dt;
    if (spur && spurZeit > .05) {
      spurZeit = 0;
      effekt({ art: "funkel", x: player.x + (Math.random() - .5) * 70, y: player.y + versatz - 15 - Math.random() * 60,
        vy: 30, farbe: spur[Math.floor(Math.random() * spur.length)], r: 6 + Math.random() * 6, dauer: .7 });
    }
  }

  // Fallschirm: offen beim Schweben, zusammengezogen im Sinkflug.
  function fallschirm(offen) {
    const breite = mische(26, 74, offen), y = -148 - (1 - offen) * 8;
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 1.8; ctx.beginPath();
    for (const k of [-1, -.34, .34, 1]) { ctx.moveTo(k * breite, y + 8); ctx.lineTo(k * 12, -58); }
    ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.moveTo(-breite, y + 8); ctx.bezierCurveTo(-breite, y - 56, breite, y - 56, breite, y + 8);
    for (let k = 3; k >= 1; k--) {
      const rechts = -breite + breite * 2 * k / 3, links = rechts - breite * 2 / 3;
      ctx.quadraticCurveTo((rechts + links) / 2, y - 6, links, y + 8);
    }
    ctx.closePath(); ctx.clip();
    [ORANGE, "#ffffff", "#d3392c", "#ffffff", ORANGE].forEach((farbe, k) => {
      ctx.fillStyle = farbe; ctx.fillRect(-breite + k * breite * .4, y - 60, breite * .4 + 1, 80);
    });
    ctx.fillStyle = vGradient(y - 45, y + 10, [[0, "rgba(255,255,255,.28)"], [1, "rgba(16,30,66,.22)"]]);
    ctx.fillRect(-breite, y - 60, breite * 2, 80);
    ctx.restore();
  }

  function drawKronk() {
    const hoch = player.vy < 0 && !(celebration > 0) && mode !== "won";
    const img = celebration > 0 || mode === "won" ? images.jubel : hoch ? images.sprung : images.normal;
    if (!img) return;
    // Alle Bilder sind gleich breit; Hut oder Krone machen sie nur höher.
    const w = 134.5, h = w * img.naturalHeight / img.naturalWidth, y = player.y + versatz - sicht;
    if (hoehe > .7) {        // heller Schein, damit der schwarze Kronk nachts lesbar bleibt
      ctx.fillStyle = "#ffffff";
      for (const r of [62, 48, 34]) { ctx.globalAlpha = .13 * klemme((hoehe - .7) * 5); kreis(player.x, y - 46, r); }
      ctx.globalAlpha = 1;
    }
    let sx = 1, sy = 1, dreh = neigung;
    if (!RUHIG) {
      const zug = Math.min(1, Math.abs(player.vy) / JUMP) * .08, druck = Math.sin(stauch * Math.PI) * .2;
      sx = 1 - zug + druck; sy = 1 + zug - druck;
      if (failText) dreh = facing * .35;
      if (hold > 0) sy += Math.sin(uhr * 9) * .02;
    } else dreh = 0;
    ctx.save(); ctx.translate(player.x, y);
    const landung = spielart === "landung" && !failText && mode !== "won";
    if (landung && !RUHIG) dreh = -neigung * .8 + (sinkt ? 0 : Math.sin(uhr * 1.7) * .05);
    ctx.rotate(dreh);
    if (landung) fallschirm(sinkt ? Math.max(0, 1 - (HOVER - (row.y - player.y)) / 60) : 1);
    // Das Sprungbild blickt von Haus aus nach links, die anderen nach rechts.
    ctx.scale((hoch ? -facing : facing) * sx, sy);
    ctx.drawImage(img, -w / 2, -h, w, h); ctx.restore();
    // Fußmarker: zeigt genau die Stelle, die zählt
    ctx.fillStyle = "#ffffff"; roundPath(player.x - 13, y - 6, 26, 9, 4.5); ctx.fill();
    ctx.fillStyle = RED; roundPath(player.x - 11, y - 4, 22, 5, 2.5); ctx.fill();
  }

  function draw() {
    if (canvasDpr !== (window.devicePixelRatio || 1)) resizeCanvas();
    const height = renderHeight;
    ctx.clearRect(0, 0, W, height);
    drawSky(height);
    if (!player) return;
    oldRows.forEach(r => drawRow(r, true));
    // Sterne und Staub hinter den Tafeln, damit deren Text lesbar bleibt.
    drawEffekte(false);
    drawAim();
    drawRow(row);
    drawSchatten();
    drawKronk();
    drawEffekte(true);
    drawHold();
    drawStreak();
  }

  function frame(time) {
    const dt = Math.min((time - last) / 1000 || 0, .05); last = time;
    if (mode === "playing" && !$("unlock-dialog").open) { accumulator += dt; while (accumulator >= 1 / 120) { step(1 / 120); accumulator -= 1 / 120; } } else accumulator = 0;
    showNextUnlock(); aktualisiereOptik(dt); draw(); requestAnimationFrame(frame);
  }
  
  for (const [id, direction] of [["left", -1], ["right", 1]]) {
    const button = $(id);
    button.addEventListener("pointerdown", e => { e.preventDefault(); if (mode !== "playing") return; button.setPointerCapture(e.pointerId); pointers.set(e.pointerId, direction); button.classList.add("held"); });
    const release = e => { pointers.delete(e.pointerId); if (![...pointers.values()].includes(direction)) button.classList.remove("held"); };
    button.addEventListener("pointerup", release); button.addEventListener("pointercancel", release); button.addEventListener("lostpointercapture", release);
    button.addEventListener("contextmenu", e => e.preventDefault());
  }
  
  // Auf dem Spielfeld selbst steuern: linke oder rechte Hälfte gedrückt halten.
  {
    const field = document.querySelector(".playfield");
    const markHeld = () => {
      const dirs = [...pointers.values()];
      $("left").classList.toggle("held", dirs.includes(-1));
      $("right").classList.toggle("held", dirs.includes(1));
    };
    field.addEventListener("pointerdown", e => {
      if (mode !== "playing" || !row || !player || failText || $("unlock-dialog").open || $("feedback-dialog").open) return;
      if (e.button !== undefined && e.button !== 0) return;
      // Die tatsächliche Zeichenfläche verwenden: Sie ist im Querformat
      // oft schmaler als das Spielfeld und berücksichtigt die Pixeldichte.
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const x = (e.clientX - rect.left) * W / rect.width;
        const y = (e.clientY - rect.top) * renderHeight / rect.height;
        const cardY = row.y - camera;
        const hit = row.platforms.findIndex(p => !p.broken &&
          x >= p.x && x <= p.x + p.width && y >= cardY && y <= cardY + cardHeight(row, p));
        if (hit !== -1) {
          e.preventDefault();
          clearInput();
          // Landeanflug: Erst wählen, dann landen – mit „Landen“ oder einem
          // zweiten Tipp auf die Tafel, über der Kronk schon steht.
          const p = row.platforms[hit], amZiel = ziel ?? player.x;
          if (spielart === "landung" && gewaehlt === p && amZiel >= p.x && amZiel <= p.x + p.width) starteSinkflug();
          else { aimAt(hit); gewaehlt = p; }
          return;
        }
      }
      e.preventDefault();
      const bounds = field.getBoundingClientRect();
      const direction = e.clientX - bounds.left < bounds.width / 2 ? -1 : 1;
      try { field.setPointerCapture(e.pointerId); } catch (_) {}
      pointers.set(e.pointerId, direction); markHeld();
    });
    const release = e => { pointers.delete(e.pointerId); markHeld(); };
    field.addEventListener("pointerup", release);
    field.addEventListener("pointercancel", release);
    field.addEventListener("lostpointercapture", release);
    field.addEventListener("contextmenu", e => e.preventDefault());
  }

  {
    const button = $("drop");
    button.addEventListener("pointerdown", e => { e.preventDefault(); starteSinkflug(); });
    button.addEventListener("contextmenu", e => e.preventDefault());
  }

  window.addEventListener("keydown", e => {
    if ($("unlock-dialog").open || $("feedback-dialog").open || $("einweisung").open || ["SELECT", "INPUT"].includes(e.target.tagName)) return;
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) { e.preventDefault(); if (mode === "playing") keys.add(e.key); }
    // Außerhalb der Runde muss die Leertaste Knöpfe wie „Los geht’s!“ auslösen.
    if (mode === "playing" && ["ArrowDown", " ", "Spacebar"].includes(e.key)) { e.preventDefault(); if (!e.repeat) starteSinkflug(); }
    if (e.key.toLowerCase() === "p" && !e.repeat) pause();
    if (e.key.toLowerCase() === "f" && !e.repeat) toggleVollbild();
    
    if (["1", "2", "3", "4"].includes(e.key)) aimAt(Number(e.key) - 1);
  });
  
  window.addEventListener("keyup", e => keys.delete(e.key));
  window.addEventListener("blur", () => { clearInput(); if (mode === "playing") pause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "playing") pause(); });
  
  $("kronk-select").addEventListener("change", async (e) => {
    const gewaehlt = e.target.value;
    const geladen = await ladeKronkBilder(gewaehlt);
    // Fehlt eine Bilddatei, bleibt der bisherige Kronk stehen, statt dass
    // das Warten nie endet und Kronk unsichtbar wird.
    if (!geladen) { e.target.value = aktiverKronk; $("status").textContent = "Dieser Kronk lässt sich gerade nicht laden."; return; }
    aktiverKronk = gewaehlt;
    Object.assign(images, geladen);
    speichereSpielstand();
  });

  /* ---------------- Vollbild ----------------
   * Nimmt Adressleiste und Tabs aus dem Bild. Auf dem iPad kann Safari das;
   * auf dem iPhone nicht – dort (und überall sonst) bleibt „Zum Startbildschirm
   * hinzufügen“ der Weg zur randlosen Ansicht. Der Knopf zeigt sich nur, wenn
   * der Browser wirklich mitmacht und die Seite nicht ohnehin als App läuft. */
  const vollbildZiel = document.documentElement || null;
  const kannVollbild = !!(vollbildZiel && (vollbildZiel.requestFullscreen || vollbildZiel.webkitRequestFullscreen));
  const alsAppGestartet = typeof matchMedia === "function"
    ? ["standalone", "fullscreen", "minimal-ui"].some(m => matchMedia(`(display-mode: ${m})`).matches)
    : typeof navigator !== "undefined" && navigator.standalone === true;
  const imVollbild = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

  function zeigeVollbildKnopf() {
    const button = $("fullscreen");
    if (!button) return;
    button.hidden = !kannVollbild || alsAppGestartet;
    const an = imVollbild();
    button.textContent = an ? "Vollbild beenden" : "Vollbild";
    attr(button, "aria-pressed", String(an));
  }

  async function toggleVollbild() {
    if (!kannVollbild) return;
    try {
      if (imVollbild()) {
        await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen());
      } else {
        await (vollbildZiel.requestFullscreen
          ? vollbildZiel.requestFullscreen({ navigationUI: "hide" })
          : vollbildZiel.webkitRequestFullscreen());
      }
    } catch (_) {
      $("status").textContent = "Vollbild lässt sich hier nicht einschalten.";
    }
    zeigeVollbildKnopf();
    resizeCanvas();
  }

  $("fullscreen").addEventListener("click", toggleVollbild);
  for (const name of ["fullscreenchange", "webkitfullscreenchange"]) {
    document.addEventListener(name, () => { zeigeVollbildKnopf(); resizeCanvas(); });
  }
  zeigeVollbildKnopf();

  $("gamemode").addEventListener("change", e => {
    spielart = e.target.value === "landung" ? "landung" : "sprung";
    uebernehmeSpielart(); speichereSpielstand();
    // Der Einstellungsblock unter dem Startknopf wechselt mit.
    if (["ready", "won", "lost", "paused"].includes(mode)) {
      $("time-label").hidden = spielart === "landung";
    }
    if (mode === "ready") $("panel-text").textContent = ERKLAERUNG[spielart];
  });

  $("subject").addEventListener("change", updateGrades);
  $("grade").addEventListener("change", updateTopics);
  $("topic").addEventListener("change", updateSelected);
  $("choose-topic").addEventListener("click", chooseTopic);
  $("pause").addEventListener("click", pause);
  // Einweisung: zeigt je Spielart einmal pro Besuch, was zu tun ist.
  const eingewiesen = new Set();
  function losOderEinweisung() {
    const art = $("gamemode").value, dialog = $("einweisung");
    if (mode !== "ready" || !selected || eingewiesen.has(art)) { start(); return; }
    dialog.className = `einweisung ${art}`;
    $("einweisung-titel").textContent = art === "landung" ? "Kronk landet" : "Kronk springt";
    $("einweisung-ziel").textContent = art === "landung" ? "Lande schnell und sicher unten!" : "Hüpfe bis zu den Sternen!";
    $("einweisung-schritte").replaceChildren(...(art === "landung"
      ? ["Kronk schwebt. Tippe auf die richtige Tafel.", "Drücke auf „Landen“. Erst dann geht es runter.", "Die Uhr läuft: Schaffst du eine neue Bestzeit?"]
      : ["Kronk springt von allein und fällt wieder herunter.", "Lenke ihn rechtzeitig über die richtige Tafel.", "Mit jeder richtigen Antwort geht es höher."]).map(text => {
        const li = document.createElement("li"); li.textContent = text; return li;
      }));
    $("einweisung-kronk").src = `assets/${aktiverKronk}-normal.png`;
    dialog.showModal();
  }
  $("einweisung-los").addEventListener("click", () => {
    eingewiesen.add($("gamemode").value); $("einweisung").close(); start();
  });
  $("start").addEventListener("click", () => mode === "paused" ? pause() : losOderEinweisung());

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(entries => {
      const height = entries[0].target.getBoundingClientRect().height + 12;
      document.querySelector(".stage").style.setProperty("--question-height", `${height}px`);
    }).observe(document.querySelector(".question"));
    new ResizeObserver(resizeCanvas).observe(document.querySelector(".playfield"));
  }
  window.addEventListener("resize", resizeCanvas);

  // Liefert die drei Bilder eines Kronks oder null, wenn eines fehlt.
  async function ladeKronkBilder(id) {
    try {
      const geladen = await Promise.all(["normal", "jubel", "sprung"].map(name => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve([name, img]);
        img.onerror = () => reject(Error(`assets/${id}-${name}.png`));
        img.src = `assets/${id}-${name}.png`;
      })));
      return Object.fromEntries(geladen);
    } catch (_) { return null; }
  }

  async function init() {
    try {
      await loadCollections();
      $("start").disabled = true;
      ladeSpielstand();
      raeumeFehlerAuf();
      aktualisiereKronkMenue(); uebernehmeSpielart();
      const bilder = await ladeKronkBilder(aktiverKronk);
      if (!bilder) throw Error(`Kronk-Bilder fehlen: assets/${aktiverKronk}-*.png`);
      Object.assign(images, bilder);
      chooseTopic();
    } catch (e) { mode = "error"; showPanel("Dateien prüfen", e.message, "Bitte Dateien korrigieren"); $("start").disabled = true; }
    resizeCanvas(); requestAnimationFrame(frame);
  }
  // Offline-Betrieb; beim direkten Öffnen der Datei (file://) nicht möglich.
  if (typeof navigator !== "undefined" && navigator.serviceWorker &&
      typeof location !== "undefined" && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  init();
})();
