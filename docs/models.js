// Bau-Motor. Einheit u = 7,8 mm (Steindicke). Ein Stein misst 15 x 3 x 1 u.
// Lage: f = flach, e = auf der Kante, u = hochkant. r = Drehung der langen Seite in Grad.
// Jeder Stein "fällt" auf das, was unter ihm liegt: y wird berechnet, nie angegeben.
(function (root) {
// s, t = schräg angelehnt, flacher (38°) und steiler (47°): Fuß an einem Anschlagstein, Kopf an einer Wand. r zeigt vom Fuß zum Kopf. DIM ist dann der Platzbedarf, REAL der Stein selbst.
const RAD = Math.PI / 180, EPS = 0.02, TILT = { s: 37.56 * RAD, t: 46.78 * RAD }, span = o => [15 * Math.cos(TILT[o]) + Math.sin(TILT[o]), 3, 15 * Math.sin(TILT[o]) + Math.cos(TILT[o])];
const DIM = { f: [15, 3, 1], e: [15, 1, 3], u: [3, 1, 15], s: span('s'), t: span('t') }, REAL = { ...DIM, s: [15, 3, 1], t: [15, 3, 1] };

const FOOT = [3, 1.2, 1];
function corners(b, shrink = 0) {
  const [l, w] = DIM[b.o] || FOOT, c = Math.cos(b.r * RAD), s = Math.sin(b.r * RAD), a = l / 2 - shrink, d = w / 2 - shrink;
  return [[a, d], [-a, d], [-a, -d], [a, -d]].map(([p, q]) => [b.x + p * c - q * s, b.z + p * s + q * c]);
}
function overlap(a, b) {
  const reach = i => { const d = DIM[i.o] || FOOT; return Math.hypot(d[0], d[1]) / 2; };
  if (Math.hypot(a.x - b.x, a.z - b.z) > reach(a) + reach(b)) return false;
  const A = corners(a, EPS), B = corners(b, EPS);
  for (const r of [a.r, a.r + 90, b.r, b.r + 90]) {
    const c = Math.cos(r * RAD), s = Math.sin(r * RAD), p = P => P.map(v => v[0] * c + v[1] * s), pa = p(A), pb = p(B);
    if (Math.max(...pa) <= Math.min(...pb) || Math.max(...pb) <= Math.min(...pa)) return false;
  }
  return true;
}
const top = b => b.y + DIM[b.o][2];
// Ein schräger Stein ruht nur auf seinem Fuß
const foot = b => { if (!TILT[b.o]) return b; const k = DIM[b.o][0] / 2 - Math.sin(TILT[b.o]); return { x: b.x - k * Math.cos(b.r * RAD), z: b.z - k * Math.sin(b.r * RAD), r: b.r + 90, o: 'e0' }; };
const drop = (list, b) => { const f = foot(b); return list.reduce((y, o) => top(o) > y && overlap(o, f) ? top(o) : y, 0); };

// Schnittfläche zweier konvexer Vierecke (Sutherland-Hodgman)
function clip(A, B) {
  let out = A;
  for (let i = 0; i < B.length && out.length; i++) {
    const p = B[i], q = B[(i + 1) % B.length], side = v => (q[0] - p[0]) * (v[1] - p[1]) - (q[1] - p[1]) * (v[0] - p[0]);
    const inp = out; out = [];
    inp.forEach((v, j) => {
      const n = inp[(j + 1) % inp.length], a = side(v), b = side(n);
      if (a >= 0) out.push(v);
      if ((a > 0 && b < 0) || (a < 0 && b > 0)) { const t = a / (a - b); out.push([v[0] + t * (n[0] - v[0]), v[1] + t * (n[1] - v[1])]); }
    });
  }
  return out;
}
function hull(P) {
  P = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = L => { const h = []; for (const p of L) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return half(P).concat(half([...P].reverse()));
}
// Abstand zum Rand: positiv = innen
function inside(H, p) {
  if (H.length < 3) return -1;
  let m = Infinity;
  H.forEach((a, i) => { const b = H[(i + 1) % H.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    m = Math.min(m, ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / l); });
  return m;
}
const mean = P => [P.reduce((s, v) => s + v[0], 0) / P.length, P.reduce((s, v) => s + v[1], 0) / P.length];
// Steine nach Höhe ihrer Oberseite sortiert, damit nur echte Nachbarn geprüft werden
const levels = list => { const M = new Map(); list.forEach((o, j) => { const k = Math.round(top(o) * 20); M.has(k) ? M.get(k).push(j) : M.set(k, [j]); }); return M; };
const strip = (b, p0, p1) => { const c = Math.cos(b.r * RAD), s = Math.sin(b.r * RAD); return [[p1, 1.5], [p0, 1.5], [p0, -1.5], [p1, -1.5]].map(([p, q]) => [b.x + p * c - q * s, b.z + p * s + q * c]); };
// Lehnt der Kopf eines schrägen Steins an etwas?
function leans(list, b) { const h = b.y + 15 * Math.sin(TILT[b.o]) - .05, W = DIM[b.o][0] / 2, S = strip(b, W, W + .4); return list.some(o => o !== b && !TILT[o.o] && o.y < h && top(o) > h && clip(corners(o), S).length > 2); }
function contacts(list, b, i, M) {
  const out = [], y = Math.round(b.y * 20);
  for (const k of [y - 1, y, y + 1]) for (const j of M.get(k) || []) { const o = list[j]; if (j !== i && !TILT[o.o] && Math.abs(top(o) - b.y) < 0.01 && overlap(o, b)) { const p = clip(TILT[b.o] ? strip(b, -DIM[b.o][0] / 2, -DIM[b.o][0] / 2 + 2 * Math.sin(TILT[b.o])) : corners(b), corners(o)); if (p.length > 2) out.push({ j, p, c: mean(p) }); } }
  return out;
}
// Last auf Auflager verteilen: gleichmässig wie möglich, nie negativ (Kontakte in einer Linie sind erlaubt)
function share(C, P) {
  let act = C.map((_, i) => i); const w = C.map(() => 0);
  while (act.length > 1) {
    const k = act.length, m = mean(act.map(i => C[i])), px = P[0] - m[0], pz = P[1] - m[1]; let xx = 0, xz = 0, zz = 0;
    for (const i of act) { const x = C[i][0] - m[0], z = C[i][1] - m[1]; xx += x * x; xz += x * z; zz += z * z; }
    const h = (xx + zz) / 2, q = Math.hypot((xx - zz) / 2, xz), a = Math.atan2(2 * xz, xx - zz) / 2, u = [Math.cos(a), Math.sin(a)], g = (ev, x, z) => ev > 1e-3 * h + 1e-9 ? (px * x + pz * z) / ev : 0;
    const g1 = g(h + q, u[0], u[1]), g2 = g(h - q, -u[1], u[0]);
    const t = act.map(i => { const x = C[i][0] - m[0], z = C[i][1] - m[1]; return 1 / k + g1 * (x * u[0] + z * u[1]) + g2 * (z * u[0] - x * u[1]); }), low = Math.min(...t);
    if (low >= -1e-6) { act.forEach((i, n) => w[i] = Math.max(0, t[n])); return w; }
    act.splice(t.indexOf(low), 1);
  }
  w[act[0]] = 1; return w;
}
function solve3(M, v) {
  const A = M.map((r, i) => [...r, v[i]]);
  for (let i = 0; i < 3; i++) {
    let k = i; for (let j = i; j < 3; j++) if (Math.abs(A[j][i]) > Math.abs(A[k][i])) k = j;
    [A[i], A[k]] = [A[k], A[i]];
    for (let j = 0; j < 3; j++) if (j !== i) { const f = A[j][i] / A[i][i]; for (let c = i; c < 4; c++) A[j][c] -= f * A[i][c]; }
  }
  return A.map((r, i) => r[3] / r[i]);
}
// Last auf Auflager verteilen: gleichmässig wie möglich, nie negativ
function shareSoft(C, P) {
  let act = C.map((_, i) => i), w = C.map(() => 0);
  while (act.length > 1) {
    const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], e = [1, P[0], P[1]], k = act.length;
    for (const i of act) { const a = [1, C[i][0], C[i][1]]; for (let r = 0; r < 3; r++) { e[r] -= a[r] / k; for (let c = 0; c < 3; c++) M[r][c] += a[r] * a[c]; } }
    for (let r = 0; r < 3; r++) M[r][r] += 1e-6;
    const l = solve3(M, e), t = act.map(i => 1 / k + l[0] + l[1] * C[i][0] + l[2] * C[i][1]), low = Math.min(...t);
    if (low >= -1e-6) { act.forEach((i, n) => w[i] = t[n]); return w; }
    act.splice(t.indexOf(low), 1);
  }
  w[act[0]] = 1; return w;
}
// Statik-Check von oben nach unten. Liefert die Indizes der Steine, die kippen würden.
// Zwei Arten, Lasten zu verteilen: Geht eine davon auf, steht der Bau.
// Reicht beides nicht (Auskragung mit Gegengewicht), rechnet balanced() das Gleichgewicht genau nach.
function check(list, margin = 0.12, exact = true) { let a = pass(list, margin, share); if (!a.length) return a; const b = pass(list, margin, shareSoft); if (b.length < a.length) a = b; return a.length && exact && a.length < list.length / 4 && balanced(list) ? [] : a; }
// Stützkräfte an allen Auflageecken (10 % eingerückt) so lange ausgleichen, bis kein Stein mehr sinkt oder kippt.
function balanced(list) {
  const n = list.length, hi = Math.max(...list.map(b => b.y)), im = list.map(b => 1.05 ** (b.y - hi)), R = new Float64Array(n * 3), I = .05, L = [], M = levels(list), C = list.map(b => foot(b));
  for (const i of list.map((_, i) => i).sort((a, b) => list[b].y - list[a].y)) { const b = list[i], c = C[i]; R[i * 3] = -1; if (TILT[b.o] && !leans(list, b)) return false;
    const S = b.y < .01 ? [{ j: -1, p: corners(c) }] : contacts(list, b, i, M); if (!S.length) return false;
    for (const { j, p } of S) { const m = mean(p); for (const q of p) { const x = m[0] + .9 * (q[0] - m[0]), z = m[1] + .9 * (q[1] - m[1]), ax = x - c.x, az = z - c.z, bx = j < 0 ? 0 : x - C[j].x, bz = j < 0 ? 0 : z - C[j].z;
      L.push([i * 3, j * 3, ax, az, bx, bz, 1.5 / (im[i] * (1 + I * (ax * ax + az * az)) + (j < 0 ? 0 : im[j] * (1 + I * (bx * bx + bz * bz)))), 0, im[i], j < 0 ? 0 : im[j]]); } } }
  for (let s = 1; s <= 1600; s++) {
    for (const c of L) { const i = c[0], j = c[1]; let u = c[8] * (R[i] + I * (c[2] * R[i + 1] + c[3] * R[i + 2])); if (j >= 0) u -= c[9] * (R[j] + I * (c[4] * R[j + 1] + c[5] * R[j + 2]));
      const d = Math.max(0, c[7] - u * c[6]) - c[7]; if (!d) continue; c[7] += d; R[i] += d; R[i + 1] += d * c[2]; R[i + 2] += d * c[3]; if (j >= 0) { R[j] -= d; R[j + 1] -= d * c[4]; R[j + 2] -= d * c[5]; } }
    if (s % 50 === 0) { let m = 0; for (let i = 0; i < n * 3; i++) m = Math.max(m, Math.abs(R[i]) / (i % 3 ? 7 : 1)); if (m < .04) return true; }
  }
  return false;
}
function pass(list, margin, split) {
  const load = list.map(b => { const k = TILT[b.o] ? DIM[b.o][0] / 2 - Math.sin(TILT[b.o]) : 0; return { w: 1, x: b.x - k * Math.cos(b.r * RAD), z: b.z - k * Math.sin(b.r * RAD) }; }), bad = [], M = levels(list);
  for (const i of list.map((_, i) => i).sort((a, b) => list[b].y - list[a].y)) {
    const b = list[i], L = load[i], P = [L.x, L.z];
    if (TILT[b.o] && !leans(list, b)) { bad.push(i); continue; }
    if (b.y < 0.01) { if (inside(corners(b), P) < margin) bad.push(i); continue; }
    const cs = contacts(list, b, i, M);
    if (!cs.length || inside(hull(cs.flatMap(c => c.p)), P) < margin) bad.push(i);
    if (!cs.length) continue;
    const w = split(cs.map(c => c.c), P), q = [0, 0];
    cs.forEach((c, k) => { q[0] += w[k] * c.c[0]; q[1] += w[k] * c.c[1]; });
    cs.forEach((c, k) => { const t = load[c.j], f = L.w * w[k]; if (f <= 0) return;
      const x = c.c[0] + P[0] - q[0], z = c.c[1] + P[1] - q[1];
      t.x = (t.x * t.w + x * f) / (t.w + f); t.z = (t.z * t.w + z * f) / (t.w + f); t.w += f; });
  }
  return bad;
}

// Außenmaße in u: h Höhe, l längere, b kürzere Seite der Grundfläche
function size(list) { if (!list.length) return { h: 0, l: 0, b: 0 }; const P = list.flatMap(q => corners(q)), span = i => { let a = Infinity, z = -Infinity; for (const p of P) { a = Math.min(a, p[i]); z = Math.max(z, p[i]); } return z - a; }, x = span(0), z = span(1); return { h: list.reduce((m, q) => Math.max(m, top(q)), 0), l: Math.max(x, z), b: Math.min(x, z) }; }

function Builder(max = 1200) {
  const list = [], labels = []; let s = -1;
  const B = {
    list, labels,
    step(t) { if (s >= 0 && !list.some(b => b.s === s)) { labels[s] = t; return B; } labels.push(t); s++; return B; },
    put(x, z, o = 'f', r = 0) { if (s < 0) B.step('Los geht’s'); if (list.length >= max) return B; const b = { x, z, o, r, s }; b.y = drop(list, b); list.push(b); return B; },
    // lokale Koordinaten (a entlang rot, b quer dazu)
    at(cx, cz, rot, a, b, o, r = 0) { const c = Math.cos(rot * RAD), q = Math.sin(rot * RAD); return B.put(cx + a * c - b * q, cz + a * q + b * c, o, rot + r); },
    crib({ x = 0, z = 0, layers = 6, n = 2, rot = 0, twist = 0, o = 'f', spread }) {
      const e = o === 'e' ? 7 : 6, w = spread || e;
      for (let i = 0; i < layers; i++) { B.step(`Kreuzlage ${i + 1} von ${layers}: ${n} Steine ${i % 2 ? 'quer' : 'längs'}`);
        for (let k = 0; k < n; k++) B.at(x, z, rot + i * twist + (i % 2 ? 90 : 0), 0, n > 1 ? -w + 2 * w * k / (n - 1) : 0, o); }
      return B; },
    ring({ x = 0, z = 0, n = 8, r = 0, layers = 6, grow = 0, bulge = 0, o = 'f', rot = 0, from = 0 }) {
      const half = o === 'e' ? 0.5 : 1.5, min = 7.55 / Math.tan(Math.PI / n) + half; r = Math.max(r, min);
      for (let i = 0; i < layers; i++) { const R = Math.max(min, r + grow * i + bulge * Math.sin(Math.PI * i / Math.max(1, layers - 1)));
        B.step(`Ring ${i + 1} von ${layers}: ${n} Steine, Lücken überdecken`);
        for (let k = 0; k < n; k++) { const a = rot + (k + ((i + from) % 2) / 2) * 360 / n; B.put(x + R * Math.cos(a * RAD), z + R * Math.sin(a * RAD), o, a + 90); } }
      return B; },
    rays({ x = 0, z = 0, n = 16, r = 20, rot = 0 }) { B.step(`${n} Steine strahlenförmig auflegen`);
      for (let k = 0; k < n; k++) { const a = rot + k * 360 / n; B.put(x + r * Math.cos(a * RAD), z + r * Math.sin(a * RAD), 'f', a); } return B; },
    wall({ x = 0, z = 0, rot = 0, length = 3, layers = 6, o = 'f' }) {
      for (let i = 0; i < layers; i++) { const n = length, v = i % 2 ? 2.5 : -2.5; B.step(`Mauer, Reihe ${i + 1} von ${layers}: ${n} ${n === 1 ? 'Stein' : 'Steine'}${i % 2 ? ', um ein Drittel versetzt' : ''}`);
        for (let k = 0; k < n; k++) B.at(x, z, rot, (k - (n - 1) / 2) * 15 + v, 0, o); }
      return B; },
    deck({ x = 0, z = 0, rot = 0, n = 5 }) { B.step(`Boden: ${n} Steine dicht nebeneinander`); for (let k = 0; k < n; k++) B.at(x, z, rot, 0, (k - (n - 1) / 2) * 3, 'f'); return B; },
    // Ständerbau: Stützen, Balken, Boden
    frame({ x = 0, z = 0, rot = 0, bays = 1, storeys = 1 }) {
      const L = bays * 15;
      for (let s = 0; s < storeys; s++) {
        B.step(`Etage ${s + 1}: ${2 * (bays + 1)} Stützen hochkant`);
        for (let k = 0; k <= bays; k++) for (const q of [-6, 6]) B.at(x, z, rot, k === 0 ? -L / 2 + 1.5 : k === bays ? L / 2 - 1.5 : -L / 2 + 15 * k, q, 'u');
        B.step(`Etage ${s + 1}: ${2 * bays} Balken über die Stützen`);
        for (let k = 0; k < bays; k++) for (const q of [-6, 6]) B.at(x, z, rot, -L / 2 + 7.5 + 15 * k, q, 'f');
        B.step(`Etage ${s + 1}: Boden aus ${bays * 5} Steinen`);
        for (let k = 0; k < bays * 5; k++) B.at(x, z, rot, -L / 2 + 1.5 + 3 * k, 0, 'f', 90);
      }
      return B; },
    roof({ x = 0, z = 0, rot = 0, length = 2 }) {
      for (let n = 5; n > 0; n--) { B.step(n > 1 ? `Dach: ${n} Reihen` : 'Dachfirst'); for (let q = 0; q < n; q++) for (let k = 0; k < length; k++) B.at(x, z, rot, (k - (length - 1) / 2) * 15, (q - (n - 1) / 2) * 3, 'f'); }
      return B; },
    // Steinzeile für Stufenpyramiden: Seitenlänge = m Steine
    plate({ x = 0, z = 0, m = 2, rows, rot = 0, o = 'f' }) { rows = rows || m * 2 + 1; const h = m * 7.5 - 1.5;
      B.step(`Lage mit ${rows} × ${m} Steinen${o === 'e' ? ' auf der Kante' : ''}`); for (let q = 0; q < rows; q++) for (let k = 0; k < m; k++) B.at(x, z, rot, (k - (m - 1) / 2) * 15, -h + 2 * h * q / (rows - 1), o); return B; },
    // Säulenring: Stützen im Kreis, darauf zwei versetzte Ringe je Etage
    arcade({ x = 0, z = 0, n = 10, storeys = 1, layers = 2 }) { const r = 7.55 / Math.tan(Math.PI / n) + 1.5, p = Math.hypot(r, 6.6);
      for (let s = 0; s < storeys; s++) { B.step(`Säulenring ${s + 1}: ${n} Stützen hochkant`); for (let k = 0; k < n; k++) { const a = k * 360 / n; B.put(x + p * Math.cos(a * RAD), z + p * Math.sin(a * RAD), "u", a + 90); } B.ring({ x, z, n, layers, from: 1 }); }
      return B; },
    // Tor: zwei Stützen und ein Sturz je Etage
    gate({ x = 0, z = 0, rot = 0, storeys = 1, w = 6 }) { for (let s = 0; s < storeys; s++) { B.step(`Tor ${s + 1}: zwei Stützen hochkant`); for (const a of [-w, w]) B.at(x, z, rot, a, 0, 'u'); B.step(`Tor ${s + 1}: Sturz auflegen`); B.at(x, z, rot, 0, 0, 'f'); } return B; },
    // Kreuzstapel, der nach oben enger wird
    taper({ x = 0, z = 0, rot = 0, layers = 8, from = 6, to = 2 }) { for (let i = 0; i < layers; i++) { const w = from + (to - from) * i / Math.max(1, layers - 1); B.step(`Kreuzlage ${i + 1} von ${layers}, Abstand ${(2 * w * .78).toFixed(1).replace('.', ',')} cm`); for (const q of [-w, w]) B.at(x, z, rot + i % 2 * 90, 0, q, 'f'); } return B; },
    pile({ x = 0, z = 0, rot = 0, n = 4, o = 'f' }) { B.step(`${n} Steine übereinander`); for (let i = 0; i < n; i++) B.put(x, z, o, rot); return B; },
    brick({ x = 0, z = 0, o = 'f', rot = 0 }) { return B.put(x, z, o, rot); }
  };
  return B;
}
const build = f => { const b = Builder(); f(b); return { bricks: b.list, labels: b.labels }; };

const pyramid = (b, m) => { let r = 0; for (let k = m; k > 0; k--) for (let i = 0; i < 3; i++) b.plate({ m: k, o: 'e', rot: (r++ % 2) * 90 }); };
const wendel = (b, n, a) => { for (let i = 0; i < n; i++) { if (i % 3 === 0) b.step(`Stufen ${i + 1} bis ${Math.min(n, i + 3)}: je ${a}° weiterdrehen`); b.put(1.2 * Math.cos(i * a * RAD), 1.2 * Math.sin(i * a * RAD), 'f', i * a); } };
const domino = (b, n, bend) => { let x = -n * 2.2, z = 0; for (let i = 0; i < n; i++) { if (i % 5 === 0) b.step(`Dominosteine ${i + 1} bis ${Math.min(n, i + 5)}`); const a = bend * Math.cos(i / n * Math.PI * 2); b.put(x, z, 'u', a + 90); x += 5 * Math.cos(a * RAD); z += 5 * Math.sin(a * RAD); } };
const sun = (b, floors) => { b.ring({ n: 8, layers: 2 }); for (let i = 0; i < floors; i++) { b.rays({ n: 16, r: 20 }); b.ring({ n: 8, layers: 2 }); } };
const castle = (b, h) => {
  for (const [x, z, t] of [[-22.5, -22.5, 'hinten links'], [22.5, -22.5, 'hinten rechts'], [-22.5, 22.5, 'vorne links'], [22.5, 22.5, 'vorne rechts']]) for (let i = 0; i < h; i++) {
    if (i % 4 === 0) b.step(`Turm ${t}, Lagen ${i + 1} bis ${Math.min(h, i + 4)}`); for (const q of [-6, 6]) b.at(x, z, i % 2 * 90, 0, q, 'f'); }
  for (let i = 0; i < 3; i++) { b.step(`Mauern auf der Kante, Reihe ${i + 1} von 3`); for (const k of [-7.5, 7.5]) { b.put(k, -22.5, 'e', 0); b.put(-22.5, k, 'e', 90); b.put(22.5, k, 'e', 90); } }
  b.step('Mauerkrone flach auflegen'); for (const k of [-7.5, 7.5]) { b.put(k, -22.5, 'f', 0); b.put(-22.5, k, 'f', 90); b.put(22.5, k, 'f', 90); }
  b.step('Tor: vier Pfosten'); for (const x of [-6, 6]) for (const z of [21, 24]) b.put(x, z, 'u', 0);
  b.step('Torbalken'); b.put(0, 21, 'f'); b.put(0, 24, 'f'); b.step('Zinnen über dem Tor'); for (const x of [-6, 0, 6]) b.put(x, 22.5, 'f', 90);
};
const giraffe = b => {
  b.step('Vier Beine hochkant'); for (const x of [-5.5, 5.5]) for (const z of [-1.7, 1.7]) b.put(x, z, 'u');
  b.step('Bauch: zwei Steine längs'); for (const z of [-1.7, 1.7]) b.put(0, z);
  b.step('Rücken: zwei Steine obendrauf'); for (const z of [-1.6, 1.6]) b.put(0, z);
  b.step('Hals: zwei Steine hochkant über den Vorderbeinen'); for (const z of [-1.3, 1.3]) b.put(5.5, z, 'u');
  b.step('Hals verbinden'); b.put(5.5, 0);
  b.step('Kopf leicht nach vorne schieben'); b.put(6.3, 0);
  b.step('Hörner: ein Stein quer'); b.put(5.6, 0, 'f', 90);
};

const RECIPES = [
  { id: 'kreuzturm', art: 'Turm', level: 1, name: 'Kreuzturm', text: 'Der Klassiker zum Warmwerden. Zwei Steine längs, zwei quer, und schon wächst er.', tip: 'Schau alle fünf Lagen von oben auf die Ecken. Kleine Fehler summieren sich mit der Höhe.', f: b => b.crib({ layers: 24 }) },
  { id: 'giraffe', art: 'Tier', level: 2, name: 'Giraffe', text: 'Dreizehn Steine genügen für ein Tier mit langem Hals.', tip: 'Den Hals genau über die Vorderbeine stellen. Die Giraffe steht schmal, also setz die oberen Steine von beiden Seiten zugleich ab.', f: giraffe },
  { id: 'wendel', art: 'Skulptur', level: 2, name: 'Wendeltreppe', text: 'Ein Stein pro Stufe, jeder ein Stück weitergedreht. Das Gewicht gleicht sich beim Drehen aus.', tip: 'Schieb jeden Stein nur etwa 1 cm aus der Mitte. Wer weiter hinausgeht, bringt den Stapel zum Kippen.', f: b => wendel(b, 36, 20) },
  { id: 'domino', art: 'Aktion', level: 2, name: 'Dominobahn', text: 'Dreißig Steine in einer Schlangenlinie, ein Schubs, fertig.', tip: 'Lass beim Aufbauen alle zehn Steine eine Lücke und schließe sie zuletzt. So fällt bei einem Missgeschick nur ein Stück.', f: b => domino(b, 30, 38) },
  { id: 'spiralturm', art: 'Turm', level: 2, name: 'Spiralturm', text: 'Ein Kreuzturm, der sich um die eigene Achse dreht.', tip: 'Dreh jede Lage nur wenige Grad. Zu viel auf einmal, und die Auflage an den Ecken wird zu klein.', f: b => b.crib({ layers: 36, twist: 4, spread: 5.2 }) },
  { id: 'pfahlhaus', art: 'Haus', level: 2, name: 'Pfahlhaus', text: 'Sechs Stützen, eine Decke und ein Satteldach aus fünf Lagen.', tip: 'Stell die Stützen auf eine feste Unterlage. Teppich lässt sie kippen.', f: b => b.frame({ bays: 2 }).roof({ length: 2 }) },
  { id: 'etagenturm', art: 'Turm', level: 3, name: 'Etagenturm', text: 'Fünf offene Stockwerke im Ständerbau, zusammen gut 66 cm hoch.', tip: 'Prüfe bei jeder Etage, ob die Stützen genau übereinander stehen. So läuft die Last gerade nach unten.', f: b => b.frame({ bays: 1, storeys: 5 }) },
  { id: 'aquaedukt', art: 'Brücke', level: 3, name: 'Aquädukt', text: 'Zwei Stockwerke, fünf Felder: eine Brücke, über die Autos fahren können.', tip: 'Zwei Balken teilen sich je eine Stütze. Lege sie Stirn an Stirn genau über die Mitte.', f: b => b.frame({ bays: 5, storeys: 2 }) },
  { id: 'rundturm', art: 'Turm', level: 2, name: 'Rundturm', text: 'Acht Steine im Kreis, jede Lage um eine halbe Steinlänge versetzt.', tip: 'Zeichne den ersten Kreis mit Schnur und Stift vor. Ist er rund, wird der ganze Turm rund.', f: b => b.ring({ n: 8, layers: 16 }) },
  { id: 'pyramide', art: 'Skulptur', level: 2, name: 'Stufenpyramide', text: 'Drei Stufen aus Gitterlagen, alle Steine auf der Kante. Sehr stabil und gut zu zweit zu bauen.', tip: 'Die unterste Lage bestimmt alles. Miss ihre beiden Diagonalen, sie sollten gleich lang sein.', f: b => pyramid(b, 3) },
  { id: 'sonnenturm', art: 'Turm', level: 3, name: 'Sonnenturm', text: 'Zwischen den Ringen ragen strahlenförmig Balkone heraus.', tip: 'Schieb die Strahlen gleich weit nach innen und außen, dann liegen sie von allein im Gleichgewicht.', f: b => sun(b, 4) },
  { id: 'vase', art: 'Skulptur', level: 3, name: 'Vase', text: 'Ein Ringbau, der sich nach außen wölbt und oben wieder schließt.', tip: 'Verschiebe jede Lage nur um wenige Millimeter. Die Form entsteht erst über viele Lagen.', f: b => b.ring({ n: 10, r: 24.8, layers: 20, bulge: 3 }) },
  { id: 'burg', art: 'Haus', level: 3, name: 'Burg', text: 'Vier Türme, drei Mauern und ein Tor. Danach kannst du sie bevölkern.', tip: 'Bau zuerst die Türme. Die Mauern auf der Kante sind schmal, die Krone darauf hält sie zusammen.', f: b => castle(b, 14) }
];
const TECH = [
  { id: 't-lagen', name: 'Drei Lagen', text: 'Flach, auf der Kante, hochkant. Drei Dicken sind eine Breite, fünf Breiten eine Länge. Deshalb decken fünf flache Steine nebeneinander genau eine Steinlänge ab.', tip: 'Hochkant trägt am meisten, kippt aber am leichtesten.', f: b => { b.step('Flach: 8 mm hoch'); b.put(0, -6); b.step('Auf der Kante: 23 mm hoch'); b.put(0, 0, 'e'); b.step('Hochkant: 117 mm hoch'); b.put(0, 6, 'u'); } },
  { id: 't-kreuz', name: 'Kreuzstapel', text: 'Jede Lage liegt quer zur vorigen. Vier Auflagepunkte an den Ecken tragen erstaunlich viel und brauchen wenig Steine.', tip: 'Rück die Steine etwas von der Kante nach innen.', f: b => b.crib({ layers: 6 }) },
  { id: 't-verband', name: 'Mauerverband', text: 'Jeder Stein überdeckt die Fuge darunter. So verteilt sich die Last, und die Mauer reißt nicht auf.', tip: 'Baue lange Mauern mit Ecken oder Kurven. Gerade und einreihig kippen sie leicht.', f: b => b.wall({ length: 3, layers: 7 }) },
  { id: 't-staender', name: 'Ständerbau', text: 'Stützen, Balken, Boden. Damit gewinnst du mit wenigen Steinen schnell Höhe und Innenraum.', tip: 'Erst beide Stützen, dann sofort den Balken darüber: allein stehen sie wacklig.', f: b => b.frame({ bays: 1, storeys: 1 }) },
  { id: 't-ueberhang', name: 'Überhang', text: 'Schieb jeden Stein ein Stück über den unteren hinaus: oben weit, unten wenig. So ragt der Stapel fast eine Steinlänge frei heraus.', tip: 'Von oben gezählt darfst du höchstens 1/2, 1/4, 1/6, 1/8 einer Länge schieben. Hier sind es 80 Prozent davon.', f: b => { const n = 7; let x = 0; for (let i = 0; i < n; i++) { b.step(i ? `Stein ${i + 1}: ${(7.5 / (n - i) * .8 * 7.8).toFixed(0)} mm hinausschieben` : 'Erster Stein, genau an die Tischkante'); b.put(x, 0); x += 7.5 / (n - i - 1 || 1) * .8; } } },
  { id: 't-ring', name: 'Ringverband', text: 'Der Mauerverband im Kreis. Jeder Stein liegt auf zwei Nachbarn, und der Ring stützt sich in alle Richtungen selbst.', tip: 'Je mehr Steine im Ring, desto glatter die Rundung und desto größer der Turm.', f: b => b.ring({ n: 8, layers: 4 }) }
];

// Ideen-Würfel: zufällige Rezepte, passend zum Vorrat und statisch geprüft
const pick = (a, r) => a[Math.floor(r() * a.length)], rnd = (a, b, r) => a + Math.floor(r() * (b - a + 1));
const IDEAS = [
  { art: 'Turm', make: r => { const t = pick([2, 3, 4, 5], r), n = pick([2, 2, 3], r), l = rnd(16, 48, r); return ['Gedrehter Turm', `Kreuzstapel mit ${n} Steinen je Lage, jede Lage ${t}° weitergedreht.`, b => b.crib({ layers: l, n, twist: t, spread: 5.2 })]; } },
  { art: 'Turm', make: r => { const n = rnd(8, 14, r), l = rnd(6, 26, r), c = r() < .5; return [c ? 'Wehrturm mit Strahlenkranz' : 'Runder Turm', `${n} Steine pro Ring${c ? ', oben ein Kranz aus Strahlen' : ''}.`, b => { b.ring({ n, layers: l }); if (c) { const R = 7.55 / Math.tan(Math.PI / n) + 1.5; b.rays({ n: 2 * n, r: R + .3 }); b.ring({ n, layers: 2 }); } }]; } },
  { art: 'Turm', make: r => { const a = rnd(1, 5, r), k = rnd(2, 12, r); return ['Aussichtsturm', `${a} offene Etagen, darauf ein Kreuzstapel.`, b => b.frame({ storeys: a }).crib({ layers: k })]; } },
  { art: 'Skulptur', make: r => { const n = rnd(9, 13, r), l = rnd(12, 24, r), g = rnd(15, 32, r) / 10; return ['Bauchige Vase', `${n} Steine pro Ring, in der Mitte ${(g * .78).toFixed(1).replace('.', ',')} cm weiter als am Rand.`, b => b.ring({ n, layers: l, bulge: g })]; } },
  { art: 'Skulptur', make: r => { const a = pick([12, 15, 20, 24, 30], r), n = rnd(24, 60, r); return ['Helix', `${n} Stufen, jede ${a}° weiter.`, b => wendel(b, n, a)]; } },
  { art: 'Skulptur', make: r => { const m = rnd(2, 4, r); return ['Tempelpyramide', `${m} Stufen, obendrauf ein kleiner Turm.`, b => { pyramid(b, m); b.crib({ layers: rnd(2, 8, r) }); }]; } },
  { art: 'Brücke', make: r => { const y = rnd(2, 7, r), s = rnd(1, 3, r); return [s > 1 ? 'Hohes Viadukt' : 'Lange Brücke', `${y} Felder, ${s === 1 ? 'eine Ebene' : s + ' Ebenen'}. Fahrbahn ${Math.round(y * 11.7)} cm lang.`, b => b.frame({ bays: y, storeys: s })]; } },
  { art: 'Brücke', make: r => { const y = rnd(2, 5, r), h = rnd(4, 14, r); return ['Brücke mit Tortürmen', `${y} Felder, an beiden Enden ein Turm.`, b => { b.frame({ bays: y }); const x = y * 7.5 - 7.5; b.crib({ x: -x, layers: h }); b.crib({ x, layers: h }); }]; } },
  { art: 'Haus', make: r => { const y = rnd(1, 4, r), s = rnd(1, 3, r); return [s > 1 ? 'Stadthaus' : 'Langhaus', `${s === 1 ? 'Ein Geschoss' : s + ' Geschosse'}, ${y} Felder breit, mit Satteldach.`, b => b.frame({ bays: y, storeys: s }).roof({ length: y })]; } },
  { art: 'Haus', make: r => { const h = rnd(6, 20, r); return ['Kleine Festung', `Vier Türme mit je ${h} Lagen, verbunden durch Mauern.`, b => castle(b, h)]; } }
];
function idea(max, art, rand = Math.random, min = 0) {
  const t0 = Date.now();
  const pool = IDEAS.filter(i => !art || i.art === art); let best = null;
  for (let t = 0; t < 400 && (t < 20 || Date.now() - t0 < 900); t++) {
    const [name, text, f] = pick(pool, rand).make(rand), m = build(f), n = m.bricks.length;
    if (n > max || n < min || check(m.bricks, .12, false).length) continue;
    const c = { name, text, tip: 'Fang klein an: Wenn die ersten drei Lagen genau sitzen, wird der Rest leicht.', ...m };
    if (n >= max * .45) return c;
    if (!best || n > best.bricks.length) best = c;
    if (t > 60) break;
  }
  return best;
}
// Bauplan aus Bauteilen (von Claude) sicher in Steine übersetzen
function fromParts(parts, max = 400) {
  const b = Builder(max), num = (v, d, lo, hi) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d, int = (...a) => Math.round(num(...a));
  const o = v => 'feu'.includes(v) && v ? v : 'f';
  for (const p of (Array.isArray(parts) ? parts : []).slice(0, 400)) {
    if (!p || typeof p !== 'object') continue;
    const c = { x: num(p.x, 0, -90, 90), z: num(p.z, 0, -90, 90), rot: num(p.rot, 0, -360, 360) };
    if (p.op === 'crib') b.crib({ ...c, layers: int(p.layers, 4, 1, 60), n: int(p.n, 2, 2, 5), twist: num(p.twist, 0, -10, 10) });
    else if (p.op === 'ring') b.ring({ ...c, n: int(p.n, 8, 6, 24), r: num(p.r, 0, 0, 80), layers: int(p.layers, 4, 1, 40), grow: num(p.grow, 0, -1, 1), bulge: num(p.bulge, 0, 0, 6), o: p.o === 'e' ? 'e' : 'f' });
    else if (p.op === 'rays') b.rays({ ...c, n: int(p.n, 16, 4, 48), r: num(p.r, 20, 0, 80) });
    else if (p.op === 'wall') b.wall({ ...c, length: int(p.length, 3, 1, 10), layers: int(p.layers, 4, 1, 40), o: p.o === 'e' ? 'e' : 'f' });
    else if (p.op === 'frame') b.frame({ ...c, bays: int(p.bays, 1, 1, 8), storeys: int(p.storeys, 1, 1, 8) });
    else if (p.op === 'deck') b.deck({ ...c, n: int(p.n, 5, 1, 30) });
    else if (p.op === 'roof') b.roof({ ...c, length: int(p.length, 1, 1, 8) });
    else if (p.op === 'gate') b.gate({ ...c, storeys: int(p.storeys, 1, 1, 6) });
    else if (p.op === 'taper') b.taper({ ...c, layers: int(p.layers, 8, 1, 40), from: num(p.from, 6, 1.6, 6), to: num(p.to, 2, 1.6, 6) });
    else if (p.op === 'brick') { b.step(p.label ? String(p.label).slice(0, 90) : 'Einzelne Steine setzen'); b.brick({ ...c, o: o(p.o) }); }
  }
  // aufeinanderfolgende gleichnamige Schritte zusammenfassen
  const labels = [], map = []; b.labels.forEach((l, i) => { if (labels[labels.length - 1] !== l) labels.push(l); map[i] = labels.length - 1; });
  b.list.forEach(q => q.s = map[q.s]);
  return { bricks: b.list, labels };
}
root.K = { DIM, REAL, TILT, RAD, size, corners, overlap, top, drop, check, build, Builder, RECIPES, TECH, IDEAS, idea, fromParts };
})(typeof module === 'object' ? module.exports : window);
