// Deutsch, Klasse 6: Zeitformen erkennen, bilden und verwenden.
// Diese Datei kann als Vorlage kopiert werden. Sie zeigt auch, wie "warum"
// bei einer falschen Antwort den eigenen Denkfehler erklärt (optional).
window.KRONK_SAMMLUNGEN["deutsch-6-zeitformen"] = {
  mischen: true,
  fragen: [
    { frage: "Welcher Satz steht im Präteritum?", antworten: [
      { text: "Ich spielte.", richtig: true },
      { text: "Ich spiele.", richtig: false, warum: "Das ist das Präsens: Es passiert gerade jetzt." },
      { text: "Ich werde spielen.", richtig: false, warum: "Das ist das Futur I: Es passiert erst in der Zukunft." }
    ], erklaerung: "„Ich spielte“ steht im Präteritum, einer Zeitform der Vergangenheit." },
    { frage: "Welcher Satz steht im Perfekt?", antworten: [
      { text: "Wir haben gelacht.", richtig: true },
      { text: "Wir lachten.", richtig: false, warum: "Das ist das Präteritum. Es kommt ohne haben oder sein aus – genau daran erkennst du den Unterschied zum Perfekt." }
    ], erklaerung: "Das Perfekt wird mit haben oder sein und dem Partizip II gebildet: haben gelacht." },
    { frage: "Welche Sätze stehen im Präsens? Lande auf einer der richtigen Antworten.", antworten: [
      { text: "Du liest.", richtig: true },
      { text: "Wir lernen.", richtig: true },
      { text: "Sie hat gelesen.", richtig: false, warum: "Das ist das Perfekt: hat plus Partizip II (gelesen)." },
      { text: "Er lernte.", richtig: false, warum: "Das ist das Präteritum. Die Endung -te zeigt die Vergangenheit an." }
    ], erklaerung: "„Du liest“ und „Wir lernen“ stehen im Präsens. „Sie hat gelesen“ steht im Perfekt, „Er lernte“ im Präteritum." },
    { frage: "Welcher Satz steht im Plusquamperfekt?", antworten: [
      { text: "Ich hatte gegessen.", richtig: true },
      { text: "Ich habe gegessen.", richtig: false, warum: "Das ist das Perfekt. Es wird mit „habe“ gebildet, nicht mit „hatte“." },
      { text: "Ich aß.", richtig: false, warum: "Das ist das Präteritum. Es besteht hier nur aus einem Verb." }
    ], erklaerung: "Das Plusquamperfekt erkennst du an „hatte“ oder „war“ und dem Partizip II." },
    { frage: "Welcher Satz steht im Futur I?", antworten: [
      { text: "Wir werden gewinnen.", richtig: true },
      { text: "Wir gewinnen.", richtig: false, warum: "Das ist das Präsens. Es fehlt eine Form von „werden“." },
      { text: "Wir haben gewonnen.", richtig: false, warum: "Das ist das Perfekt: haben plus Partizip II." }
    ], erklaerung: "Das Futur I besteht aus einer Form von „werden“ und dem Infinitiv." },
    { frage: "Wie wird das Futur I gebildet?", antworten: [
      { text: "werden + Infinitiv", richtig: true },
      { text: "haben + Partizip II", richtig: false, warum: "So bildest du das Perfekt: ich habe gespielt." },
      { text: "hatte + Partizip II", richtig: false, warum: "So bildest du das Plusquamperfekt: ich hatte gespielt." }
    ], erklaerung: "Zum Beispiel: ich werde spielen, du wirst lachen." },
    { frage: "Wie wird das Plusquamperfekt gebildet?", antworten: [
      { text: "hatte oder war + Partizip II", richtig: true },
      { text: "habe oder bin + Partizip II", richtig: false, warum: "So bildest du das Perfekt: ich habe gelacht, ich bin gelaufen." },
      { text: "werde + Infinitiv", richtig: false, warum: "So bildest du das Futur I: ich werde lachen." }
    ], erklaerung: "Zum Beispiel: ich hatte gelacht, ich war gelaufen." },
    { frage: "Wie heißt das Präteritum? „ich gehe“ – „ich …“", antworten: [
      { text: "ging", richtig: true },
      { text: "gehte", richtig: false, warum: "„gehen“ ist ein starkes Verb. Es ändert seinen Stammvokal und bekommt kein -te." },
      { text: "bin gegangen", richtig: false, warum: "Das ist das Perfekt." }
    ], erklaerung: "gehen – ging – gegangen: Starke Verben ändern ihren Stammvokal." },
    { frage: "Wie heißt das Präteritum? „er denkt“ – „er …“", antworten: [
      { text: "dachte", richtig: true },
      { text: "denkte", richtig: false, warum: "„denken“ ist unregelmäßig. Nur -te anzuhängen reicht hier nicht." },
      { text: "hat gedacht", richtig: false, warum: "Das ist das Perfekt." }
    ], erklaerung: "denken – dachte – gedacht. Diese Formen musst du dir merken." },
    { frage: "Wie heißt das Präteritum? „wir sind“ – „wir …“", antworten: [
      { text: "waren", richtig: true },
      { text: "wären", richtig: false, warum: "„wir wären“ drückt eine Vorstellung aus: Wir wären gern am Meer. Achte auf das ä." },
      { text: "sind gewesen", richtig: false, warum: "Das ist das Perfekt." }
    ], erklaerung: "sein – war – gewesen: ich war, du warst, wir waren." },
    { frage: "Wie heißt das Partizip II von „schreiben“?", antworten: [
      { text: "geschrieben", richtig: true },
      { text: "geschreibt", richtig: false, warum: "„schreiben“ ist ein starkes Verb. Sein Partizip II endet auf -en." },
      { text: "schrieb", richtig: false, warum: "Das ist das Präteritum: ich schrieb." }
    ], erklaerung: "schreiben – schrieb – geschrieben. Das Partizip II brauchst du für Perfekt und Plusquamperfekt." },
    { frage: "Welches Wort fehlt im Perfekt? „Wir … nach Hause gelaufen.“", antworten: [
      { text: "sind", richtig: true },
      { text: "haben", richtig: false, warum: "„laufen“ beschreibt hier eine Bewegung zu einem Ziel. Solche Verben bilden das Perfekt mit „sein“." },
      { text: "werden", richtig: false, warum: "„werden“ brauchst du für das Futur I, dann aber mit dem Infinitiv „laufen“." }
    ], erklaerung: "Viele Verben der Bewegung bilden das Perfekt mit „sein“: Wir sind gelaufen." },
    { frage: "Welches Wort fehlt im Perfekt? „Ich … ein Buch gelesen.“", antworten: [
      { text: "habe", richtig: true },
      { text: "bin", richtig: false, warum: "Mit „sein“ bilden vor allem Verben der Bewegung das Perfekt: Ich bin gelaufen." },
      { text: "hatte", richtig: false, warum: "Mit „hatte“ entsteht das Plusquamperfekt, nicht das Perfekt." }
    ], erklaerung: "Die meisten Verben bilden das Perfekt mit „haben“: Ich habe gelesen." },
    { frage: "In welcher Zeitform steht der Satz „Sie war eingeschlafen.“?", antworten: [
      { text: "Plusquamperfekt", richtig: true },
      { text: "Perfekt", richtig: false, warum: "Im Perfekt hieße es: Sie ist eingeschlafen." },
      { text: "Präteritum", richtig: false, warum: "Im Präteritum hieße es: Sie schlief ein." }
    ], erklaerung: "„war“ und das Partizip II „eingeschlafen“ bilden zusammen das Plusquamperfekt." },
    { frage: "„Morgen fahren wir ans Meer.“ In welcher Zeitform steht das Verb?", antworten: [
      { text: "Präsens", richtig: true },
      { text: "Futur I", richtig: false, warum: "Es geht zwar um die Zukunft, aber das Futur I hieße: Wir werden fahren." },
      { text: "Präteritum", richtig: false, warum: "Im Präteritum hieße es: wir fuhren." }
    ], erklaerung: "Auch das Präsens kann etwas Zukünftiges ausdrücken. Das Wort „morgen“ macht es deutlich." },
    { frage: "Wann verwendest du das Plusquamperfekt?", antworten: [
      { text: "Etwas geschah noch früher", richtig: true },
      { text: "Etwas geschieht gerade", richtig: false, warum: "Dafür verwendest du das Präsens." },
      { text: "Etwas geschieht bald", richtig: false, warum: "Dafür verwendest du das Futur I oder das Präsens." }
    ], erklaerung: "Das Plusquamperfekt zeigt, was vor einem anderen Ereignis in der Vergangenheit geschah." },
    { frage: "„Nachdem er gegessen hatte, ging er schlafen.“ Was geschah zuerst?", antworten: [
      { text: "Er aß.", richtig: true },
      { text: "Er ging schlafen.", richtig: false, warum: "Das steht im Präteritum. Was im Plusquamperfekt steht, geschah noch davor." }
    ], erklaerung: "„gegessen hatte“ ist Plusquamperfekt. Das Essen war also vor dem Schlafengehen." },
    { frage: "In welcher Zeitform schreibst du meistens eine Erzählung?", antworten: [
      { text: "Präteritum", richtig: true },
      { text: "Futur I", richtig: false, warum: "Das Futur I drückt Zukünftiges aus. Erzählt wird meist, was schon geschehen ist." },
      { text: "Plusquamperfekt", richtig: false, warum: "Das brauchst du nur für das, was noch früher geschehen war." }
    ], erklaerung: "Das Präteritum ist die typische Zeitform für schriftliches Erzählen: Es war einmal …" },
    { frage: "In welcher Zeitform schreibst du eine Inhaltsangabe?", antworten: [
      { text: "Präsens", richtig: true },
      { text: "Präteritum", richtig: false, warum: "Im Präteritum steht oft die Geschichte selbst. Ihren Inhalt gibst du im Präsens wieder." },
      { text: "Futur I", richtig: false, warum: "Das Futur I drückt Zukünftiges aus." }
    ], erklaerung: "Eine Inhaltsangabe steht im Präsens: Der Junge findet eine Karte und macht sich auf den Weg." },
    { frage: "Welches Verb ist ein starkes Verb?", antworten: [
      { text: "singen", richtig: true },
      { text: "lachen", richtig: false, warum: "lachen – lachte: Das Präteritum bekommt -te. Es ist ein schwaches Verb." },
      { text: "spielen", richtig: false, warum: "spielen – spielte: Das Präteritum bekommt -te. Es ist ein schwaches Verb." }
    ], erklaerung: "singen – sang – gesungen: Starke Verben ändern im Präteritum ihren Stammvokal." }
  ]
};
