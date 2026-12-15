// All quiz questions, sorted by topic (from library/data/Quiz-Questions_02_DE.txt).
// The quiz picks from every topic, see QUESTIONS_PER_TOPIC in script.js.
// correct = number of the right answer, counted from 0 (0 = first, 3 = last)
const TOPICS = [
  { topic: "BERGE + DORF", questions: [
    { text: "Wie dick ist das Eis des Aletschgletschers am Konkordiaplatz?", correct: 3,
      answers: ["rund 150 Meter", "rund 300 Meter", "rund 500 Meter", "rund 900 Meter"] },
    { text: "Wie viele Treppenstufen führen vom Aletschgletscher zur Konkordiahütte hinauf (Stand 2025)?", correct: 1,
      answers: ["126", "526", "926", "1326"] },
    { text: "Für welchen Schweizer Gletscher gab es im September 2019 eine Gedenkfeier?", correct: 0,
      answers: ["Pizolgletscher", "Triftgletscher", "Rhonegletscher", "Allalingletscher"] },
    { text: "Welcher See lief im 19. Jahrhundert immer wieder plötzlich durch Spalten im Aletschgletscher aus?", correct: 2,
      answers: ["Oeschinensee", "Daubensee", "Märjelensee", "Blausee"] },
    { text: "Wie viel ihres Volumens verloren die Schweizer Gletscher in den Jahren 2022 und 2023 zusammen?", correct: 2,
      answers: ["rund 1 %", "rund 4 %", "rund 10 %", "rund 25 %"] }
  ] },
  { topic: "STAUDAMM", questions: [
    { text: "Wie schwer ist die Staumauer Grande Dixence?", correct: 3,
      answers: ["rund 400'000 Tonnen", "rund 1,5 Millionen Tonnen", "rund 6 Millionen Tonnen", "rund 15 Millionen Tonnen"] },
    { text: "Wie gross ist die maximale Fallhöhe des Wassers im Kraftwerk Bieudron?", correct: 2,
      answers: ["285 Meter", "883 Meter", "1883 Meter", "2364 Meter"] },
    { text: "Auf welcher Staudamm-Baustelle starben 1965 bei einem Gletscherabbruch 88 Menschen?", correct: 0,
      answers: ["Mattmark", "Mauvoisin", "Emosson", "Limmern"] },
    { text: "Wie lange kann das Pumpspeicherkraftwerk Nant de Drance mit voller Leistung Strom liefern, bis der obere See leer ist?", correct: 1,
      answers: ["etwa 2 Stunden", "etwa 20 Stunden", "etwa 4 Tage", "etwa 3 Wochen"] },
    { text: "Was passierte 1965, als der Stausee im Verzascatal zum ersten Mal gefüllt wurde?", correct: 3,
      answers: ["die Mauer bekam ein Leck", "ein Dorf unterhalb wurde überflutet", "ein Hang rutschte in den See", "es gab viele kleine Erdbeben"] }
  ] },
  { topic: "KERNKRAFTWERK + DAMPF", questions: [
    { text: "In welchem Schweizer Ort kam es 1969 in einem Versuchsreaktor zu einer teilweisen Kernschmelze?", correct: 1,
      answers: ["Würenlingen", "Lucens", "Kaiseraugst", "Mühleberg"] },
    { text: "Um wie viele Meter ist der Kühlturm von Gösgen höher als der von Leibstadt?", correct: 0,
      answers: ["6 Meter", "16 Meter", "26 Meter", "46 Meter"] },
    { text: "Wie viel der Wärme aus dem Reaktor macht das Kernkraftwerk Leibstadt zu Strom fürs Netz?", correct: 1,
      answers: ["rund 14 %", "rund 34 %", "rund 54 %", "rund 74 %"] },
    { text: "Wie viel Wasser fällt im Kühlturm von Leibstadt pro Sekunde nach unten?", correct: 2,
      answers: ["330 Liter", "3,3 Kubikmeter", "33 Kubikmeter", "330 Kubikmeter"] },
    { text: "In welcher Gemeinde ist das Schweizer Tiefenlager für radioaktive Abfälle geplant?", correct: 3,
      answers: ["Villigen", "Benken", "Wolfenschiessen", "Stadel"] }
  ] },
  { topic: "STROMLEITUNGEN", questions: [
    { text: "Welche drei Länder verbanden 1958 in Laufenburg ihre Stromnetze?", correct: 2,
      answers: ["Schweiz, Österreich, Italien", "Schweiz, Deutschland, Österreich", "Schweiz, Deutschland, Frankreich", "Schweiz, Frankreich, Italien"] },
    { text: "Welche Schweizer Leitung fiel 2003 als erste aus, bevor in fast ganz Italien der Strom weg war?", correct: 3,
      answers: ["Gotthard-Leitung", "Simplon-Leitung", "Bernina-Leitung", "Lukmanier-Leitung"] },
    { text: "Wie viele Strommasten hat das Schweizer Übertragungsnetz ungefähr?", correct: 1,
      answers: ["1'200", "12'000", "60'000", "120'000"] },
    { text: "Mit welchen zwei Spannungen arbeitet das Schweizer Übertragungsnetz?", correct: 0,
      answers: ["220 und 380 Kilovolt", "110 und 220 Kilovolt", "50 und 110 Kilovolt", "380 und 750 Kilovolt"] },
    { text: "Auf welcher Strecke wurde 1891 Drehstrom 176 Kilometer weit übertragen?", correct: 2,
      answers: ["Miesbach – München", "Kriegstetten – Solothurn", "Lauffen – Frankfurt", "Laufenburg – Zürich"] }
  ] },
  { topic: "GRAUES ROHR (STROM INS RECHENZENTRUM)", questions: [
    { text: "Ein Rechenzentrum braucht 12 GWh Strom im Jahr, davon 10 GWh für die Computer. Wie hoch ist sein PUE-Wert?", correct: 2,
      answers: ["0,2", "0,83", "1,2", "2,0"] },
    { text: "Wie viel Strom verbrauchten die Schweizer Rechenzentren im Jahr 2024?", correct: 1,
      answers: ["0,4 TWh", "2,1 TWh", "5,8 TWh", "9,3 TWh"] },
    { text: "Welchen Anteil am Stromverbrauch Irlands hatten Rechenzentren im Jahr 2024?", correct: 3,
      answers: ["4 %", "9 %", "15 %", "22 %"] },
    { text: "Wie viel Strom brauchen alle Rechenzentren der Welt 2030 laut Basisszenario der Internationalen Energieagentur (Bericht von 2025)?", correct: 0,
      answers: ["rund 945 TWh", "rund 415 TWh", "rund 2'100 TWh", "rund 5'600 TWh"] },
    { text: "Wie viele Schweizer Haushalte brauchen laut Swissinfo (2025) etwa so viel Strom wie der Supercomputer Alps?", correct: 2,
      answers: ["100", "1'000", "10'000", "100'000"] }
  ] },
  { topic: "ROTES ROHR (KÜHLWASSER)", questions: [
    { text: "Aus welcher Tiefe des Luganersees kommt das Kühlwasser für den Supercomputer in Lugano?", correct: 1,
      answers: ["5 Meter", "45 Meter", "120 Meter", "288 Meter"] },
    { text: "Wie viel Seewasser können die Pumpen des Rechenzentrums CSCS pro Sekunde höchstens fördern?", correct: 2,
      answers: ["7,6 Liter", "76 Liter", "760 Liter", "7'600 Liter"] },
    { text: "In welcher Tiefe fliesst das gebrauchte Kühlwasser des CSCS in den Luganersee zurück?", correct: 0,
      answers: ["rund 12 Meter", "rund 45 Meter", "rund 80 Meter", "direkt an der Oberfläche"] },
    { text: "Wie viel Wasser verdunstete laut einer Studie von 2023 direkt in den Rechenzentren, um GPT-3 zu trainieren?", correct: 3,
      answers: ["700 Liter", "7'000 Liter", "70'000 Liter", "700'000 Liter"] },
    { text: "Wo steht das Rechenzentrum D4 von Infomaniak, das in Genf mit seiner Abwärme Wohnungen heizt?", correct: 1,
      answers: ["in einem alten Militärbunker", "unter einer Wohnsiedlung", "in einem stillgelegten Bahntunnel", "auf einem Schiff im Genfersee"] }
  ] },
  { topic: "RECHENZENTRUM", questions: [
    { text: "In welchem Ort stand das Schweizer Rechenzentrum CSCS, bevor es 2012 nach Lugano umzog?", correct: 3,
      answers: ["Bellinzona", "Mendrisio", "Locarno", "Manno"] },
    { text: "Wie viele Grace-Hopper-Chips von Nvidia stecken im Supercomputer Alps?", correct: 2,
      answers: ["672", "2'688", "10'752", "43'008"] },
    { text: "Auf welchem Platz der TOP500-Liste stand der Supercomputer Alps im November 2024?", correct: 0,
      answers: ["Platz 7", "Platz 17", "Platz 37", "Platz 70"] },
    { text: "Wer hat den PUE-Wert entwickelt, der die Energieeffizienz von Rechenzentren misst?", correct: 1,
      answers: ["Greenpeace", "The Green Grid", "die ETH Zürich", "die Internationale Energieagentur"] }
  ] },
  { topic: "DU (DER PROMPT)", questions: [
    { text: "In welchen zwei Grössen erschien das Schweizer Sprachmodell Apertus im September 2025?", correct: 1,
      answers: ["1 und 7 Milliarden Parameter", "8 und 70 Milliarden Parameter", "13 und 175 Milliarden Parameter", "70 und 400 Milliarden Parameter"] },
    { text: "Mit Texten aus wie vielen Sprachen wurde Apertus trainiert?", correct: 3,
      answers: ["4", "rund 40", "rund 180", "rund 1'800"] },
    { text: "Apertus wurde mit der Methode «Goldfish» trainiert. Was soll sie verhindern?", correct: 0,
      answers: ["dass es Texte wörtlich auswendig lernt", "dass es mehrere Sprachen mischt", "dass es zu lange Antworten gibt", "dass es zu viel Strom braucht"] },
    { text: "Nach einer Figur aus welchem Theaterstück ist der Chatbot ELIZA aus den 1960er-Jahren benannt?", correct: 2,
      answers: ["Faust", "Hamlet", "Pygmalion", "Der Besuch der alten Dame"] },
    { text: "2017 stellte ein Artikel von Google die Transformer vor, die Grundlage heutiger Sprachmodelle. Auf einen Song welcher Band spielt sein Titel an?", correct: 1,
      answers: ["ABBA", "The Beatles", "Queen", "The Rolling Stones"] },
    { text: "Wie viel Strom brauchte das Training von GPT-3 laut einer Studie von 2021?", correct: 2,
      answers: ["rund 13 MWh", "rund 130 MWh", "rund 1'300 MWh", "rund 13'000 MWh"] }
  ] }
];
