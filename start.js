/* Startbildschirm: zeigt die Auswahlfelder als große Kacheln.
 * Die <select>-Felder in index.html bleiben die einzige Quelle für spiel.js.
 * Jede Kachel setzt nur den Wert ihres Felds und meldet "change". Fällt diese
 * Datei aus, erscheinen wieder die normalen Auswahlfelder. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const card = document.querySelector(".card"), game = document.querySelector(".game");
  const selection = $("selection"), overlay = $("overlay"), hero = $("hero-kronk");
  const FELDER = [
    { id: "gamemode", titel: "Spielart", art: "modus" },
    { id: "subject", titel: "Fach" },
    { id: "grade", titel: "Klasse" },
    { id: "topic", titel: "Thema", art: "thema" },
    { id: "kronk-select", titel: "Dein Kronk", art: "figur" }
  ];
  const MODUS = { sprung: ["Kronk springt", "Hüpfe hinauf bis zu den Sternen."], landung: ["Kronk landet", "Ziel wählen, landen – gegen die Uhr."] };
  const SCHRITTE = {
    sprung: ["Kronk springt von allein. Lies die Frage.", "Lenke ihn über die richtige Tafel.", "Jede richtige Antwort bringt ihn höher!"],
    landung: ["Kronk schwebt am Fallschirm. Lies die Frage.", "Tippe auf die richtige Tafel.", "Drücke auf „Landen“. Die Uhr läuft!"]
  };
  const el = (name, klasse, text) => {
    const e = document.createElement(name);
    if (klasse) e.className = klasse;
    if (text) e.textContent = text;
    return e;
  };

  for (const feld of FELDER) {
    feld.select = $(feld.id);
    feld.gruppe = el("fieldset", `kacheln ${feld.art || ""}`);
    feld.legende = el("legend", "", feld.titel);
    feld.gruppe.append(feld.legende);
    feld.liste = el("div", "kachel-liste");
    feld.gruppe.append(feld.liste);
    const label = feld.select.closest("label");
    label.after(feld.gruppe);
    label.hidden = true;
    feld.select.addEventListener("change", () => setTimeout(abgleichen));
  }

  // Noch nicht freigeschaltete Figuren stehen nicht im Auswahlfeld.
  function eintraege(feld) {
    const offen = [...feld.select.options].map(o => ({ wert: o.value, text: o.text }));
    if (feld.art !== "figur" || !window.KRONK_FIGUREN) return offen;
    return window.KRONK_FIGUREN.map(f => ({
      wert: f.id, text: f.name, punkte: f.pointsNeeded, gesperrt: !offen.some(o => o.wert === f.id)
    }));
  }

  function kachel(feld, e) {
    const label = el("label", `kachel${e.gesperrt ? " gesperrt" : ""}`), input = el("input");
    input.type = "radio"; input.name = `kachel-${feld.id}`; input.value = e.wert; input.disabled = !!e.gesperrt;
    input.addEventListener("change", () => {
      feld.select.value = e.wert;
      feld.select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    label.append(input);
    if (feld.art === "figur") {
      const bild = el("img"); bild.src = `assets/${e.wert}-normal.png`; bild.alt = "";
      label.append(bild);
    }
    const text = el("span", "kachel-text");
    if (feld.art === "modus" && MODUS[e.wert]) text.append(el("strong", "", MODUS[e.wert][0]), el("small", "", MODUS[e.wert][1]));
    else text.append(el("strong", "", e.text));
    if (e.gesperrt) text.append(el("small", "", `ab ${e.punkte.toLocaleString("de-DE")} Punkten`));
    label.append(text);
    return label;
  }

  function abgleichen() {
    for (const feld of FELDER) {
      const liste = eintraege(feld), stand = JSON.stringify(liste);
      if (feld.stand !== stand) {
        feld.stand = stand;
        feld.liste.replaceChildren(...liste.map(e => kachel(feld, e)));
      }
      for (const input of feld.liste.querySelectorAll("input")) {
        input.checked = input.value === feld.select.value;
        input.parentElement.classList.toggle("aktiv", input.checked);
      }
      if (feld.art === "thema") feld.legende.textContent = [feld.titel, $("collection-info").textContent].filter(Boolean).join(" · ");
      if (feld.art === "figur") {
        const punkte = /Gesamt ([\d.]+)/.exec($("score").textContent);
        feld.legende.textContent = feld.titel + (punkte ? ` · ${punkte[1]} Punkte gesammelt` : "");
      }
    }
    const modus = $("gamemode").value;
    if ($("start-steps").dataset.modus !== modus) {
      $("start-steps").dataset.modus = modus;
      $("hero-titel").textContent = modus === "landung" ? "Sicher landen mit Kronk!" : "Hoch hinaus mit Kronk!";
      $("start-steps").replaceChildren(...SCHRITTE[modus].map(s => el("li", "", s)));
    }
    const bild = `assets/${$("kronk-select").value || "kronk"}-jubel.png`;
    if (hero.getAttribute("src") !== bild) hero.src = bild;
  }

  // Große Auswahl nur vor dem Spiel, nicht bei Pause, Sieg oder Ladefehler.
  let offen = false;
  function ansicht() {
    const jetzt = !overlay.hidden && !selection.hidden && $("subject").options.length > 0;
    card.classList.toggle("setup", jetzt);
    game.classList.toggle("setup", jetzt);
    if (jetzt) {
      abgleichen();
      if (!offen) { overlay.scrollTop = 0; $("start").focus({ preventScroll: true }); }
    }
    offen = jetzt;
  }

  const beobachter = new MutationObserver(ansicht);
  for (const e of [overlay, selection]) beobachter.observe(e, { attributes: true, attributeFilter: ["hidden"] });
  for (const feld of FELDER) beobachter.observe(feld.select, { childList: true });
  ansicht();
})();
