// Deutsch, Klasse 6: Satzglieder erkennen und bestimmen.
// Aufbau: Proben und Fragen, Subjekt und Prädikat, Objekte, adverbiale Bestimmungen.
// Die Fragen werden gemischt, jede muss deshalb für sich verständlich sein.
window.KRONK_SAMMLUNGEN["deutsch-6-satzglieder"] = {
  mischen: true,
  fragen: [
    { frage: "Was ist das Subjekt im Satz: „Der Vogel singt.“?", antworten: [
      { text: "Der Vogel", richtig: true },
      { text: "singt", richtig: false, warum: "„singt“ sagt, was getan wird. Das ist das Prädikat." }
    ], erklaerung: "Wer oder was singt? Der Vogel. Diese Wortgruppe ist das Subjekt." },
    { frage: "Was ist das Prädikat im Satz: „Kronk springt hoch.“?", antworten: [
      { text: "springt", richtig: true },
      { text: "Kronk", richtig: false, warum: "Kronk ist das Subjekt: Wer oder was springt?" },
      { text: "hoch", richtig: false, warum: "„hoch“ sagt, wie Kronk springt. Das Prädikat enthält immer ein Verb." }
    ], erklaerung: "Das Verb „springt“ bildet hier das Prädikat." },
    { frage: "Mit welcher Probe findest du heraus, welche Wörter zusammen ein Satzglied bilden?", antworten: [
      { text: "Umstellprobe", richtig: true },
      { text: "Reimprobe", richtig: false, warum: "Reime helfen bei der Rechtschreibung und in Gedichten, aber nicht bei Satzgliedern." },
      { text: "Zählprobe", richtig: false, warum: "Satzglieder können verschieden lang sein. Zählen hilft hier nicht." }
    ], erklaerung: "Wörter, die beim Umstellen des Satzes immer zusammenbleiben, bilden ein Satzglied." },
    { frage: "„Meine kleine Schwester liest gern.“ Welche Wörter bilden zusammen ein Satzglied?", antworten: [
      { text: "Meine kleine Schwester", richtig: true },
      { text: "Schwester liest", richtig: false, warum: "Stelle um: „Gern liest meine kleine Schwester.“ „Schwester“ und „liest“ bleiben nicht zusammen." },
      { text: "liest gern", richtig: false, warum: "Stelle um: „Gern liest meine kleine Schwester.“ „gern“ lässt sich allein verschieben." }
    ], erklaerung: "„Gern liest meine kleine Schwester.“ Die drei Wörter bleiben beim Umstellen zusammen." },
    { frage: "Wie fragst du nach dem Subjekt?", antworten: [
      { text: "Wer oder was?", richtig: true },
      { text: "Wem?", richtig: false, warum: "Mit „Wem?“ fragst du nach dem Dativobjekt." },
      { text: "Wen oder was?", richtig: false, warum: "Mit „Wen oder was?“ fragst du nach dem Akkusativobjekt." }
    ], erklaerung: "Das Subjekt steht im Nominativ. Du fragst: Wer oder was?" },
    { frage: "Wie fragst du nach dem Dativobjekt?", antworten: [
      { text: "Wem?", richtig: true },
      { text: "Wen oder was?", richtig: false, warum: "So fragst du nach dem Akkusativobjekt." },
      { text: "Wer oder was?", richtig: false, warum: "So fragst du nach dem Subjekt." }
    ], erklaerung: "Nach dem Dativobjekt fragst du mit „Wem?“: Ich helfe dem Kind. Wem helfe ich?" },
    { frage: "Wie fragst du nach dem Akkusativobjekt?", antworten: [
      { text: "Wen oder was?", richtig: true },
      { text: "Wem?", richtig: false, warum: "So fragst du nach dem Dativobjekt." },
      { text: "Wann?", richtig: false, warum: "So fragst du nach einer adverbialen Bestimmung der Zeit." }
    ], erklaerung: "Nach dem Akkusativobjekt fragst du mit „Wen oder was?“: Ich sehe den Mond. Wen oder was sehe ich?" },
    { frage: "„Den Kuchen hat Paul gebacken.“ Was ist das Subjekt?", antworten: [
      { text: "Paul", richtig: true },
      { text: "Den Kuchen", richtig: false, warum: "Das Subjekt steht nicht immer am Satzanfang. Wen oder was hat Paul gebacken? Den Kuchen – das ist das Akkusativobjekt." },
      { text: "hat gebacken", richtig: false, warum: "„hat … gebacken“ ist das Prädikat." }
    ], erklaerung: "Wer oder was hat den Kuchen gebacken? Paul. Das Subjekt kann auch weiter hinten stehen." },
    { frage: "„Das Buch gehört meiner Tante.“ Was ist das Subjekt?", antworten: [
      { text: "Das Buch", richtig: true },
      { text: "meiner Tante", richtig: false, warum: "Wem gehört das Buch? Meiner Tante. Das ist das Dativobjekt." },
      { text: "gehört", richtig: false, warum: "„gehört“ ist das Prädikat." }
    ], erklaerung: "Wer oder was gehört meiner Tante? Das Buch. Auch eine Sache kann das Subjekt sein." },
    { frage: "„Lena hat das Fenster geöffnet.“ Wie lautet das ganze Prädikat?", antworten: [
      { text: "hat geöffnet", richtig: true },
      { text: "hat", richtig: false, warum: "Das ist nur der erste Teil. Was hat Lena getan? Es fehlt noch „geöffnet“." },
      { text: "das Fenster", richtig: false, warum: "Wen oder was hat Lena geöffnet? Das Fenster – das ist das Akkusativobjekt." }
    ], erklaerung: "Das Prädikat hat hier zwei Teile. Sie umklammern das Objekt: hat das Fenster geöffnet." },
    { frage: "„Der Zug kommt um acht Uhr an.“ Wie lautet das ganze Prädikat?", antworten: [
      { text: "kommt an", richtig: true },
      { text: "kommt", richtig: false, warum: "Das Verb heißt „ankommen“. Der zweite Teil „an“ steht am Satzende." },
      { text: "um acht Uhr", richtig: false, warum: "Das sagt, wann der Zug ankommt. Es ist eine adverbiale Bestimmung der Zeit." }
    ], erklaerung: "Das Verb „ankommen“ ist trennbar. Beide Teile gehören zum Prädikat: kommt … an." },
    { frage: "„Mia hilft ihrem Bruder.“ Was ist „ihrem Bruder“?", antworten: [
      { text: "Dativobjekt", richtig: true },
      { text: "Akkusativobjekt", richtig: false, warum: "Frage nach: Wem hilft Mia? Mit „Wen oder was?“ klingt es falsch." },
      { text: "Subjekt", richtig: false, warum: "Wer oder was hilft? Mia. Sie ist das Subjekt." }
    ], erklaerung: "Wem hilft Mia? Ihrem Bruder. Das ist das Dativobjekt." },
    { frage: "„Der Hund frisst den Knochen.“ Was ist „den Knochen“?", antworten: [
      { text: "Akkusativobjekt", richtig: true },
      { text: "Dativobjekt", richtig: false, warum: "Nach dem Dativobjekt fragst du mit „Wem?“. Das passt hier nicht." },
      { text: "Subjekt", richtig: false, warum: "Wer oder was frisst? Der Hund. Er ist das Subjekt." }
    ], erklaerung: "Wen oder was frisst der Hund? Den Knochen. Das ist das Akkusativobjekt." },
    { frage: "„Oma schenkt dem Kind ein Buch.“ Was ist das Dativobjekt?", antworten: [
      { text: "dem Kind", richtig: true },
      { text: "ein Buch", richtig: false, warum: "Wen oder was schenkt Oma? Ein Buch. Das ist das Akkusativobjekt." },
      { text: "Oma", richtig: false, warum: "Wer oder was schenkt? Oma. Sie ist das Subjekt." }
    ], erklaerung: "Wem schenkt Oma ein Buch? Dem Kind. In diesem Satz gibt es zwei Objekte." },
    { frage: "„Am Montag schreiben wir einen Test.“ Welche adverbiale Bestimmung ist „Am Montag“?", antworten: [
      { text: "Zeit", richtig: true },
      { text: "Ort", richtig: false, warum: "Nach dem Ort fragst du mit „Wo?“, „Wohin?“ oder „Woher?“." },
      { text: "Grund", richtig: false, warum: "Nach dem Grund fragst du mit „Warum?“." }
    ], erklaerung: "Wann schreiben wir einen Test? Am Montag. Das ist eine adverbiale Bestimmung der Zeit." },
    { frage: "„Die Kinder spielen im Garten.“ Welche adverbiale Bestimmung ist „im Garten“?", antworten: [
      { text: "Ort", richtig: true },
      { text: "Zeit", richtig: false, warum: "Nach der Zeit fragst du mit „Wann?“ oder „Wie lange?“." },
      { text: "Art und Weise", richtig: false, warum: "Nach der Art und Weise fragst du mit „Wie?“." }
    ], erklaerung: "Wo spielen die Kinder? Im Garten. Das ist eine adverbiale Bestimmung des Ortes." },
    { frage: "„Wegen des Regens fällt das Spiel aus.“ Welche adverbiale Bestimmung ist „Wegen des Regens“?", antworten: [
      { text: "Grund", richtig: true },
      { text: "Zeit", richtig: false, warum: "Der Satz sagt nicht, wann das Spiel ausfällt, sondern warum." },
      { text: "Ort", richtig: false, warum: "Der Satz sagt nicht, wo etwas geschieht, sondern warum." }
    ], erklaerung: "Warum fällt das Spiel aus? Wegen des Regens. Das ist eine adverbiale Bestimmung des Grundes." },
    { frage: "„Er öffnet vorsichtig die Tür.“ Welche adverbiale Bestimmung ist „vorsichtig“?", antworten: [
      { text: "Art und Weise", richtig: true },
      { text: "Grund", richtig: false, warum: "Der Satz sagt nicht, warum er die Tür öffnet, sondern wie." },
      { text: "Zeit", richtig: false, warum: "Der Satz sagt nicht, wann er die Tür öffnet, sondern wie." }
    ], erklaerung: "Wie öffnet er die Tür? Vorsichtig. Das ist eine adverbiale Bestimmung der Art und Weise." },
    { frage: "Wie kannst du nach einer adverbialen Bestimmung der Zeit fragen? Eine richtige Antwort genügt.", antworten: [
      { text: "Wann?", richtig: true },
      { text: "Wie lange?", richtig: true },
      { text: "Warum?", richtig: false, warum: "Mit „Warum?“ fragst du nach dem Grund." }
    ], erklaerung: "„Wann?“ und „Wie lange?“ fragen beide nach der Zeit: am Abend, zwei Stunden." },
    { frage: "„Tim besucht morgen seinen Opa.“ Welche Umstellung ist richtig?", antworten: [
      { text: "Morgen besucht Tim seinen Opa.", richtig: true },
      { text: "Seinen besucht Tim morgen Opa.", richtig: false, warum: "„seinen Opa“ ist ein Satzglied. Die beiden Wörter dürfen nicht getrennt werden." }
    ], erklaerung: "Beim Umstellen bleiben Satzglieder zusammen. „besucht“ steht im Aussagesatz weiter an zweiter Stelle." }
  ]
};
