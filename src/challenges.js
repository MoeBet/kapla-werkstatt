// Aufgaben. einheit: cm | Steine | Zeit | Bücher. weniger = kleinerer Wert gewinnt. minuten = Zeitlimit, uhr = Stoppuhr.
const CHALLENGES = [
  { id: 'c-wurf', name: 'Ein Wurf, eine Burg', text: 'Du hast genau eine große Kugel. Wie viele der 145 Steine bringst du zu Fall? Dreh die Burg zuerst in die beste Position.', einheit: 'Steine', spiel: 'wurf', modell: 'burg' },
  { id: 'c-zieh', name: 'Wackelturm in der App', text: 'Zieh so viele Steine wie möglich heraus, ohne dass der Turm einstürzt. Die obersten drei Lagen sind tabu.', einheit: 'Steine', spiel: 'zieh', modell: 'k-wackelturm' },
  { id: 'c-turm50', name: 'Höchster Turm mit 50 Steinen', text: 'Zähl 50 Steine ab. Gemessen wird vom Boden bis zur höchsten Stelle. Der Turm muss zehn Sekunden allein stehen.', einheit: 'cm', minuten: 10 },
  { id: 'c-fuss', name: 'Turm auf einem Stein', text: 'Nur ein einziger Stein darf den Boden berühren. Wie viele Steine stapelst du darauf?', einheit: 'Steine', minuten: 10 },
  { id: 'c-hoch', name: 'Hochkant-Stapel', text: 'Stell Steine hochkant aufeinander, immer nur einen auf den anderen. Es zählt jeder Stein, der steht.', einheit: 'Steine', minuten: 5 },
  { id: 'c-weit', name: 'Weiteste Brücke', text: 'Baue mit höchstens 60 Steinen eine Brücke. Gemessen wird die größte Lücke am Boden zwischen zwei Pfeilern.', einheit: 'cm', minuten: 15 },
  { id: 'c-hang', name: 'Größter Überhang', text: 'Baue an der Tischkante. Wie weit ragt der äußerste Stein über die Kante hinaus? Festhalten gilt nicht.', einheit: 'cm', minuten: 10, hilfe: 't-ueberhang' },
  { id: 'c-buch', name: 'Bücherturm', text: 'Baue aus 20 Steinen ein Podest, das mindestens eine Steinlänge hoch ist. Leg dann gleiche Bücher auf, bis es nachgibt.', einheit: 'Bücher', minuten: 10, hilfe: 't-staender' },
  { id: 'c-domino', name: 'Längste Dominobahn', text: 'Bau eine Reihe und stoß sie einmal an. Es zählen nur Steine, die ohne Nachhelfen fallen.', einheit: 'Steine', minuten: 10, hilfe: 'domino' },
  { id: 'c-blitz', name: 'Blitz-Kreuzturm', text: 'Baue den Kreuzturm mit allen 48 Steinen so schnell wie möglich. Fällt er um, läuft die Uhr weiter.', einheit: 'Zeit', weniger: true, uhr: true, hilfe: 'kreuzturm' },
  { id: 'c-giraffe', name: 'Giraffe mit einer Hand', text: 'Dreizehn Steine, eine Hand, die andere bleibt auf dem Rücken.', einheit: 'Zeit', weniger: true, uhr: true, hilfe: 'giraffe' },
  { id: 'c-blind', name: 'Blind gestapelt', text: 'Augen zu und flach stapeln. Jemand reicht dir die Steine. Wie viele liegen, bevor etwas fällt?', einheit: 'Steine', minuten: 3 },
  { id: 'c-eigen20', name: 'Zwanzig Steine, ein Tier', text: 'Baue ein Tier aus genau 20 Steinen. Die anderen raten. Gestoppt wird, wenn es jemand errät.', einheit: 'Zeit', weniger: true, uhr: true }
];
