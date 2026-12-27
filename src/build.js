// node build.js: Steinzahlen vorberechnen und Offline-Variante bauen
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { K } = require('./gross.js');
const N = {}, S = {}; for (const m of [...K.RECIPES, ...K.TECH, ...K.CATALOG]) { const b = K.build(m.f).bricks; if (K.check(b).length) throw Error('instabil: ' + m.name); N[m.id] = b.length; const q = K.size(b); S[m.id] = [q.h, q.l, q.b].map(v => +v.toFixed(1)); }
fs.writeFileSync(path.join(__dirname, 'counts.js'), '// erzeugt von build.js\nK.N = ' + JSON.stringify(N).replace(/,/g, ',\n') + ';\n// Höhe, Länge, Breite in u\nK.S = ' + JSON.stringify(S).replace(/\],/g, '],\n') + ';\n');
const O = path.join(__dirname, '../docs'), JS = ['models.js', 'catalog.js', 'gross.js', 'counts.js', 'three.min.js', 'sim.js', 'challenges.js', 'app.js', 'rapier.js']; for (const f of JS) fs.copyFileSync(path.join(__dirname, f), path.join(O, f));
let h = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
h = h.replace('<!--pwa-->', '<link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="icon.png"><link rel="icon" href="icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Kapla"><meta name="theme-color" content="#f9c3d3">')
  .replace('<script src="app.js"></script>', '<script src="app.js"></script><script>navigator.serviceWorker?.register("sw.js")</script>');
fs.writeFileSync(path.join(O, 'index.html'), h);
const v = crypto.createHash('sha1').update(JS.map(f => fs.readFileSync(path.join(O, f))).join('') + h).digest('hex').slice(0, 8);
const sw = path.join(O, 'sw.js'); fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/N="kapla-\w+"/, `N="kapla-${v}"`).replace(/F=\[.*?\]/, 'F=' + JSON.stringify(['./', 'index.html', ...JS, 'manifest.json', 'icon.png'])));
console.log(Object.keys(N).length, 'Modelle, Version', v);
