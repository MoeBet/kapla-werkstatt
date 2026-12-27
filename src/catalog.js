// Katalog: eigene Konstruktionen in Kurzschrift. Motive sind allgemein bekannt, die Baupläne selbst entworfen.
// "frame 2 1 @7,0 r90; roof 2" = Bauteil, Werte, Ort (x,z), Drehung. Alles fällt auf das, was darunter liegt.
(function (root) {
const K = root.K, OUT = [], ids = new Set();
const ARG = { crib: ['layers', 'n', 'twist', 'spread'], ring: ['n', 'layers', 'bulge', 'grow'], rays: ['n', 'r'], wall: ['length', 'layers', 'o'], frame: ['bays', 'storeys'], deck: ['n'], roof: ['length'], arcade: ['n', 'storeys', 'layers'], plate: ['m', 'rows', 'o'], gate: ['storeys', 'w'], taper: ['layers', 'from', 'to'], pile: ['n', 'o'], brick: ['o'] };
function run(b, code) {
  for (const part of code.split(';')) { const w = part.trim().split(/\s+/); if (!w[0]) continue; const op = w.shift(), p = {}; let i = 0;
    for (const t of w) { if (t[0] === '@') [p.x, p.z] = t.slice(1).split(',').map(Number); else if (/^r-?\d/.test(t)) p.rot = +t.slice(1); else p[ARG[op][i++]] = isNaN(t) ? t : +t; }
    if (op === 'brick') b.step({ f: 'Flach auflegen', e: 'Auf die Kante stellen', u: 'Hochkant stellen' }[p.o || 'f']);
    b[op](p); } }
// Flachbilder: Strecken auf einem Punktraster, Abstand 18 u
function lay(b, code, ox = 0, per = 4) {
  let n = 0; for (const line of code.trim().split(/\s+/)) { const P = line.split('-').map(q => q.split(',').map(Number)); for (let i = 1; i < P.length; i++) {
    const [x1, z1] = P[i - 1].map(v => v * 18), [x2, z2] = P[i].map(v => v * 18), L = Math.hypot(x2 - x1, z2 - z1), k = Math.max(1, Math.floor(L / 16.5));
    for (let j = 0; j < k; j++) { if (n++ % per === 0) b.step('Flach auf den Boden legen'); const t = (j + .5) / k; const a = Math.atan2(z2 - z1, x2 - x1), at = d => ({ x: ox + x1 + (x2 - x1) * t + d * Math.cos(a), z: z1 + (z2 - z1) * t + d * Math.sin(a), o: 'f', r: a / K.RAD });
      // Stein entlang der Linie verschieben, bis er flach auf dem Boden liegt
      const q = [0, .5, -.5, 1, -1, 1.5, -1.5, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].map(at).find(c => K.drop(b.list, c) === 0) || at(0); b.put(q.x, q.z, 'f', q.r); } } }
}
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-');
const TIP = { Turm: 'Prüfe alle paar Lagen von oben, ob die Mitte noch stimmt.', Brücke: 'Leg Balken Stirn an Stirn genau über die Mitte der Stütze.', Haus: 'Erst alle Stützen und Balken ausrichten, dann den Boden schließen.', Burg: 'Bau die Türme zuerst, dann die Mauern dazwischen.', Skulptur: 'Verändere von Lage zu Lage nur wenig, die Form entsteht über die Höhe.', Tier: 'Setz links und rechts gleichzeitig, damit das Tier nicht kippt.', Weltwunder: 'Schau dir ein Foto des Originals an und ergänze eigene Details.', Bild: 'Leg das Bild auf dunkles Papier, dann leuchten die Steine.', Buchstabe: 'Unter „Ideen“ kannst du ganze Namen legen.', Ding: 'Probier danach eine größere Version mit doppelten Maßen.', Aktion: 'Lass alle zehn Steine eine Lücke und schließe sie zuletzt.' };
function put(art, name, text, f, tip) { let id = 'k-' + slug(name); if (ids.has(id)) throw Error('doppelt: ' + name); ids.add(id); OUT.push({ id, art, name, text, tip: tip || TIP[art], f }); }
const code = (art, rows) => rows.trim().split('\n').forEach(r => { const [n, t, c] = r.split('|').map(s => s.trim()); put(art, n, t, b => run(b, c)); });
const flat = (art, rows, pre = '', txt = 'Flach gelegt, ohne Stapeln.') => rows.trim().split('\n').forEach(r => { const [n, c] = r.split('|').map(s => s.trim()); put(art, pre + n, txt, b => lay(b, c)); });

// ---- Weltwunder ----
code('Weltwunder', `
Eiffelturm|Vier Füße, zwei Plattformen und eine Spitze: Paris auf dem Tisch.|crib 10 @-10,-10;crib 10 @10,-10;crib 10 @-10,10;crib 10 @10,10;plate 2 4;plate 2 5 r90;crib 14 2 0 5;frame 1 1;taper 10 6 2;pile 4;brick u
Stonehenge|Der Steinkreis aus Südengland mit zwei Toren in der Mitte.|arcade 14 1 1;gate 1 @0,-8;gate 1 @0,8
Triumphbogen|Zwei schwere Pfeiler, ein Durchgang, darüber eine mächtige Attika.|crib 17 3 @-16,0;crib 17 3 @16,0;frame 1 1;deck 5 @-16,0 r90;deck 5 @0,0 r90;deck 5 @16,0 r90;wall 3 5 @0,-5;wall 3 5 @0,5
Brandenburger Tor|Säulenreihen mit breitem Gebälk, obendrauf die Quadriga.|frame 5 1;deck 3 @-15,0;deck 3 @0,0;deck 3 @15,0;crib 3 2 0 4 @0,0;brick u @0,0
Parthenon|Der griechische Tempel mit Säulengang und Giebeldach.|plate 4 9 @0,0;plate 4 9 r90;frame 4 1;roof 4
Kolosseum|Drei Säulenringe übereinander, von oben offen.|arcade 14 3
Cheops-Pyramide|Drei Stufen aus Gitterlagen auf der Kante, obendrauf die Spitze.|plate 4 9 e;plate 4 9 e r90;plate 3 7 e;plate 3 7 e r90;plate 3 7 e;plate 2 5 e r90;plate 2 5 e;plate 2 5 e r90;taper 6 5 2
Maya-Pyramide|Stufenpyramide mit Tempel auf der Spitze.|plate 3 7 e;plate 3 7 e r90;plate 3 7 e;plate 2 5 e r90;plate 2 5 e;plate 2 5 e r90;deck 5;frame 1 1;roof 1
Zikkurat|Der Stufentempel aus Mesopotamien.|plate 4 9 e;plate 4 9 e r90;plate 3 7 e;plate 3 7 e r90;plate 2 5 e;plate 2 5 e r90;crib 6 3
Big Ben|Schlanker Uhrturm mit offener Glockenstube.|crib 40 3;frame 1 1;taper 6 5 2
Empire State Building|Drei Absätze und eine Antenne.|plate 2;plate 2 5 r90;plate 2;plate 2 5 r90;plate 2;plate 2 5 r90;crib 30 3;taper 12 5 2;pile 5;brick u
Burj Khalifa|Drei Flügel, die gemeinsam in die Höhe wachsen.|crib 12 3 @0,0;crib 8 2 @18,0;crib 8 2 @-18,0;crib 6 2 @0,18;crib 24 3;taper 14 6 2;pile 6;brick u
Schiefer Turm von Pisa|Runde Etagen mit Säulengalerien. Bei dir steht er gerade.|ring 8 4;arcade 8 4
Leuchtturm von Alexandria|Viereckig, dann schmaler, oben das Leuchtfeuer.|plate 2;plate 2 5 r90;plate 2;plate 2 5 r90;crib 24 3;frame 1 1;taper 8 5 2;brick u
Chinesische Mauer|Wachtürme, dazwischen lange Mauern.|crib 14 @-36,0;crib 14;crib 14 @36,0;wall 1 8 @-18,-3;wall 1 8 @18,-3;wall 1 8 @-18,3;wall 1 8 @18,3
Torii|Das rote Tor vor japanischen Schreinen.|gate 1;brick f;brick f
Japanische Pagode|Fünf Dächer, jedes ragt über das Stockwerk hinaus.|frame 1 1;deck 5;deck 5 r45;crib 2 3;frame 1 1;deck 5;deck 5 r45;crib 2 3;frame 1 1;deck 5;deck 5 r45;taper 6 5 2;brick u
Tower Bridge|Zwei Türme, eine Fahrbahn und oben der Laufsteg.|frame 5 1;frame 1 1 @-15,0;frame 1 1 @15,0;crib 6 @-15,0;crib 6 @15,0
Pont du Gard|Der römische Aquädukt in drei Ebenen.|frame 6 1;frame 5 1;frame 3 1
Golden Gate Bridge|Zwei hohe Pylone über einer langen Fahrbahn.|frame 7 1;gate 2 @-30,0 r90;gate 2 @30,0 r90
Taj Mahal|Kuppelbau mit vier Minaretten.|plate 3;plate 3 7 r90;crib 10 3;crib 6 3 45;taper 6 5 2;crib 22 @-34,-34;crib 22 @34,-34;crib 22 @-34,34;crib 22 @34,34
Kölner Dom|Zwei Türme und ein langes Kirchenschiff.|crib 30 @-22.5,-8;crib 30 @-22.5,8;taper 8 5 2 @-22.5,-8;taper 8 5 2 @-22.5,8;frame 2 1 @0.2,0;roof 2 @0.2,0
Notre-Dame|Zwei stumpfe Türme, dahinter das Schiff.|crib 26 3 @-22.5,-8;crib 26 3 @-22.5,8;frame 3 1 @7.7,0;roof 3 @7.7,0
Holstentor|Zwei runde Backsteintürme mit Mittelbau.|ring 8 16 @-31,0;ring 8 16 @31,0;crib 16 3 @0,0;roof 1 @0,0
Space Needle|Schlanker Schaft, breite Plattform, Spitze.|crib 36;deck 5;deck 5 r45;crib 2 3;taper 5 5 2;brick u
Berliner Fernsehturm|Langer Schaft, Kugel, Antenne.|plate 2;plate 2 5 r90;taper 36 6 3;crib 6 3 15 5;taper 4 5 2;pile 3;brick u
Akropolis-Tor|Ein Säulentor mit flachem Dach.|frame 3 1;deck 5 @-15,0;deck 5 @0,0;deck 5 @15,0
Hängende Gärten|Terrassen mit Säulen, Platz für Blätter und Moos.|frame 5 1;frame 3 1;frame 1 1;crib 4 3
Turm zu Babel|Drei Ringe und ein Kern, nach innen immer höher.|ring 16 4;ring 12 8;ring 8 14;crib 24
Louvre-Pyramide|Eine helle Pyramide aus gekreuzten Lagen.|plate 3 7 e;plate 3 7 e r90;plate 2 5 e;plate 2 5 e r90;plate 2 5 e;deck 5 r90;taper 12 6 1.7
Marina-Bay-Türme|Drei Hochhäuser tragen ein langes Dach.|frame 1 3 @-15,0;frame 1 3 @0,0;frame 1 3 @15,0;deck 5 @-7.5,0;deck 5 @7.5,0
Petronas Towers|Zwillingstürme, die gemeinsam wachsen.|crib 30 3 @-12,0;crib 30 3 @12,0;taper 10 5 2 @-12,0;taper 10 5 2 @12,0;brick u @-12,0;brick u @12,0
Alhambra|Ein Hof mit Säulengang und Ecktürmen.|frame 3 1 @0,-22;frame 3 1 @0,22;crib 24 @-32,0;crib 24 @32,0
Moai|Eine Reihe steinerner Wächter von der Osterinsel.|pile 3 e @-18,0;pile 3 e @0,0;pile 3 e @18,0;brick u @-18,0;brick u @0,0;brick u @18,0
Olympiaturm|Schaft mit zwei Plattformen übereinander.|crib 28;deck 5;deck 5 r45;crib 4;deck 5;deck 5 r45;taper 6 5 2;brick u
`);
// ---- Tiere (stehend) ----
function beast({ leg = 'u', rows = 3, fat = 1, neck = 0, head = 1, ears = 0, trunk = 0, hump = 0, tail = 0, spikes = 0, long = 0 }) { return b => {
  const half = long ? 13 : 5.5, X = long ? [-13, 0, 13] : [-5.5, 5.5];
  if (leg === 'u') { b.step(`${X.length * 2} Beine hochkant`); for (const x of X) for (const z of [-4.5, 4.5]) b.put(x, z, 'u'); }
  else { b.step('Beine: Steine quer auf der Kante'); for (let k = 0; k < leg; k++) for (const x of X) b.put(x, 0, 'e', 90); }
  b.step('Querträger auflegen'); for (const x of X) b.put(x, 0, 'f', 90);
  for (let l = 0; l < fat; l++) { b.step(`Körper, Lage ${l + 1}: ${rows * (long ? 2 : 1)} Steine längs`); for (let r = 0; r < rows; r++) for (const x of long ? [-7.5, 7.5] : [0]) b.put(x, (r - (rows - 1) / 2) * 3); }
  const nx = half;
  if (hump) for (let h = 0; h < hump; h++) { const hx = hump > 1 ? (h ? 1.6 : -5.5) : -3; b.step('Höcker'); b.put(hx, 0, 'f', 90); b.put(hx, 0, 'f', 90); }
  if (spikes) { b.step('Rückenplatten auf die Kante stellen'); for (let s = 0; s < spikes; s++) b.put(-half + s * 3.4, 0, 'e', 90); }
  if (neck === 'u') { b.step('Hals: zwei Steine hochkant'); for (const z of [-1.4, 1.4]) b.put(nx, z, 'u'); b.step('Hals verbinden'); b.put(nx, 0); }
  else if (neck) { b.step(`Hals: ${neck} Steine quer`); for (let k = 0; k < neck; k++) b.put(nx, 0, 'f', 90); }
  b.step('Kopf'); for (let h = 0; h < head; h++) b.put(nx + (neck === 'u' ? .6 : 1), 0, 'f', 0);
  if (ears) { b.step('Ohren oder Hörner'); for (let e = 0; e < ears; e++) b.put(nx, 0, 'f', 90); }
  if (trunk) { b.step('Rüssel vor den Kopf stellen'); b.put(nx + 9.1, 0, 'u', 90); }
  if (tail) { b.step('Schwanz an den Boden legen'); for (let t = 0; t < tail; t++) b.put(-half - 11 - t * 15.2, 0); }
}; }
Object.entries({
  Pferd: [{ neck: 4, ears: 1 }, 'Hohe Beine, kräftiger Hals.'], Hund: [{ leg: 3, neck: 2, ears: 1 }, 'Steht aufmerksam und wartet.'], Dackel: [{ leg: 1, long: 1, neck: 2, ears: 1 }, 'Lang und tief, genau wie er sein soll.'],
  Elefant: [{ rows: 5, fat: 4, neck: 2, head: 3, ears: 2, trunk: 1 }, 'Dicker Körper, große Ohren und ein Rüssel.'], Kamel: [{ hump: 2, neck: 6, fat: 2 }, 'Zwei Höcker, langer Hals.'], Dromedar: [{ hump: 1, neck: 6, fat: 2 }, 'Ein Höcker genügt.'],
  Kuh: [{ leg: 4, rows: 5, fat: 3, neck: 1, head: 2, ears: 1 }, 'Breiter Rücken, kurze Hörner.'], Schwein: [{ leg: 1, rows: 5, fat: 4, head: 2, ears: 1 }, 'Rund und kurzbeinig.'], Schaf: [{ leg: 2, rows: 4, fat: 5, head: 1, ears: 1 }, 'Viel Wolle, wenig Bein.'],
  Stegosaurus: [{ leg: 2, long: 1, rows: 3, fat: 3, spikes: 5, tail: 1 }, 'Mit Rückenplatten auf der Kante.'], Langhalssaurier: [{ long: 1, rows: 4, fat: 3, neck: 'u', tail: 2 }, 'Hals hoch, Schwanz lang.'], Nashorn: [{ leg: 3, rows: 5, fat: 4, neck: 1, head: 2 }, 'Schwer, breit und standfest.'],
  Nilpferd: [{ leg: 1, long: 1, rows: 5, fat: 4, head: 3 }, 'Kommt kaum vom Boden weg.'], Krokodil: [{ leg: 1, long: 1, rows: 3, fat: 1, head: 1, tail: 2 }, 'Flach, lang und lauernd.'], Lama: [{ leg: 4, neck: 9, ears: 1, fat: 2 }, 'Langer Hals, stolzer Blick.'],
  Esel: [{ leg: 4, neck: 3, ears: 3 }, 'Die Ohren machen den Esel.'], Reh: [{ neck: 5, ears: 2, rows: 1 }, 'Schmal auf hohen Beinen.'], Elch: [{ neck: 3, head: 2, ears: 4, fat: 2 }, 'Mit breitem Geweih.'], Katze: [{ leg: 2, neck: 2, ears: 1, tail: 1 }, 'Der Schwanz liegt lang am Boden.'],
  Fuchs: [{ leg: 2, neck: 1, ears: 2, tail: 1, rows: 1 }, 'Klein, flink, mit großen Ohren.'], Schildkröte: [{ leg: 1, rows: 5, fat: 3, hump: 1 }, 'Der Panzer sitzt obenauf.'], Bison: [{ leg: 4, rows: 5, fat: 3, hump: 1, head: 2, ears: 1 }, 'Wuchtiger Rücken, tiefer Kopf.'],
  Eidechse: [{ leg: 1, long: 1, rows: 1, tail: 1 }, 'Wenige Steine, lange Silhouette.'], Ameisenbär: [{ leg: 2, long: 1, rows: 3, fat: 2, trunk: 1 }, 'Mit langer Schnauze.'], Mammut: [{ rows: 5, fat: 6, neck: 3, head: 3, ears: 2, trunk: 1 }, 'Der große Bruder des Elefanten.']
}).forEach(([n, [o, t]]) => put('Tier', n, t, beast(o)));

// ---- Türme ----
const T = (n, t, c) => put('Turm', n, t, b => run(b, c));
[[8, 6], [8, 10], [8, 24], [9, 12], [10, 8], [10, 16], [11, 14], [12, 8], [12, 18], [14, 10], [16, 8], [18, 6]].forEach(([n, l]) => T(`Rundbau ${n}er, ${l} Ringe`, `${n} Steine pro Ring, ${l} Ringe hoch.`, `ring ${n} ${l}`));
[[2, 30], [3, 40], [5, 40], [6, 24], [8, 36]].forEach(([t, l]) => T(`Drehturm ${t} Grad`, `Jede der ${l} Lagen ist ${t}° weitergedreht.`, `crib ${l} 2 ${t} 5.2`));
[[3, 3, 30], [4, 4, 24], [5, 5, 20]].forEach(([n, t, l]) => T(`Dichter Drehturm ${n}er`, `${n} Steine je Lage, fast geschlossene Wände.`, `crib ${l} ${n} ${t} ${n > 4 ? 6 : 5.2}`));
[2, 3, 4, 6].forEach(s => T(`Ständerturm mit ${s} Etagen`, `${s} offene Stockwerke übereinander.`, `frame 1 ${s}`));
[[1, 10], [1, 20], [2, 12], [3, 16]].forEach(([f, l]) => T(`Hochsitz ${f} mal ${l}`, `${f === 1 ? 'Eine offene Etage' : f + ' offene Etagen'}, darauf ${l} Kreuzlagen.`, `frame 1 ${f};crib ${l}`));
[[12, 6], [24, 6], [36, 6], [30, 4]].forEach(([l, f]) => T(`Spitzturm ${l} Lagen${f === 4 ? ', schlank' : ''}`, 'Die Steine rücken nach oben immer enger zusammen.', `taper ${l} ${f} 1.7;brick u`));
[[2, 6], [3, 8], [4, 6], [5, 4]].forEach(([k, l]) => T(`Kranzturm mit ${k} Kränzen`, `Nach je ${l} Lagen springt ein gedrehter Kranz vor.`, Array(k).fill(`crib ${l};deck 5;deck 5 r45`).join(';') + ';crib 4'));
[[8, 1], [8, 2], [10, 2], [12, 1]].forEach(([n, k]) => T(`Balkonturm ${n}er mit ${k === 1 ? 'einem Balkon' : k + ' Balkonen'}`, 'Strahlenförmige Steine bilden die Balkone.', `ring ${n} 4;` + Array(k).fill(`rays ${2 * n} ${(7.55 / Math.tan(Math.PI / n) + 1.8).toFixed(2)};ring ${n} 4`).join(';')));
code('Turm', `
Leuchtturm|Runder Sockel, daneben ragt der Schaft mit Laterne auf.|ring 8 4;crib 28;deck 5;deck 5 r45;crib 2 3;frame 1 1;taper 6 5 2
Wasserturm|Schlanke Stützen tragen einen dicken Behälter.|frame 1 2;crib 12 5
Glockenturm|Unten massiv, oben eine offene Glockenstube.|crib 24 4;frame 1 1;roof 1
Wachturm|Hochgestellt, mit breiter Brüstung.|frame 1 2;deck 5;deck 5 r45;crib 4
Funkturm|Drei Teile, jeder schmaler als der vorige.|crib 16;taper 16 5 3;taper 12 3 1.7;pile 4;brick u
Zwillingstürme|Eine gemeinsame Halle, darauf zwei gleiche Türme.|frame 3 1;crib 24 @-15,0;crib 24 @15,0;taper 6 5 2 @-15,0;taper 6 5 2 @15,0
Drei-Brüder-Turm|Drei Türme unterschiedlicher Höhe.|crib 12 @-17,0;crib 24 @0,0;crib 36 @17,0
Hochhaus|Ein Raster aus vier mal zwei Feldern.|frame 2 4
Scheibenhochhaus|Breit, schlank und durchlässig.|frame 5 4
Rakete|Startbereit auf breitem Fuß.|crib 4 3;frame 1 2;taper 10 6 1.7;brick u
Turm im Turm|Ein Kern, umgeben von einem Ring.|ring 10 10;crib 24
Schachturm|Runder Turm mit Zinnenkranz.|ring 8 10;rays 16 20;ring 8 1
Kontrollturm|Schmaler Schaft, breite Kanzel.|crib 24;deck 5;deck 5 r45;crib 2 3;frame 1 1
Weihnachtspyramide|Etagen, die nach oben schmaler werden.|frame 3 1;frame 2 1;frame 1 1;taper 6 5 2`);

[[8, 2], [8, 3], [10, 2], [12, 2], [16, 1]].forEach(([n, k]) => T(`Säulenrundturm ${n}er, ${k === 1 ? 'eine Etage' : k + ' Etagen'}`, 'Stützen im Kreis, darauf zwei versetzte Ringe.', `arcade ${n} ${k}`));
// ---- Brücken ----
const B = (n, t, c) => put('Brücke', n, t, b => run(b, c));
[2, 3, 4, 6, 7, 8].forEach(y => B(`Balkenbrücke mit ${y} Feldern`, `Fahrbahn rund ${Math.round(y * 11.7)} cm lang.`, `frame ${y} 1`));
[[2, 2], [3, 2], [4, 2], [6, 2], [3, 3], [4, 3], [5, 3]].forEach(([y, s]) => B(`Viadukt ${y} mal ${s}`, `${y} Felder, ${s} Ebenen.`, `frame ${y} ${s}`));
[[3, 8], [4, 12], [5, 16]].forEach(([y, h]) => B(`Turmbrücke mit ${y} Feldern`, `An beiden Enden steht ein Turm mit ${h} Lagen.`, `frame ${y} 1;crib ${h} @${-(y - 1) * 7.5},0;crib ${h} @${(y - 1) * 7.5},0`));
[[5, 3, 1], [6, 4, 2], [7, 5, 3]].forEach(([a, c, e]) => B(`Stufenviadukt ${a}-${c}-${e}`, 'Jede Ebene ist kürzer als die darunter.', `frame ${a} 1;frame ${c} 1;frame ${e} 1`));
code('Brücke', `
Steg|Die kleinste Brücke: zwei Stapel, fünf Steine Fahrbahn.|crib 6 @-11,0;crib 6 @11,0;deck 5
Hoher Steg|Zwei hohe Pfeiler, eine kurze Fahrbahn.|crib 20 @-11,0;crib 20 @11,0;deck 5
Pfeilerbrücke|Vier dicke Pfeiler tragen eine lange Bahn.|crib 10 3 @-33,0;crib 10 3 @-11,0;crib 10 3 @11,0;crib 10 3 @33,0;deck 5 @-22,0;deck 5 @0,0;deck 5 @22,0
Rialtobrücke|Brücke mit überdachten Läden in der Mitte.|frame 4 1;frame 2 1;roof 2
Gedeckte Holzbrücke|Lange Fahrbahn, in der Mitte ein Satteldach.|frame 5 1;frame 3 1;roof 3
Torbrücke|In der Mitte steht ein Torhaus.|frame 5 1;frame 1 2;roof 1
Hängebrücke|Zwei Pylonpaare über der Fahrbahn.|frame 5 1;gate 1 @-15,0 r90;gate 1 @15,0 r90
Eisenbahnbrücke|Lange Gleise über schmalen Pfeilern.|frame 8 1;wall 8 1 @0,-4;wall 8 1 @0,4
Kreuzung zweier Brücken|Eine Straße führt über die andere.|frame 3 2;frame 1 1 @0,-15.2;frame 1 1 @0,15.2
Brücke mit Wachtürmen|Vier Türme bewachen die Enden.|frame 4 1;crib 20 @-38,-9;crib 20 @-38,9;crib 20 @38,-9;crib 20 @38,9`);

// ---- Häuser ----
const H = (n, t, c) => put('Haus', n, t, b => run(b, c));
[[1, 1], [2, 2], [2, 3], [3, 1], [3, 2], [3, 3], [4, 1], [4, 2], [5, 1], [6, 1]].forEach(([y, s]) => H(`Giebelhaus ${y} mal ${s}`, `${y} Felder breit, ${s === 1 ? 'ein Geschoss' : s + ' Geschosse'}, Satteldach.`, `frame ${y} ${s};roof ${y}`));
[6, 10, 16].forEach(l => H(`Blockhaus ${l} Lagen`, 'Kreuzweise gestapelte Balken wie beim echten Blockhaus.', `crib ${l};deck 5${l % 2 ? ' r90' : ''};roof 1`));
[8, 10, 12].forEach(n => H(`Rundhütte ${n}er`, `Mauerring aus ${n} Steinen, darüber ein Kranz aus Fenstern.`, `ring ${n} 4;arcade ${n} 1 4`));
code('Haus', `
Kirche|Langhaus mit Glockenturm.|crib 34 @-23,0;taper 8 5 2 @-23,0;frame 2 1;roof 2
Dorfkirche|Kleines Schiff, stämmiger Turm.|crib 24 3 @-15.5,0;roof 1 @-15.5,0;frame 1 1;roof 1
Kapelle|Ein Raum, ein Dach, ein Dachreiter.|frame 1 1;roof 1;brick u
Kathedrale|Hohes Schiff mit zwei Türmen.|crib 40 @-30.5,-8;crib 40 @-30.5,8;frame 3 2;roof 3
Scheune|Breit und niedrig.|frame 4 1;roof 4;crib 12 @38,0
Bauernhof|Wohnhaus, Scheune und Silo.|frame 2 1 @0,-15;roof 2 @0,-15;frame 3 1 @0,15;roof 3 @0,15;crib 22 @-28,-15
Reihenhäuser|Drei Häuser Wand an Wand, verschieden hoch.|frame 1 1 @-16,0;roof 1 @-16,0;frame 1 2;roof 1;frame 1 1 @16,0;roof 1 @16,0
Bahnhof|Halle mit Uhrturm in der Mitte.|frame 5 1;frame 1 1;crib 8;roof 1
Schule|Mittelbau und zwei Flügel.|frame 5 1;frame 1 1;roof 1
Rathaus|Zwei Geschosse und ein Turm.|frame 3 2;crib 14;taper 6 5 2
Windmühle|Turm mit Kappe, davor steht ein Flügel.|crib 26 3;taper 6 6 2;gate 2 @0,11
Wassermühle|Haus am Steg.|frame 2 1;roof 2;crib 6 @24,0;ring 8 2 @56,0
Baumhaus|Eine Hütte hoch oben auf Stützen.|frame 1 2;frame 1 1;roof 1
Strandhaus|Auf Stelzen über dem Wasser, mit Terrasse.|frame 3 1;frame 1 1 @-15,0;roof 1 @-15,0
Gewächshaus|Offenes Gerippe, viel Licht.|gate 1 @0,-18;gate 1 @0,-9;gate 1 @0,0;gate 1 @0,9;gate 1 @0,18
Parkhaus|Zwei Hallen nebeneinander, zwei Ebenen für Spielzeugautos.|frame 3 2 @0,-7.6;frame 3 2 @0,7.6
Stall|Vier Boxen nebeneinander.|frame 4 1;deck 5 @-22.5,0;deck 5 @-7.5,0;deck 5 @7.5,0;deck 5 @22.5,0
Museum|Säulenhalle auf einem Sockel.|plate 3;plate 3 7 r90;frame 3 1;frame 1 1
Theater|Bühnenhaus mit einer Mauer für die Zuschauer.|frame 3 2;roof 3;wall 3 4 @0,18
Villa|Zwei Flügel im rechten Winkel.|frame 2 1;roof 2;frame 2 1 @0,23 r90
Fabrik|Halle mit zwei Schornsteinen.|frame 4 1;roof 4;taper 30 4 2 @-38,0;taper 30 4 2 @38,0
Tempel|Säulenreihe und flacher Giebel.|plate 3;plate 3 7 r90;frame 3 1;roof 3
Vogelhaus|Kleines Dach auf vier Beinen.|frame 1 1;gate 1;brick f
Hundehütte|Klein genug für ein Stofftier.|crib 8 2;deck 5;roof 1
Marktplatz|Vier Stände um einen Brunnen.|ring 8 3;frame 1 1 @-38,0;frame 1 1 @38,0;frame 1 1 @0,-38;frame 1 1 @0,38`);

// ---- Burgen ----
const wallSq = (d, h, t, gate) => { let c = ''; const e = d + 7.5 + 7.5 * 1; for (const [x, z] of [[-d, -d], [d, -d], [-d, d], [d, d]]) c += `crib ${t} @${x},${z};`; const m = (2 * d - 15) / 15; for (const [x, z, r] of [[0, -d, 0], [-d, 0, 90], [d, 0, 90], ...(gate ? [] : [[0, d, 0]])]) for (let k = 0; k < m; k++) { const o = (k - (m - 1) / 2) * 15; for (let i = 0; i < h; i++) c += `brick e @${r ? x : o},${r ? o : z} r${r};`; } return c; };
[[15, 2, 12], [15, 3, 20], [22.5, 2, 16], [22.5, 4, 24], [30, 3, 18], [37.5, 2, 14]].forEach(([d, h, t]) => put('Burg', `Viereckburg ${Math.round((2 * d + 15) * .78)} cm, Türme ${t} Lagen`, `Vier Türme mit ${t} Lagen, dazwischen Mauern auf der Kante.`, b => run(b, wallSq(d, h, t, true) + `gate 1 @0,${d}`)));
[[8, 12], [10, 10], [12, 8]].forEach(([n, l]) => put('Burg', `Bergfried ${n}er`, 'Runder Hauptturm mit Wehrgang.', b => run(b, `ring ${n} ${l};rays ${2 * n} ${(7.55 / Math.tan(Math.PI / n) + 1.8).toFixed(2)};ring ${n} 3`)));
code('Burg', `
Wasserburg|Eine Burg im Ring, der Steg führt hinüber.|ring 18 3;crib 16 @-9,0;crib 16 @9,0;deck 5
Ritterburg mit Palas|Türme vorn, Wohnhaus hinten.|crib 18 @-30,15;crib 18 @30,15;frame 3 1 @0,-10;roof 3 @0,-10;wall 2 8 @0,15
Märchenschloss|Schlanke Türme mit spitzen Dächern.|frame 3 1;roof 1;crib 26 @-31,0;crib 26 @31,0;taper 10 6 1.7 @-31,0;taper 10 6 1.7 @31,0;brick u @-31,0;brick u @31,0
Torhaus|Zwei Türme und ein Durchgang dazwischen.|crib 20 3 @-15,0;crib 20 3 @15,0;gate 1 @0,0
Doppelturmburg|Zwei Rundtürme, verbunden durch eine Mauer.|ring 8 10 @-42,0;ring 8 10 @42,0;wall 2 8
Grenzwall|Mauer mit drei Wachtürmen.|crib 12 @-38,0;crib 18;crib 12 @38,0;wall 1 6 @-19,0;wall 1 6 @19,0
Sternschanze|Ein Ring, davor vier Bastionen.|ring 12 6;crib 10 @45,0;crib 10 @-45,0;crib 10 @0,45;crib 10 @0,-45
Kreuzritterburg|Fünf Türme, der höchste in der Mitte.|crib 34 3;crib 16 @-24,-24;crib 16 @24,-24;crib 16 @-24,24;crib 16 @24,24
Wüstenfort|Niedrige, dicke Mauern um einen Hof.|wall 4 6 @0,-31;wall 4 6 @0,31;wall 3 6 @-34,0 r90;wall 3 6 @34,0 r90;crib 10
Schloss am Hang|Drei Häuser, immer eine Etage höher.|frame 1 1 @-16,0;roof 1 @-16,0;frame 1 2;roof 1;frame 1 3 @16,0;roof 1 @16,0
Ruine|Mauerreste und ein halber Turm.|wall 3 5 @0,-14;wall 1 8 @-24,6 r90;crib 11 @20,8;brick f @0,12 r30`);

// ---- Skulpturen ----
const S = (n, t, f) => put('Skulptur', n, t, typeof f === 'string' ? b => run(b, f) : f);
const helix = (n, a, r = 1.2) => b => { for (let i = 0; i < n; i++) { if (i % 3 === 0) b.step(`Steine ${i + 1} bis ${Math.min(n, i + 3)}: je ${a}° weiterdrehen`); b.put(r * Math.cos(i * a * K.RAD), r * Math.sin(i * a * K.RAD), 'f', i * a); } };
[[24, 30], [30, 12], [40, 9], [48, 15], [60, 24], [45, 45]].forEach(([n, a]) => S(`Helix ${a} Grad`, `${n} Steine, jeder ${a}° weitergedreht.`, helix(n, a)));
[[8, 10, 2], [9, 14, 2], [10, 14, 3], [11, 20, 3], [12, 16, 3.5], [14, 18, 4]].forEach(([n, l, g]) => S(`Vase ${n}er, ${l} Ringe`, 'Wölbt sich in der Mitte und schließt sich oben wieder.', `ring ${n} ${l} ${g}`));
[[8, 8, .25], [9, 10, .3], [10, 12, .3], [12, 10, .35]].forEach(([n, l, g]) => S(`Schale ${n}er`, 'Jeder Ring ist etwas weiter als der darunter.', `ring ${n} ${l} 0 ${g}`));
[2, 4, 5].forEach(m => S(`Gitterpyramide Stufe ${m}`, `${m} Stufen aus gekreuzten Lagen.`, Array.from({ length: m }, (_, i) => `plate ${m - i} ${2 * (m - i) + 1} e;plate ${m - i} ${2 * (m - i) + 1} e r90`).join(';')));
[[3, 3], [4, 2], [5, 5]].forEach(([n, k]) => S(`Sonnenrad mit ${k} Ebenen`, 'Ringe und Strahlen im Wechsel.', `ring ${n + 5} 1;` + Array(k).fill(`rays ${2 * n + 10} ${(7.55 / Math.tan(Math.PI / (n + 5)) + 1.8).toFixed(2)};ring ${n + 5} 1`).join(';')));
code('Skulptur', `
Sternturm|Geschlossene Quadrate, jedes zweite um 45° gedreht.|${Array(8).fill("deck 5;deck 5 r45").join(";")}
Offene Spirale|Ein weit gedrehter Stapel mit großen Lücken.|crib 30 2 10 5
Sanduhr|Wird enger und wieder weiter.|taper 12 6 2;taper 12 2 6
Doppelte Sanduhr|Zweimal eng, zweimal weit.|taper 8 6 2;taper 8 2 6;taper 8 6 2;taper 8 2 6
Tannenbaum|Zwei Astkränze und eine lange Spitze.|crib 6;deck 5;deck 5 r45;crib 4;deck 5;deck 5 r45;taper 10 6 1.7;brick u
Säulenwald|Neun Tore, jedes für sich ein Balanceakt.|gate 1 @-20,-14;gate 1 @0,-14;gate 1 @20,-14;gate 1 @-20,0;gate 1 @0,0;gate 1 @20,0;gate 1 @-20,14;gate 1 @0,14;gate 1 @20,14
Torstapel|Drei Tore übereinander, eine echte Mutprobe.|gate 3
Kreuztor|Torbögen, bei jeder Etage um 90° gedreht auf festen Lagen.|frame 1 1;crib 2;frame 1 1 r90;crib 2;frame 1 1
Brunnen|Ring mit einer Säule in der Mitte.|ring 10 4;crib 12;deck 5;deck 5 r45;pile 3
Ringe im Ring|Zwei Ringe ineinander, der innere höher.|ring 16 4;ring 8 12
Labyrinth|Drei Ringe zum Durchmurmeln.|ring 24 2;ring 16 2;ring 8 2
Treppenpodest|Sieben Säulen, jede ein Stück höher.|pile 2 @-24,0 r90;pile 5 @-16,0 r90;pile 8 @-8,0 r90;pile 11 @0,0 r90;pile 14 @8,0 r90;pile 17 @16,0 r90;pile 20 @24,0 r90
Orgelpfeifen|Schmale Stapel, an- und absteigend.|pile 6 @-24,0 r90;pile 12 @-16,0 r90;pile 18 @-8,0 r90;pile 24 @0,0 r90;pile 18 @8,0 r90;pile 12 @16,0 r90;pile 6 @24,0 r90`);

// ---- Dinge ----
code('Ding', `
Tisch|Vier Beine, eine Platte, fertig zum Decken.|frame 1 1
Lange Tafel|Ein Tisch für viele Gäste.|frame 4 1;crib 1 2 0 3
Bank|Niedrig und breit.|pile 2 e @-6,0 r90;pile 2 e @6,0 r90;deck 5
Hocker|Ein stabiler Würfel mit Sitzfläche.|crib 10;deck 5
Regal|Drei Böden für kleine Schätze.|frame 2 3
Puppenbett|Gestell mit Kopfteil.|pile 2 e @-6,0 r90;pile 2 e @6,0 r90;deck 5;brick e @-5.5,0 r90;brick e @-5.5,0 r90
Kerzenständer|Nur mit LED-Kerze verwenden.|crib 4 3;taper 8 5 2;deck 5;deck 5 r45
Schatzkiste|Ein Kasten mit doppeltem Deckel.|crib 8;deck 5;deck 5 r90
Stiftebecher|Eng gestapelt, oben offen.|crib 18
Obstschale|Weitet sich nach oben.|ring 9 8 0 .3
Handyhalter|Breiter Fuß mit Rückwand.|crib 4 5;brick e @0,-4;brick e @0,-4;brick e @0,-4
Podest|Drei Plätze für die Siegerehrung.|crib 10 5;crib 6 5 @-15.5,0;crib 4 5 @15.5,0
Tor für Fußballer|Zwei Pfosten, eine Latte.|gate 1
Garage|Drei Stellplätze, oben ein Parkdeck mit Geländer.|frame 3 1;wall 3 2 @0,-5;wall 3 2 @0,5
Tribüne|Drei Stufen zum Sitzen.|deck 5 @0,0 r90;deck 5 @0,0;pile 3 @0,-6;pile 2 @0,-3
Schiff|Rumpf, Deckshaus und Schornstein.|plate 3 5;plate 2 3 r90;frame 1 1;crib 4 2 0 3;pile 4
Lokomotive|Führerhaus hinten, Schornstein vorn.|frame 2 1;crib 8 @-7.5,0;pile 6 @8,0 r90
Karussell|Säulenring mit Dachkranz und Mittelsäule.|arcade 10 1;crib 22 2 0 4
Bühne|Podium mit Rückwand.|frame 3 1;wall 3 8 @0,-5
Kran|Hoher Turm mit Gegengewicht und Ausleger.|crib 34 2 0 5;crib 2 3 0 4;brick f @0,0;brick f @0,0`);

// ---- Domino und Aktion ----
const dom = (n, name, text, f) => put('Aktion', name, text, b => { for (let i = 0; i < n; i++) { if (i % 5 === 0) b.step(`Dominosteine ${i + 1} bis ${Math.min(n, i + 5)}`); const [x, z, a] = f(i, n); b.put(x, z, 'u', a + 90); } });
const arc = (R, i, st) => { const a = i * st / R; return [R * Math.cos(a), R * Math.sin(a), a / K.RAD + 90]; };
dom(15, 'Domino gerade', 'Fünfzehn Steine, ein Schubs.', i => [i * 5 - 35, 0, 0]);
dom(40, 'Domino lange Gerade', 'Vierzig Steine, fast anderthalb Meter.', i => [i * 5 - 97, 0, 0]);
dom(24, 'Domino Halbkreis', 'Die Welle läuft im Bogen.', i => arc(38, i, 5));
dom(46, 'Domino Kreis', 'Fast ein ganzer Kreis, damit Start und Ziel sich treffen.', i => arc(38, i, 5));
dom(60, 'Domino Spirale', 'Die Welle läuft nach innen.', i => { let a = 0; for (let k = 0; k < i; k++) a += 5 / (60 - a * 2.6); const r = 60 - a * 2.6; return [r * Math.cos(a), r * Math.sin(a), a / K.RAD + 90]; });
dom(45, 'Domino Doppelreihe', 'Eine Reihe teilt sich in zwei.', i => i < 15 ? [i * 5 - 90, 0, 0] : [Math.floor((i - 15) / 2) * 5 - 15, (i % 2 ? 1 : -1) * 2.2, 0]);
dom(32, 'Domino Zickzack', 'Sanfte Kurven, die sich abwechseln.', i => { let x = -80, z = 0; const g = k => 30 * Math.sin(k / 2.5); for (let k = 0; k < i; k++) { x += 5 * Math.cos(g(k) * K.RAD); z += 5 * Math.sin(g(k) * K.RAD); } return [x, z, g(i)]; });
code('Aktion', `
Kugelbahn-Rampe|Stufen aus Kreuzstapeln, darüber kannst du lose Steine als Bahn legen.|crib 20 @-40,0;crib 15 @-20,0;crib 10 @0,0;crib 5 @20,0
Zielscheibe|Drei Türme zum Umwerfen mit einem weichen Ball.|gate 2 @-18,0;gate 3;gate 2 @18,0
Ein-Stein-Turm|Wie hoch kommst du auf einem einzigen Stein?|brick f;brick f r90;crib 1 2 0 1.6;crib 1 2 0 5 r90;crib 10
Wackelturm|Klassische Dreierlagen. Zieht abwechselnd Steine heraus.|${Array(8).fill('brick f @0,-6;brick f;brick f @0,6;brick f @-6,0 r90;brick f @0,0 r90;brick f @6,0 r90').join(';')}
Torparcours|Fünf Tore für Murmeln und kleine Autos.|gate 1 @0,-40;gate 1 @8,-20 r15;gate 1 @0,0;gate 1 @-8,20 r-15;gate 1 @0,40`);

// ---- Flachbilder ----
flat('Bild', `
Fisch|0,1-1,0-2,0-3,1-2,2-1,2-0,1 3,1-4,0-4,2-3,1
Haus mit Dach|0,1-1,0-2,1-2,3-0,3-0,1 0,1-2,1
Segelboot|0,3-3,3-2,4-1,4-0,3 1,3-1,0-3,2-1,2
Rakete mit Flügeln|1,1-2,0-3,1-3,4-1,4-1,1 1,3-0,4 3,3-4,4
Herz|2,4-0,2-0,1-1,0-2,1-3,0-4,1-4,2-2,4
Tannenbaum gelegt|2,0-1,1 2,0-3,1 1,1-3,1 1,1-0,3 3,1-4,3 0,3-4,3 2,3-2,4
Pfeil|0,1-3,1 3,1-2,0 3,1-2,2
Stern|2,0-2,1 2,3-2,4 0,2-1,2 3,2-4,2 1,1-2,1-3,1 1,3-2,3-3,3 1,1-1,2-1,3 3,1-3,2-3,3
Sonne|1,1-3,1-3,3-1,3-1,1 2,1-2,0 2,3-2,4 1,2-0,2 3,2-4,2 1,1-0,0 3,1-4,0 1,3-0,4 3,3-4,4
Krone|0,3-4,3 0,3-0,0 4,3-4,0 0,0-1,2-2,0-3,2-4,0
Schmetterling|2,0-2,3 2,1-0,0-0,3-2,2 2,1-4,0-4,3-2,2
Katzenkopf|0,0-0,3-1,4-3,4-4,3-4,0-3,1-1,1-0,0
Regenschirm|0,2-1,0-3,0-4,2-0,2 2,2-2,4-1,4
Auto|0,3-0,2-1,2-2,1-3,1-4,2-5,2-5,3-0,3 1,3-1,4 4,3-4,4
Lastwagen|0,3-0,0-3,0-3,3-0,3 3,1-4,1-5,2-5,3-3,3 1,3-1,4 4,3-4,4
Lokomotive gelegt|0,3-0,0-2,0-2,3-0,3 2,1-5,1-5,3-2,3 4,1-4,0 1,3-1,4 4,3-4,4
Flugzeug|2,0-2,4 0,2-4,2 1,4-3,4 2,0-1,1 2,0-3,1
Schlüssel|0,0-1,0-1,2-0,2-0,0 1,1-4,1 3,1-3,2 4,1-4,2
Sanduhr gelegt|0,0-2,0 2,0-1,1.5-2,3 0,0-1,1.5-0,3 0,3-2,3
Zelt|2,0-0,3-4,3-2,0 2,1-2,3
Drachen|1,0-0,1-1,3-2,1-1,0 0,1-2,1 1,3-1,4-2,5
Tasse|0,0-0,3-2,3-2,0-0,0 2,1-3,1-3,2-2,2
Kerze|0,1-0,4-1,4-1,1-0,1 0,1-0,0 1,1-1,0
Blitz|2,0-0,2-2,2-0,4
Diamant|0,1-1,0-3,0-4,1-2,4-0,1 0,1-4,1
Roboter|1,0-3,0-3,1-1,1-1,0 0,1-0,3 4,1-4,3 1,1-1,3-3,3-3,1 1,3-1,5 3,3-3,5
Strichmännchen|1,0-2,0-2,1-1,1-1,0 0,2-3,2 1.500,1-1.500,3 1.500,3-0,5 1.500,3-3,5
Spinne|2,1-3,1-3,2-2,2-2,1 2,1-1,0 3,1-4,0 2,2-1,3 3,2-4,3 2,1-0,1 3,1-5,1 2,2-0,2 3,2-5,2
Schneeflocke|2,0-2,4 0,2-4,2 2,2-0,0 2,2-4,0 2,2-0,4 2,2-4,4
Blume|1,0-2,0-2,1-1,1-1,0 0,0-1,0 2,0-3,0 1.500,1-1.500,4 1.500,3-0,2 1.500,3-3,2
Uhr|1,0-3,0-4,1-4,3-3,4-1,4-0,3-0,1-1,0 2,2-2,1 2,2-3,2
Windrad|2,2-2,5 2,2-1,0 2,2-4,1 2,2-0,3
Anker|1,0-1,4 0,1-2,1 1,4-0,3 1,4-2,3
Schwert|1,0-1,3 0,3-2,3 1,3-1,4
Leiter|0,0-0,5 1,0-1,5 0,1-1,1 0,2-1,2 0,3-1,3 0,4-1,4
Stuhl|0,0-0,4 0,2-2,2-2,4
Hund gelegt|0,1-0,2-1,2-1,4 1,2-4,2-4,4 4,2-5,1 0,1-1,1-1,0
Ente|0,1-1,0-2,1-2,2-4,2-3,4-1,4-1,2-0,1
Schnecke|0,3-5,3-5,1 1,3-1,1-3,1-3,2.200
Pilz|0,2-1,0-3,0-4,2-0,2 1,2-1,4-3,4-3,2
Eistüte|0,1-1,0-2,0-3,1-0,1 0,1-1.500,4-3,1
Glocke|0,3-1,1-2,0-3,1-4,3-0,3 1,3-2,4-3,3
Brille|0,0-2,0-2,1-0,1-0,0 2,0-3,0 3,0-5,0-5,1-3,1-3,0
Pokal|0,0-3,0-3,2-2,3-1,3-0,2-0,0 1.500,3-1.500,4 0,4-3,4
Fahne|0,0-0,5 0,0-3,0-3,2-0,2
Traktor|0,3-0,1-2,1-2,3-0,3 0,1-0,0-2,0-2,1 2,2-5,2-5,3-2,3 1,3-1,4 4,3-4,4
Geschenk|0,1-4,1-4,4-0,4-0,1 2,1-2,4 2,1-1,0 2,1-3,0
Walfisch|0,2-1,1-4,1-5,0 5,0-5,2-4,3-1,3-0,2
Gitarre|0,3-1,2-2,3-2,4-1,5-0,4-0,3 1,2-1,0
Fahrrad|0,1-1,1-1,2-0,2-0,1 4,1-5,1-5,2-4,2-4,1 1,1-2,0-4,0-4,1 2,0-3,1.500-4,1`);
// ---- Buchstaben und Zahlen: Raster 2 breit, 2 hoch ----
const ABC = { A: '0,2-0,1-1,0-2,1-2,2 0,1-2,1', B: '0,0-0,2 .5,0-1.2,.5-.5,1-1.2,1.5-.5,2', C: '1,0-0,0-0,2-1,2', D: '0,0-0,2-1,2-2,1-1,0-0,0', E: '1,0-0,0-0,2-1,2 0,1-1,1', F: '1,0-0,0-0,2 0,1-1,1', G: '2,0-0,0-0,2-2,2-2,1-1,1', H: '0,0-0,2 1,0-1,2 0,1-1,1', I: '0,0-0,2', J: '1,0-1,2-0,2-0,1', K: '0,0-0,2 0,1-1,0 0,1-1,2', L: '0,0-0,2-1,2', M: '0,2-0,0-1,1-2,0-2,2', N: '0,2-0,0-1,2-1,0', O: '0,0-1,0-1,2-0,2-0,0', P: '0,2-0,0-1,0-1,1-0,1', Q: '0,0-1,0-1,2-0,2-0,0 1,2-2,3', R: '0,2-0,0-1,0-1,1-0,1 0,1-1,2', S: '1,0-0,0-0,1-1,1-1,2-0,2', T: '0,0-2,0 1,0-1,2', U: '0,0-0,2-1,2-1,0', V: '0,0-1,2-2,0', W: '0,0-0,2-1,1-2,2-2,0', X: '0,0-1,1 2,0-1,1 0,2-1,1 2,2-1,1', Y: '0,0-1,1-2,0 1,1-1,2', Z: '0,0-1,0-0,2-1,2',
  0: '0,0-1,0-1,2-0,2-0,0', 1: '0,1-1,0-1,2', 2: '0,0-1,0-1,1-0,1-0,2-1,2', 3: '0,0-1,0-1,2-0,2 0,1-1,1', 4: '0,0-0,1-1,1 1,0-1,2', 5: '1,0-0,0-0,1-1,1-1,2-0,2', 6: '1,0-0,0-0,2-1,2-1,1-0,1', 7: '0,0-1,0-1,2', 8: '0,0-1,0-1,2-0,2-0,0 0,1-1,1', 9: '1,1-0,1-0,0-1,0-1,2-0,2' };
const wide = c => Math.max(...ABC[c].match(/[\d.]+(?=,)/g).map(Number));
Object.keys(ABC).sort((a, b) => /\d/.test(a) - /\d/.test(b) || (a < b ? -1 : 1)).forEach(c => put('Buchstabe', (/\d/.test(c) ? 'Zahl ' : 'Buchstabe ') + c, 'Flach gelegt, gut zum Üben und für Namensschilder.', b => lay(b, ABC[c], 0, 2)));
function word(text) {
  const s = text.toUpperCase().replace(/Ä/g, 'AE').replace(/Ö/g, 'OE').replace(/Ü/g, 'UE').replace(/ß|ẞ/gi, 'SS').normalize('NFD').replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 14);
  if (!s) return null; const b = K.Builder(); let x = 0; for (const c of s) { if (c === ' ') { x += 14; continue; } const n = b.labels.length; lay(b, ABC[c], x, 99); b.labels[n] = `Buchstabe ${c} legen`; x += wide(c) * 18 + 9; }
  b.list.forEach(q => q.x -= x / 2); return { name: s, text: 'Aus Steinen gelegt, von links nach rechts.', tip: 'Leg eine gerade Schnur als Grundlinie, dann stehen alle Buchstaben gleich.', bricks: b.list, labels: b.labels };
}
root.K.CATALOG = OUT; root.K.word = word;
})(typeof module === 'object' ? Object.assign(module.exports, require('./models.js')) : window);
