{
const $ = i => document.getElementById(i), all = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ls = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
let toastT; const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, 3200); };
const cm = u => (u * .78).toFixed(u * .78 < 10 ? 1 : 0).replace('.', ',') + ' cm';
const dims = (h, l, b) => `${cm(h)} hoch, ${cm(l)} lang, ${cm(b)} breit`, dimsOf = L => { const q = K.size(L); return dims(q.h, q.l, q.b); };
const heightOf = b => b.reduce((m, q) => Math.max(m, K.top(q)), 0);
const newId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);

// ---------- 3D ----------
const V = (() => {
  let R; try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return null; }
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputEncoding = THREE.sRGBEncoding;
  const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(28, 1, 1, 3000), MAX = 1210;
  S.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, .72));
  const sun = new THREE.DirectionalLight(0xfff2dd, .78); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; S.add(sun, sun.target);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.ShadowMaterial({ opacity: .3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);
  const box = new THREE.BoxGeometry(1, 1, 1), inst = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial(), MAX);
  inst.castShadow = inst.receiveShadow = true; inst.frustumCulled = false; S.add(inst);
  const edgePos = new Float32Array(MAX * 72), eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(edgePos, 3));
  const edges = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x7a4d1c, transparent: true, opacity: .5 })); edges.frustumCulled = false; S.add(edges);
  const ghost = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ transparent: true, opacity: .8 })); ghost.visible = false; S.add(ghost);
  const unit = new THREE.EdgesGeometry(box).attributes.position.array, M = new THREE.Object3D(), v = new THREE.Vector3(), col = new THREE.Color();
  const place = (o, b) => { const [l, w, h] = K.REAL[b.o]; o.position.set(b.x, b.y + K.DIM[b.o][2] / 2, b.z); o.rotation.set(0, -b.r * K.RAD, K.TILT[b.o] || 0); o.scale.set(l - .06, h - .04, w - .06); o.updateMatrix(); };
  let yaw = .6, pitch = .42, dist = 90, mid = new THREE.Vector3(), host = null, tap = null, dirty = false;
  const tone = i => [0xf3d29b, 0xeec688, 0xf6dbab, 0xe9be7e][(i * 7) % 4];
  function set(list, step = Infinity, bad = []) {
    let n = 0; const B = new Set(bad);
    list.forEach((b, i) => { if (b.s > step || n >= MAX) return; place(M, b); inst.setMatrixAt(n, M.matrix); col.setHex(B.has(i) ? 0x4a2399 : b.s === step ? 0xd6336c : tone(i)).convertSRGBToLinear(); inst.setColorAt(n, col);
      for (let k = 0; k < 24; k++) { v.fromArray(unit, k * 3).applyMatrix4(M.matrix).toArray(edgePos, n * 72 + k * 3); } n++; });
    inst.count = n; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    eg.setDrawRange(0, n * 24); eg.attributes.position.needsUpdate = true; draw();
  }
  // Einsturz: Lage aus der Simulation übernehmen
  const ballM = [0, 1, 2, 3, 4, 5, 6, 7].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshLambertMaterial({ color: new THREE.Color(0xc2255c).convertSRGBToLinear() })); m.castShadow = true; m.visible = false; S.add(m); return m; });
  function pose(list, sim) {
    list.forEach((b, i) => { const q = sim.pose(i), [l, w, h] = K.REAL[b.o]; if (q) { M.position.copy(q.p); M.quaternion.copy(q.q); M.scale.set(l - .06, h - .04, w - .06); } else M.scale.set(0, 0, 0); M.updateMatrix(); inst.setMatrixAt(i, M.matrix); for (let k = 0; k < 24; k++) v.fromArray(unit, k * 3).applyMatrix4(M.matrix).toArray(edgePos, i * 72 + k * 3); });
    inst.instanceMatrix.needsUpdate = eg.attributes.position.needsUpdate = true; const B = sim.balls.slice(-8); ballM.forEach((m, i) => { m.visible = !!B[i]; if (B[i]) { const p = sim.ballPose(B[i]); m.position.copy(p); m.scale.setScalar(p.r); } }); draw(); }
  function fit(list, asp) {
    const b3 = new THREE.Box3(); if (!list.length) b3.set(new THREE.Vector3(-12, 0, -12), new THREE.Vector3(12, 10, 12));
    list.forEach(b => { K.corners(b).forEach(([x, z]) => { b3.expandByPoint(v.set(x, b.y, z)); b3.expandByPoint(v.set(x, K.top(b), z)); }); });
    b3.getCenter(mid); const r = b3.getSize(v).length() / 2; dist = r / Math.sin(14 * K.RAD) / Math.min(1, asp) * 1.04;
    sun.position.set(mid.x + r * 1.1, mid.y + r * 2.2, mid.z + r * 1.4); sun.target.position.copy(mid); sun.target.updateMatrixWorld();
    const c = sun.shadow.camera; c.left = c.bottom = -r * 1.5; c.right = c.top = r * 1.5; c.near = .1; c.far = r * 6; c.updateProjectionMatrix();
  }
  function cam() { C.position.set(mid.x + dist * Math.cos(pitch) * Math.sin(yaw), mid.y + dist * Math.sin(pitch), mid.z + dist * Math.cos(pitch) * Math.cos(yaw)); C.lookAt(mid); C.far = dist * 6; C.near = dist / 60; C.updateProjectionMatrix(); C.updateMatrixWorld(); }
  function render() { cam(); R.render(S, C); }
  function draw() { if (dirty) return; dirty = true; requestAnimationFrame(() => { dirty = false; if (host) render(); }); }
  function size() { if (!host) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setPixelRatio(Math.min(2, devicePixelRatio)); R.setSize(w, h, false); C.aspect = w / h; draw(); }
  const watch = new ResizeObserver(size);
  function mount(el, list, onTap) { ballM.forEach(m => m.visible = false); if (host) watch.unobserve(host); host = el; tap = onTap || null; ghost.visible = false; el.prepend(R.domElement); watch.observe(el); look(list, .42); size(); fit(list, el.clientWidth / Math.max(1, el.clientHeight)); draw(); }
  // flach gelegte Bilder von oben zeigen
  function look(list, p) { const flat = list.length > 1 && list.every(b => b.o === 'f' && b.y === 0); yaw = flat ? 0 : .6; pitch = flat ? 1.45 : p; }
  function thumb(list) {
    const keep = [yaw, pitch, dist, mid.clone(), ghost.visible]; ghost.visible = false; look(list, .36);
    const old = host; host = null; fit(list, 1); set(list); R.setPixelRatio(1); R.setSize(400, 400, false); C.aspect = 1; render(); const u = R.domElement.toDataURL('image/png');
    [yaw, pitch, dist] = keep; mid.copy(keep[3]); ghost.visible = keep[4]; host = old; return u;
  }
  const P = new Map(); let moved = 0, gap = 0; const cv = R.domElement;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; gap = 0; });
  cv.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (P.size === 1) { if (moved < 6) return; yaw -= dx * .009; pitch = Math.min(1.5, Math.max(.03, pitch + dy * .007)); }
    else { moved = 99; const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) dist = Math.min(1200, Math.max(20, dist * gap / g)); gap = g; } draw(); });
  const up = e => { if (!P.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && moved < 6 && tap && !P.size) {
    const r = cv.getBoundingClientRect(), ray = new THREE.Raycaster(); cam(); ray.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, C);
    const hit = ray.intersectObjects(inst.count ? [inst, floor] : [floor])[0]; if (hit) tap(hit.point.x, hit.point.z, { p: hit.point.clone(), i: hit.object === inst ? hit.instanceId : -1, cam: C.position.clone(), far: C.position.distanceTo(mid) }); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); dist = Math.min(1200, Math.max(20, dist * Math.exp(e.deltaY * .001))); draw(); }, { passive: false });
  return { set, mount, thumb, size, pose, noBalls() { ballM.forEach(m => m.visible = false); }, get yaw() { return yaw; }, ghost(b, ok) { ghost.visible = !!b; if (b) { place(ghost, b); ghost.material.color.setHex(ok ? 0xd6336c : 0x4a2399).convertSRGBToLinear(); } draw(); }, refit(list) { fit(list, host.clientWidth / host.clientHeight); draw(); } };
})();
if (!V) toast('3D wird auf diesem Gerät nicht unterstützt.');
const mount = (el, list, tap) => V?.mount(el, list, tap), show = (...a) => V?.set(...a);

// ---------- Speicher: privat bei Claude, sonst lokal auf dem Gerät ----------
const Store = (async () => {
  const [db, user] = await Promise.all([use('db'), use('user')]), uid = db && await user?.id?.();
  if (db && uid) {
    const col = 'data/users/' + uid, assets = await use('assets');
    return { cloud: true, photos: !!assets,
      watch: f => { let t = setTimeout(() => f(null), 10000); db.collection(col).onSnapshot(s => { clearTimeout(t); f(s.docs.map(d => ({ ...d.data(), id: d.id }))); }, () => { clearTimeout(t); f(null); }); },
      save: o => db.doc(col + '/' + o.id).set(o), del: id => db.doc(col + '/' + id).delete(),
      photo: async b => (await assets.upload(b)).id, src: p => '/_blob/' + p, drop: p => assets?.delete(p) };
  }
  let cb = () => {}; const open = new Promise((ok, no) => { const r = indexedDB.open('kapla', 1); r.onupgradeneeded = () => r.result.createObjectStore('b', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (m, f) => { const d = await open; return new Promise((ok, no) => { const t = d.transaction('b', m), q = f(t.objectStore('b')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
  let hold = null; const push = async () => { if (!hold) { const L = await tx('readonly', s => s.getAll()); hold ||= new Map(L.map(o => [o.id, o])); } cb([...hold.values()]); }; // Fotos nicht bei jedem Speichern neu lesen
  navigator.storage?.persist?.().catch(() => {});
  return { cloud: false, photos: true, watch: f => { cb = f; push().catch(() => f(null)); }, save: async o => { await tx('readwrite', s => s.put(o)); hold?.set(o.id, o); await push(); }, del: async id => { await tx('readwrite', s => s.delete(id)); hold?.delete(id); await push(); },
    photo: b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); }), src: p => p, drop: async () => {} };
})();
let mine = [], scores = [], ownCh = [], queue = Promise.resolve(), src = p => p;
const persist = o => { const c = JSON.parse(JSON.stringify(o)); return queue = queue.catch(() => {}).then(async () => (await Store).save(c)).catch(e => { toast('Speichern hat nicht geklappt. Bitte noch einmal versuchen.'); throw e; }); };
const unpack = o => { try { const p = JSON.parse(o.data); return { bricks: p.b.map(([x, z, o, r, s, y]) => ({ x, z, o, r, s, y })), labels: p.l }; } catch { return { bricks: [], labels: [] }; } };
const r3 = n => Math.round(n * 1000) / 1000;
const pack = m => JSON.stringify({ b: m.bricks.map(b => [r3(b.x), r3(b.z), b.o, r3(b.r), b.s, r3(b.y)]), l: m.labels });
async function add(m, more = {}) { const o = { id: newId(), name: m.name || 'Mein Bau', text: m.text || '', tip: m.tip || '', note: '', done: false, photo: '', t: Date.now(), data: pack(m), ...more }; await persist(o); if (!mine.some(q => q.id === o.id)) mine.unshift(o); return o; }
async function shrink(file, max = 1280) {
  const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Bild')), 'image/jpeg', .82)); } finally { URL.revokeObjectURL(u); }
}

// ---------- Galerie ----------
const lazy = r => { let m; const get = () => m ||= K.build(r.f), n = K.N[r.id]; return { ...r, n, level: r.level || (n < 45 ? 1 : n < 130 ? 2 : 3), get bricks() { return get().bricks; }, get labels() { return get().labels; } }; };
const guides = [...K.RECIPES, ...K.CATALOG].map(lazy), techs = K.TECH.map(lazy), byId = new Map([...guides, ...techs].map(g => [g.id, g])), thumbs = {};
const LV = ['', 'leicht', 'mittel', 'aufwendig'], ARTS = ['Turm', 'Brücke', 'Haus', 'Burg', 'Weltwunder', 'Tier', 'Skulptur', 'Ding', 'Bild', 'Buchstabe', 'Aktion'], MANY = { Turm: 'Türme', Brücke: 'Brücken', Haus: 'Häuser', Burg: 'Burgen', Weltwunder: 'Berühmtes', Tier: 'Tiere', Skulptur: 'Skulpturen', Ding: 'Dinge', Bild: 'Legebilder', Buchstabe: 'Buchstaben', Aktion: 'Aktion' };
let art = '', stock = Math.max(50, Math.min(1000, Math.round((+ls.get('kapla-stock', 1000) || 1000) / 10) * 10)), low = Math.max(0, Math.min(stock - 50, +ls.get('kapla-min', 0) || 0)), shown = 24;
const card = (m, sub, pic, s) => `<button class="card" data-id="${esc(m.id)}"><span class="pic">${pic || (thumbs[m.id] ? `<img src="${thumbs[m.id]}" alt="">` : '')}</span><span><h3>${esc(m.name)}</h3><small class="soft">${esc(sub)}${s ? `<br>${dims(...s).replaceAll(', ', '<br>')}` : ''}</small></span></button>`;
const chips = (el, L, get, set) => { el.innerHTML = ['', ...L].map(a => `<button data-a="${a}" aria-pressed="${a === get()}">${a ? MANY[a] : 'Alle'}</button>`).join(''); el.onclick = e => { const b = e.target.closest('button'); if (!b) return; set(b.dataset.a); all('button', el).forEach(q => q.setAttribute('aria-pressed', q === b)); }; };
const count = n => n + (n === 1 ? ' Stein' : ' Steine');
// Vorschaubilder erst rendern, wenn die Karte in Sicht kommt
const want = []; let pumping = false;
const seen = new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting) { seen.unobserve(e.target); want.push(e.target.dataset.id); } pump(); }, { rootMargin: '300px' });
function pump() { if (pumping || !want.length || !V) return; pumping = true; setTimeout(() => { pumping = false; if (cur || E || tab === 'ideen') { setTimeout(pump, 500); return; } const id = want.shift(); draw1(id); pump(); }, 12); }
function draw1(id) { const g = byId.get(id); if (!V || !g) return; thumbs[id] ||= V.thumb(g.bricks); all(`.card[data-id="${id}"] .pic`).forEach(p => { if (!p.firstChild) p.innerHTML = `<img src="${thumbs[id]}" alt="">`; }); }
const watchCards = el => all('.card', el).forEach(c => thumbs[c.dataset.id] || seen.observe(c));
const norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function gallery() {
  const q = norm($('find').value.trim());
  const L = guides.filter(g => (!art || g.art === art) && g.n >= low && g.n <= stock && (!q || norm(`${g.name} ${g.text} ${MANY[g.art]} ${g.art}`).includes(q)));
  $('guides').innerHTML = L.slice(0, shown).map(g => card(g, `${count(g.n)}, ${LV[g.level]}`, '', K.S[g.id])).join('');
  $('hits').textContent = L.length ? `${L.length} ${L.length === 1 ? 'Bauwerk' : 'Bauwerke'}` : 'Nichts gefunden. Versuch ein anderes Wort oder zieh den Regler weiter auf.'; $('more').hidden = L.length <= shown; watchCards($('guides'));
  $('fit').textContent = `Passt zu ${guides.filter(g => g.n >= low && g.n <= stock).length} von ${guides.length} Bauwerken.`;
}
const day = new Date(), hero = () => { const L = guides.filter(g => g.n >= low && g.n <= stock && /Welt|Tier|Burg|Haus|Skulptur|Ding/.test(g.art)); return L.length ? L[Math.floor((day - new Date(day.getFullYear(), 0, 0)) / 864e5) * 37 % L.length] : guides[1]; };
function heroDraw() { const h = hero(); draw1(h.id); $('heroText').textContent = `Heute: ${h.name}. ${h.text}`; $('heroPic').innerHTML = thumbs[h.id] ? `<img src="${thumbs[h.id]}" alt="${esc(h.name)} aus Holzplättchen">` : ''; }
$('heroGo').onclick = $('heroPic').onclick = () => openModel(hero());
let stockT; const GAP = 50;
function rangeDraw() { $('low').value = low; $('stock').value = stock; $('dual').style.setProperty('--a', low / 1000); $('dual').style.setProperty('--b', stock / 1000); $('low').style.zIndex = low > 500 ? 2 : 1; $('rOut').textContent = `${low} bis ${stock} Steine`; }
$('low').oninput = $('stock').oninput = e => { const v = +e.target.value; if (e.target.id === 'low') low = Math.min(v, stock - GAP); else stock = Math.max(v, low + GAP); rangeDraw(); clearTimeout(stockT); stockT = setTimeout(() => { ls.set('kapla-stock', stock); ls.set('kapla-min', low); shown = 24; gallery(); heroDraw(); now = null; }, 200); }; rangeDraw();
const again = () => { shown = 24; gallery(); }; $('find').oninput = again; $('more').onclick = () => { shown += 24; gallery(); };
chips($('filter'), ARTS, () => art, a => { art = a; again(); });
for (const i of ['guides', 'tech']) $(i).onclick = e => { const c = e.target.closest('.card'); if (c) openModel(byId.get(c.dataset.id)); };
function mineDraw() {
  $('none').hidden = mine.length > 0; $('exp').disabled = !mine.length && !scores.length && !ownCh.length && !progs.size && !tags.length;
  bookDraw(); $('mine').innerHTML = mine.map(o => { const m = unpack(o); if (V && m.bricks.length && !o.photo) { const k = o.id + o.data.length; o.th = thumbs[k] ||= V.thumb(m.bricks); }
    return card(o, (m.bricks.length ? count(m.bricks.length) : 'Nur Foto') + (o.done ? ', gebaut' : ''), o.photo ? `<img class="ph" src="${esc(src(o.photo))}" alt="">` : o.th ? `<img src="${o.th}" alt="">` : ''); }).join('');
  V?.size(); if (cur) { if (!sim) stepTo(step, cur.whole, lev); } else if (tab === 'ideen' && now && $('editor').hidden) show(now.bricks);
}
$('mine').onclick = e => { const c = e.target.closest('.card'), o = c && mine.find(q => q.id === c.dataset.id); if (o) openOwn(o); };

// ---------- Tabs ----------
let tab = 'entdecken', now = null, idKind = '';
function go(t, push = true) { if (!$('v-' + t)) t = 'entdecken'; tab = t; for (const b of all('nav button')) { $('v-' + b.dataset.tab).hidden = b.dataset.tab !== t; b.toggleAttribute('aria-current', false); if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); }
  if (push) { scrollTo(0, 0); if (location.hash !== '#' + t) try { history.replaceState(null, '', '#' + t); } catch {} }
  if (t === 'ideen') { if (!now) roll(); else ideaShow(); } if (t === 'challenges') chalList(); }
all('nav button').forEach(b => b.onclick = () => go(b.dataset.tab));
addEventListener('hashchange', () => go(location.hash.slice(1)));

// ---------- Ideen ----------
function ideaShow() { if (!now) return; $('ideaName').textContent = now.name; $('ideaText').textContent = `${now.text} ${count(now.bricks.length)}, ${dimsOf(now.bricks)}.`; mount($('ideaStage'), now.bricks); show(now.bricks); }
function roll() { let n = K.idea(stock, idKind, Math.random, low); if (!n) { const L = guides.filter(g => g !== now && g.n >= low && g.n <= stock && (idKind ? g.art === idKind : true)); n = L[Math.floor(Math.random() * L.length)]; } if (!n) { now = null; $('ideaName').textContent = 'In diesem Bereich fällt mir nichts ein'; $('ideaText').textContent = 'Wähle eine andere Bauart oder zieh den Regler unter „Bauen“ weiter auf.'; show([]); $('ideaOpen').disabled = true; return; } $('ideaOpen').disabled = false; now = n; ideaShow(); }
$('roll').onclick = roll; chips($('kind'), ['Turm', 'Brücke', 'Haus', 'Skulptur'], () => idKind, a => { idKind = a; roll(); }); $('ideaOpen').onclick = () => now && openModel(now);
$('nameF').onsubmit = e => { e.preventDefault(); const m = K.word($('word').value); if (!m) return toast('Gib mindestens einen Buchstaben oder eine Zahl ein.'); openModel(m); if (m.bricks.length > stock) toast(`Dafür brauchst du ${m.bricks.length - stock} Steine mehr, als du hast.`); };

// ---------- Claude: Bauplan aus Text oder Foto ----------
const SPEC = `Du planst Bauten aus KAPLA-Holzplättchen. Einheit u = 7,8 mm. Jeder Stein misst 15 x 3 x 1 u. Lage: "f" flach (Höhe 1), "e" auf der langen Kante (Höhe 3), "u" hochkant (Höhe 15).
Koordinaten: x nach rechts, z zum Betrachter, Mitte 0,0. Höhe gibst du NIE an: jeder Stein fällt senkrecht auf das, was bereits an dieser Stelle liegt. Die Reihenfolge der Teile ist also die Baureihenfolge, von unten nach oben.
Bauteile (rot in Grad, x und z sind der Mittelpunkt):
{"op":"crib","x":0,"z":0,"layers":8,"n":2,"twist":0,"rot":0} Kreuzstapel, Grundfläche 15x15, n Steine je Lage, Höhe = layers
{"op":"ring","x":0,"z":0,"n":8,"layers":6,"grow":0,"bulge":0} Ringmauer, Radius ergibt sich aus n: 8→20, 10→25, 12→30; Höhe = layers; grow = Radiuszunahme je Lage (höchstens 0.4)
{"op":"rays","x":0,"z":0,"n":16,"r":20} flache Steine strahlenförmig auf einen Ring mit n/2 Steinen und gleichem Radius
{"op":"wall","x":0,"z":0,"rot":0,"length":3,"layers":6,"o":"f"} gerade Mauer entlang x, length in Steinlängen
{"op":"frame","x":0,"z":0,"rot":0,"bays":2,"storeys":1} Ständerbau: Stützen, Balken, Boden; bays*15 lang, 15 tief, 17 hoch je Etage; auch als Brücke
{"op":"deck","x":0,"z":0,"rot":0,"n":5} n flache Steine nebeneinander, Steine längs x, Breite 3n entlang z
{"op":"roof","x":0,"z":0,"rot":0,"length":2} Satteldach, length*15 lang, 15 tief, braucht darunter einen durchgehenden Boden
{"op":"gate","x":0,"z":0,"rot":0,"storeys":1} zwei Stützen mit Sturz, 15 breit, 16 hoch je Etage
{"op":"taper","x":0,"z":0,"layers":10,"from":6,"to":2} Kreuzstapel, der nach oben enger wird
{"op":"brick","x":0,"z":0,"o":"f","rot":0,"label":"kurze Anweisung"} einzelner Stein für Details und Figuren
Statik: Jeder Stein muss mit seinem Schwerpunkt über seiner Auflage liegen. Lücken höchstens 12 u überspannen, beide Enden auflegen, Auflagen gleich hoch. Hochkant-Stützen paarweise. Bauteile am Boden dürfen sich nicht überschneiden, sonst landet eines auf dem anderen.
Schreibe alle Texte auf Deutsch, kurz und konkret.`;
const FORM = `Antworte nur mit JSON: {"name":"höchstens 4 Wörter","text":"1-2 Sätze zum Bau","tip":"ein konkreter Bautipp","parts":[...]}`;
let sample = null; const why = e => ({ not_granted: 'Claude wurde für diese App nicht freigegeben.', rate_limited: 'Gerade sind zu viele Anfragen unterwegs oder dein Claude-Limit ist erreicht. Versuch es später noch einmal.', session_expired: 'Bitte melde dich neu bei Claude an.', image_rejected: 'Dieses Bild ließ sich nicht lesen. Nimm bitte ein anderes Foto.', refused: 'Dazu konnte Claude keinen Plan erstellen. Formuliere es anders oder nimm ein anderes Foto.', invalid_json: 'Der Plan kam unvollständig an. Versuch es noch einmal.' }[e?.code] || 'Die Verbindung hat nicht geklappt. Versuch es noch einmal.');
const toModel = (r, max) => { const m = K.fromParts(r?.parts, max); return { name: String(r?.name || 'Neuer Entwurf').slice(0, 80), text: String(r?.text || '').slice(0, 600), tip: String(r?.tip || '').slice(0, 400), ...m, parts: r?.parts, ai: true }; };
async function busy(btn, out, f) { btn.disabled = true; const t0 = Date.now(), tick = () => out.textContent = `Claude arbeitet daran. ${Math.round((Date.now() - t0) / 1000)} Sekunden bisher.`; tick(); const t = setInterval(tick, 1000); try { await f(); out.textContent = ''; } catch (e) { out.textContent = why(e); } finally { clearInterval(t); btn.disabled = false; } }
$('wishGo').onclick = () => { const w = $('wish').value.trim(); if (!w) return $('wish').focus(); busy($('wishGo'), $('wishState'), async () => {
  const m = toModel(await sample.json(`${SPEC}\n\nEntwirf diesen Bau mit ${low ? `mindestens ${low} und ` : ''}höchstens ${stock} Steinen: ${w}\n\n${FORM}`, { cache: false }), stock); if (!m.bricks.length) throw { code: 'invalid_json' }; openModel(m); }); };

// ---------- Foto ----------
let shot = null, shotUrl = '';
$('cam').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { shot = await shrink(f); } catch { return toast('Dieses Bild ließ sich nicht öffnen.'); }
  if (shotUrl) URL.revokeObjectURL(shotUrl); $('shot').src = shotUrl = URL.createObjectURL(shot); $('pickBox').hidden = true; $('shotBox').hidden = false; $('result').hidden = true; $('shotState').textContent = $('analyse').hidden ? 'Die Auswertung braucht Claude und ist hier nicht verfügbar. Speichern und im Baukasten nachbauen geht trotzdem.' : ''; };
async function photoRef(b) { const s = await Store; return s.photos ? s.photo(b) : ''; }
$('shotSave').onclick = async () => { $('shotSave').disabled = true; try { const o = await add({ name: 'Mein Bau', bricks: [], labels: [] }, { photo: await photoRef(shot), done: true }); openOwn(o); } catch { toast('Das Foto konnte nicht gespeichert werden.'); } $('shotSave').disabled = false; };
$('analyse').onclick = () => busy($('analyse'), $('shotState'), async () => {
  const r = await sample.json(`${SPEC}\n\nAuf dem Foto ist ein Bau aus solchen Plättchen. Werte ihn aus und bilde ihn als 3D-Modell nach. Zähle sichtbare Steine und Lagen sorgfältig; ergänze verdeckte Teile plausibel. Hinweis der Person: ${$('hint').value.trim() || 'keiner'}
Antworte nur mit JSON: {"erkannt":true,"name":"höchstens 4 Wörter","text":"1-2 Sätze: was zu sehen ist","steine":[min,max],"techniken":["..."],"stabil":"Einschätzung in 1-2 Sätzen","naechstes":["2-3 konkrete Ideen zum Weiterbauen"],"tip":"ein Bautipp","parts":[...]}
Ist kein solcher Bau zu sehen: {"erkannt":false,"text":"was stattdessen zu sehen ist"}`, { images: shot, cache: false });
  const box = $('result'); box.hidden = false;
  if (!r?.erkannt) { box.innerHTML = `<h2>Kein Kapla-Bau erkannt</h2><p>${esc(r?.text)}</p>`; return; }
  const m = toModel(r, 1000), photo = shot, li = a => (Array.isArray(a) ? a : []).slice(0, 5).map(t => `<li>${esc(t)}</li>`).join(''), s = Array.isArray(r.steine) ? r.steine.map(Number).filter(Number.isFinite) : [];
  box.innerHTML = `<h2>${esc(m.name)}</h2><p>${esc(m.text)}</p><dl><div><dt>Geschätzt</dt><dd>${s.length > 1 ? `${s[0]} bis ${s[1]}` : s[0] ?? '?'}</dd></div><div><dt>Im 3D-Modell</dt><dd>${m.bricks.length}</dd></div></dl><p>Das Modell ist ${dimsOf(m.bricks)}.</p>
<h3>Techniken</h3><ul>${li(r.techniken)}</ul><h3>Stabilität</h3><p>${esc(r.stabil)}</p><h3>So könntest du weiterbauen</h3><ul>${li(r.naechstes)}</ul><button class="go">3D-Modell ansehen</button><small class="soft">Zahlen und Modell sind aus einem einzigen Foto geschätzt. Im Baukasten kannst du sie anpassen.</small>`;
  box.querySelector('button').onclick = () => { if (!m.bricks.length) return toast('Aus diesem Foto entstand kein Modell.'); m.shot = photo; openModel(m); }; box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
});

// ---------- Anleitung ----------
let cur = null, own = null, step = 0, bad = [], view = '3d', lev = 0;
function openModel(m, o = null) {
  simStop(); cur = m; own = o; view = '3d'; $('gAlt').dataset.sure = ''; bad = K.check(m.bricks); $('dSim').hidden = !m.bricks.length || !V; $('detail').hidden = false; $('detail').scrollTop = 0; document.body.style.overflow = 'hidden';
  const has = m.bricks.length > 0; $('dStage').hidden = !has; all('.steps,dl', $('detail')).forEach(e => e.hidden = !has); $('dNow').hidden = !has;
  $('dTitle').textContent = m.name; $('dSave').hidden = !!o; $('own').hidden = !o; $('oDel').hidden = !o; $('oDel').textContent = 'Löschen'; $('dEdit').textContent = has ? 'Im Baukasten ändern' : 'Im Baukasten nachbauen';
  $('dN').textContent = m.bricks.length; const sz = K.size(m.bricks); $('dH').textContent = cm(sz.h); $('dL').textContent = cm(sz.l); $('dB').textContent = cm(sz.b); $('dText').textContent = m.text || ''; $('dText').hidden = !m.text; $('dTip').textContent = m.tip || ''; $('dTip').hidden = !m.tip;
  $('dCheck').hidden = !has; $('dCheck').className = bad.length ? 'bad' : 'soft'; $('dCheck').textContent = bad.length ? `Statik-Check: ${count(bad.length)} ${bad.length === 1 ? 'würde' : 'würden'} kippen (dunkelrot markiert). Stütze sie ab oder verschiebe sie.` : 'Statik-Check bestanden: rechnerisch liegt jeder Stein sicher auf.';
  $('dFix').hidden = !(bad.length && m.ai && sample); $('dFix').disabled = false;
  $('dStep').max = Math.max(1, m.labels.length); if (has) mount($('dStage'), m.bricks);
  if (o) { $('oName').value = o.name; $('oNote').value = o.note || ''; $('oDone').checked = !!o.done; $('oPic').hidden = !o.photo; if (o.photo) $('oPic').src = src(o.photo); }
  stepTo(m.labels.length - 1, true); tagDraw();
}
const openOwn = o => openModel({ ...unpack(o), name: o.name, text: o.text, tip: o.tip }, o);
function stepTo(i, whole, l = 0) { if (!cur) return; const n = cur.labels.length; if (whole) view = '3d'; step = Math.max(0, Math.min(n - 1, i)); $('dStep').value = step + 1; const last = step === n - 1;
  if (whole) { show(cur.bricks, Infinity, bad); $('dNow').textContent = `Fertiger Bau, ${n} ${n === 1 ? 'Schritt' : 'Schritte'}. Tippe auf ›, um von vorn zu beginnen.`; } else { show(cur.bricks, step, bad); $('dNow').textContent = `${step + 1}/${n}  ${cur.labels[step] || ''}`; }
  const LV = lagen(step), plan = view === 'plan', endL = !plan || l >= LV.length - 1; lev = plan ? Math.max(0, Math.min(LV.length - 1, l)) : 0;
  cur.whole = !!whole; $('dPrev').disabled = !whole && step === 0 && !lev; $('dK').textContent = whole ? '–' : cur.bricks.filter(b => b.s === step).length; $('dNext').textContent = !whole && last && endL ? '✓' : '›'; $('dNext').setAttribute('aria-label', !whole && last && endL ? 'Fertigen Bau zeigen' : endL ? 'Nächster Schritt' : 'Nächste Lage'); planDraw(); progDraw(); }
// Pfeile gehen im Lagenplan Lage für Lage, sonst Schritt für Schritt. Wer an seinem Stand ist, nimmt ihn dabei mit.
function move(d) { const p = prog(), at = p && !cur.whole && step === p.s; if (cur.whole) return stepTo(d > 0 ? 0 : step);
  const L = lagen(step).length; if (view === 'plan' && lev + d >= 0 && lev + d < L) stepTo(step, false, lev + d); else if (d > 0 && step === cur.labels.length - 1) { if (at) finish(); return stepTo(step, true); } else stepTo(step + d, false, d < 0 && view === 'plan' ? 99 : 0);
  if (at) { setProg(step, lev); progDraw(); } }
$('dNext').onclick = () => move(1); $('dPrev').onclick = () => move(-1); $('dStep').oninput = e => stepTo(e.target.value - 1);
function close() { simStop(); flush(); progFlush(); $('detail').hidden = true; cur = own = null; awake(); contDraw(); document.body.style.overflow = ''; mineDraw(); if (tab === 'ideen') ideaShow(); }
const keep = async () => add(cur, cur.shot ? { photo: await photoRef(cur.shot) } : {});
$('dSave').onclick = async () => { $('dSave').disabled = true; try { const m = cur, p = m.id && prog(), f = !!m.id && fertig === m.id, o = await keep(); if (f) { o.done = true; await persist(o); fertig = o.id; } if (p || f) await tagMove(m.id, o); if (p) { await dropProg(m.id); progs.set(o.id, { ...p, id: 'p-' + o.id, of: o.id, name: o.name }); await persist(progs.get(o.id)); } if (cur !== m) return; toast('Gespeichert unter „Meine“.'); openOwn(o); if (p) resume(); } catch { toast('Speichern hat nicht geklappt.'); } $('dSave').disabled = false; };
$('dFix').onclick = async () => { const m = cur, b = $('dFix'); b.disabled = true; $('dCheck').textContent = 'Claude überarbeitet den Plan.'; try {
  const list = bad.slice(0, 25).map(i => { const q = m.bricks[i]; return `x${r3(q.x)} z${r3(q.z)} Höhe ${r3(q.y)} Lage ${q.o}: ${m.labels[q.s]}`; }).join('\n');
  const n = toModel(await sample.json(`${SPEC}\n\nDieser Plan "${m.name}" ist instabil. Teile: ${JSON.stringify(m.parts)}\nDiese Steine kippen:\n${list}\nKorrigiere den Plan so, dass alles sicher aufliegt, und erhalte die Form. ${FORM}`, { cache: false }), 1000);
  n.shot = m.shot; if (cur !== m) return; if (!n.bricks.length) throw 0; if (K.check(n.bricks).length >= bad.length) { openModel(m); toast('Die Überarbeitung war nicht stabiler. Der alte Plan bleibt.'); } else openModel(n); } catch (e) { if (cur === m) { $('dCheck').textContent = why(e); b.disabled = false; } } };
// eigene Angaben sichern
let dirtyOwn = false; function flush() { if (!own || !dirtyOwn) return; dirtyOwn = false; Object.assign(own, { name: $('oName').value.trim() || 'Mein Bau', note: $('oNote').value, done: $('oDone').checked }); $('dTitle').textContent = own.name; const { th, ...o } = own; const i = mine.findIndex(q => q.id === o.id); if (i >= 0) mine[i] = own; persist(o).catch(() => {}); }
let noteT; for (const i of ['oName', 'oNote', 'oDone']) { $(i).addEventListener('input', () => { dirtyOwn = true; clearTimeout(noteT); noteT = setTimeout(flush, 900); }); $(i).addEventListener('change', flush); }
$('oCam').onchange = async e => { const f = e.target.files[0], o = own; e.target.value = ''; if (!f || !o) return; try { const p = await photoRef(await shrink(f)); if (!p) throw 0; const old = o.photo; o.photo = p; const { th, ...c } = o; await persist(c); if (old) (await Store).drop(old).catch(() => {}); if (own === o) { $('oPic').src = src(p); $('oPic').hidden = false; } } catch { toast('Das Foto konnte nicht gespeichert werden.'); } };
$('oDel').onclick = async () => { if ($('oDel').textContent === 'Löschen') return $('oDel').textContent = tagsOf(own.id).length ? 'Samt Bautagebuch löschen?' : 'Wirklich löschen?'; const o = own; dirtyOwn = false; clearTimeout(noteT); try { const s = await Store; await queue.catch(() => {}); await s.del(o.id); if (o.photo) s.drop(o.photo)?.catch(() => {}); await dropProg(o.id).catch(() => {}); for (const t of tagsOf(o.id)) await tagDrop(t); mine = mine.filter(q => q.id !== o.id); close(); toast('Gelöscht.'); } catch { toast('Löschen hat nicht geklappt.'); } };

// ---------- Lagenplan ----------
// Lagen eines Schritts: Steine mit gleicher Unterkante, von unten nach oben
function lagen(s) { const C = cur.lagen ||= []; if (C[s]) return C[s]; const M = new Map(); cur.bricks.forEach((b, i) => { if (b.s !== s) return; const k = Math.round(b.y * 20); M.has(k) ? M.get(k).push(i) : M.set(k, [i]); }); return C[s] = [...M].sort((a, b) => a[0] - b[0]).map(q => q[1]); }
const NAMES = { f: 'flach', e: 'auf der Kante', u: 'hochkant', s: 'schräg angelehnt', t: 'steil angelehnt' }, zahl = u => { const v = u * .78; return v.toFixed(1).replace(/\.0$/, '').replace('.', ','); };
let P = null; // sichtbare Lage samt Ausschnitt
const box = L => { let a = Infinity, b = a, c = -a, d = -a; for (const q of L) for (const [x, z] of K.corners(q)) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, z); d = Math.max(d, z); } return { x0: a, z0: b, x1: c, z1: d }; };
const poly = b => 'M' + K.corners(b).map(q => q.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z';
// Lücken zwischen parallelen Nachbarn, gemessen quer und längs zum Stein
function gaps(L, all) { const out = [];
  for (const a of L) { const c = Math.cos(a.r * K.RAD), s = Math.sin(a.r * K.RAD), [al, aw] = K.DIM[a.o], best = [null, null, null, null];
    for (const b of all) { if (a === b) continue; const t = Math.abs((b.r - a.r) % 180), par = t < .5 || t > 179.5, sq = Math.abs(t - 90) < .5; if (!par && !sq) continue; const [q, w] = K.DIM[b.o], bl = par ? q : w, bw = par ? w : q, dx = b.x - a.x, dz = b.z - a.z, u = dx * c + dz * s, v = -dx * s + dz * c;
      const gu = Math.abs(u) - (al + bl) / 2, gv = Math.abs(v) - (aw + bw) / 2;
      const put = (k, g, p1, p2) => { if (g > .05 && (!best[k] || g < best[k].g)) best[k] = { g, p1, p2 }; }, W = (p, o) => [a.x + p * c - o * s, a.z + p * s + o * c];
      if (gu < -.05 && gv > -.05) { const m = (Math.max(-al / 2, u - bl / 2) + Math.min(al / 2, u + bl / 2)) / 2, g = Math.sign(v); if (gv <= .05) best[g > 0 ? 0 : 1] = { g: 0 }; else put(g > 0 ? 0 : 1, gv, W(m, g * aw / 2), W(m, g * (aw / 2 + gv))); }
      if (gv < -.05 && gu > -.05) { const m = (Math.max(-aw / 2, v - bw / 2) + Math.min(aw / 2, v + bw / 2)) / 2, g = Math.sign(u); if (gu <= .05) best[g > 0 ? 2 : 3] = { g: 0 }; else put(g > 0 ? 2 : 3, gu, W(g * al / 2, m), W(g * (al / 2 + gu), m)); } }
    out.push(...best.filter(q => q && q.g > .05)); }
  // quert ein schräger Stein die Lücke, gilt das Maß nicht
  const frei = g => [.1, .3, .5, .7, .9].every(t => { const x = g.p1[0] + (g.p2[0] - g.p1[0]) * t, z = g.p1[1] + (g.p2[1] - g.p1[1]) * t; return !all.some(b => { const c = Math.cos(b.r * K.RAD), s = Math.sin(b.r * K.RAD), [l, w] = K.DIM[b.o]; return Math.abs((x - b.x) * c + (z - b.z) * s) < l / 2 - .05 && Math.abs((z - b.z) * c - (x - b.x) * s) < w / 2 - .05; }); });
  const seen = new Map(); for (const g of out) { if (seen.has(zahl(g.g)) || !frei(g)) continue; const k = zahl(g.g); if (k !== '0' && !seen.has(k)) seen.set(k, g); } return [...seen.values()].sort((a, b) => a.g - b.g); }
function planDraw() {
  const on = view === 'plan' && !cur.whole && !sim; all('#dView button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'plan') === on)); $('plan').hidden = $('pInfo').hidden = !on; if (!on) { P = null; return; }
  const LV = lagen(step), ids = LV[lev] || [], neu = ids.map(i => cur.bricks[i]), y = neu.length ? neu[0].y : 0, S = new Set(neu);
  const old = cur.bricks.filter(b => b.s < step || (b.s === step && b.y < y - .02)), unter = old.filter(b => Math.abs(K.top(b) - y) < .03 && neu.some(n => K.overlap(b, n))), U = new Set(unter), neben = cur.bricks.filter(b => b.s < step).filter(b => b.y < y + .5 && K.top(b) > y + .5);
  const f = box([...old, ...neu]); P = { f, neu, unter, neben, pale: old.filter(b => !U.has(b)).map(poly).join(''), G: gaps(neu, [...neu, ...neben]), z: 1, cx: (f.x0 + f.x1) / 2, cz: (f.z0 + f.z1) / 2, sel: null };
  const kinds = ['f', 'e', 'u', 's', 't'].map(o => [o, neu.filter(b => b.o === o).length]).filter(q => q[1]);
  $('pLage').textContent = `Lage ${lev + 1} von ${LV.length} in diesem Schritt: ${kinds.map(([o, n], i) => `${i ? n : count(n)} ${NAMES[o]}`).join(', ')}`;
  const G = P.G.map(g => zahl(g.g)), more = G.length > 5; $('pDist').textContent = (y > .02 ? `Unterkante ${zahl(y)} cm über dem Tisch. ` : 'Liegt auf dem Tisch. ') + (G.length ? `${G.length > 1 ? 'Lücken' : 'Lücke'}: ${(more ? G.slice(0, 5) : G).join(' / ')} cm${more ? ' und weitere' : ''}.` : neu.length > 1 ? 'Für genaue Maße tippe einen Stein an.' : '');
  $('pKey').textContent = `Himbeerrot: jetzt legen.${unter.length ? ' Gelb: liegt direkt darunter.' : ''} Unten ist vorne. Ein Kästchen ist 10 cm breit.${kinds.some(q => q[0] === 'u') ? ' Kreuz: hochkant.' : ''}${kinds.some(q => q[0] === 'e') ? ' Mittellinie: auf der Kante.' : ''}${kinds.some(q => K.TILT[q[0]]) ? ' Pfeil: schräg angelehnt, die Spitze liegt oben.' : ''}`;
  $('pSel').textContent = 'Tippe auf einen Stein für seine Maße.'; planPaint(); }
const pxu = () => { const e = $('pSvg'), w = e.clientWidth, h = e.clientHeight, f = P.f; return Math.min((w - 124) / Math.max(15, f.x1 - f.x0), (h - 128) / Math.max(15, f.z1 - f.z0)) * P.z; };
function planPaint() { if (!P) return; const e = $('pSvg'), w = e.clientWidth, h = e.clientHeight; if (!w) return; const k = pxu(), f = P.f, X = x => (x - P.cx) * k + w / 2, Y = z => (z - P.cz) * k + h / 2 + 18, n1 = v => v.toFixed(1);
  let g = ''; const c = 10 / .78, i0 = Math.ceil((P.cx - w / 2 / k - f.x0) / c), i1 = (P.cx + w / 2 / k - f.x0) / c, j0 = Math.ceil((f.z1 - P.cz - (h / 2 - 18) / k) / c), j1 = (f.z1 - P.cz + (h / 2 + 18) / k) / c;
  for (let i = i0; i <= i1; i++) g += `M${n1(X(f.x0 + i * c))} 0V${h}`; for (let j = j0; j <= j1; j++) g += `M0 ${n1(Y(f.z1 - j * c))}H${w}`;
  const q = (d, fill, st, sw) => `<path d="${d}" fill="${fill}" stroke="${st}" stroke-width="${sw}" vector-effect="non-scaling-stroke"/>`;
  const mark = P.neu.map(b => { const C = K.corners(b), m = (a, b) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`; return b.o === 'u' ? `M${C[0].join(' ')}L${C[2].join(' ')}M${C[1].join(' ')}L${C[3].join(' ')}` : b.o === 'e' ? `M${m(C[0], C[3])}L${m(C[1], C[2])}` : K.TILT[b.o] ? `M${m(C[1], C[2])}L${m(C[0], C[3])}M${m(C[0], C[1])}L${m(C[0], C[3])}L${m(C[2], C[3])}` : ''; }).join('');
  const dim = (x1, y1, x2, y2, t, col = 'var(--ink)') => { const l = Math.hypot(x2 - x1, y2 - y1) || 1, a = (x2 - x1) / l * 5, b = (y2 - y1) / l * 5, d = `M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}M${n1(x1 - b)} ${n1(y1 + a)}l${n1(2 * b)} ${n1(-2 * a)}M${n1(x2 - b)} ${n1(y2 + a)}l${n1(2 * b)} ${n1(-2 * a)}`; return [`<path d="${d}" fill="none" stroke="var(--field)" stroke-width="5"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2"/>`, (x1 + x2) / 2, (y1 + y2) / 2, t]; };
  const D = [], b = P.sel;
  if (b) { const q = box([b]), mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2; if (q.x0 - f.x0 > .05) D.push(dim(X(f.x0), Y(mz), X(q.x0), Y(mz), zahl(q.x0 - f.x0) + ' cm')); if (f.z1 - q.z1 > .05) D.push(dim(X(mx), Y(q.z1), X(mx), Y(f.z1), zahl(f.z1 - q.z1) + ' cm')); }
  else for (const a of P.G.slice(0, 8)) D.push(dim(X(a.p1[0]), Y(a.p1[1]), X(a.p2[0]), Y(a.p2[1]), zahl(a.g) + ' cm'));
  D.push(dim(X(f.x0), Y(f.z1) + 20, X(f.x1), Y(f.z1) + 20, zahl(f.x1 - f.x0) + ' cm'), dim(X(f.x0) - 30, Y(f.z0), X(f.x0) - 30, Y(f.z1), zahl(f.z1 - f.z0) + ' cm'));
  // Beschriftung nur, wo sie keine andere überdeckt; Außenmaße zuerst
  const used = [], txt = [...D].reverse().map(([, x, y, t], i) => { const ww = t.length * 7.6 + 6, bx = Math.max(ww / 2 + 2, Math.min(w - ww / 2 - 2, x)); if (i > 1 || b) { if (used.some(u => Math.abs(u[0] - bx) < (u[2] + ww) / 2 && Math.abs(u[1] - y) < 17)) return ''; } used.push([bx, y, ww]); return `<text x="${n1(bx)}" y="${n1(y)}">${t}</text>`; }).join('');
  e.innerHTML = `<path d="${g}" stroke="var(--fill)" fill="none"/><g transform="translate(${w / 2 - P.cx * k} ${h / 2 + 18 - P.cz * k}) scale(${k})">${q(P.pale, '#f6e8c6', '#d8bd8d', 1)}${q(P.unter.map(poly).join(''), 'var(--gelb)', '#a8791c', 1)}${P.neu.map(b => `<path d="${poly(b)}" fill="${b === P.sel ? '#7a1440' : '#d6336c'}" fill-opacity=".86" stroke="#43162b" stroke-width="1.2" vector-effect="non-scaling-stroke"/>`).join('')}<path d="${mark}" stroke="#fff" stroke-width="1.5" fill="none" vector-effect="non-scaling-stroke"/></g>${D.map(d => d[0]).join('')}${txt}`; }
// Mitte der neuen Steine. Liegt sie im Leeren (zwei Pfeiler), dann die Mitte der linken Gruppe.
function ziel(L) { const m = k => L.reduce((s, b) => s + b[k], 0) / L.length; let c = [m('x'), m('z')]; for (let i = 0; i < 4; i++) { if (L.some(b => Math.hypot(b.x - c[0], b.z - c[1]) < 12)) break; const H = L.filter(b => b.x < c[0] - .1); L = H.length ? H : L.filter(b => b.z < c[1]); if (!L.length) break; c = [m('x'), m('z')]; } return c; }
function planZoom(f, px, py) { if (!P) return; const e = $('pSvg'), k0 = pxu(), x = (px ?? e.clientWidth / 2) - e.clientWidth / 2, y = (py ?? e.clientHeight / 2 + 18) - e.clientHeight / 2 - 18, z = Math.max(1, Math.min(14, P.z * f)); 
  if (px === undefined && P.z === 1 && f > 1) { [P.cx, P.cz] = ziel(P.sel ? [P.sel] : P.neu); } else { const k1 = k0 * z / P.z; P.cx += x / k0 - x / k1; P.cz += y / k0 - y / k1; }
  P.z = z; if (z === 1) { P.cx = (P.f.x0 + P.f.x1) / 2; P.cz = (P.f.z0 + P.f.z1) / 2; } clampP(); planPaint(); }
const clampP = () => { P.cx = Math.max(P.f.x0, Math.min(P.f.x1, P.cx)); P.cz = Math.max(P.f.z0, Math.min(P.f.z1, P.cz)); };
$('pIn').onclick = () => planZoom(1.7); $('pOut').onclick = () => planZoom(1 / 1.7);
function planTap(px, py) { const e = $('pSvg'), k = pxu(), x = (px - e.clientWidth / 2) / k + P.cx, z = (py - e.clientHeight / 2 - 18) / k + P.cz; let hit = null, best = 14 / k;
  for (const b of P.neu) { const c = Math.cos(b.r * K.RAD), s = Math.sin(b.r * K.RAD), dx = x - b.x, dz = z - b.z, [l, w] = K.DIM[b.o], d = Math.hypot(Math.max(0, Math.abs(dx * c + dz * s) - l / 2), Math.max(0, Math.abs(-dx * s + dz * c) - w / 2)); if (d < best) { best = d; hit = b; } }
  P.sel = hit; if (!hit) $('pSel').textContent = 'Tippe auf einen Stein für seine Maße.'; else { const q = box([hit]), r = ((hit.r % 180) + 180) % 180, t = Math.min(r, 180 - r), v = v => v < .05 ? '0' : zahl(v); $('pSel').textContent = `Dieser Stein: ${NAMES[hit.o]}, ${v(q.x0 - P.f.x0)} cm vom linken und ${v(P.f.z1 - q.z1)} cm vom vorderen Rand des Baus, ${t < .5 ? 'liegt quer von links nach rechts' : t > 89.5 ? 'zeigt von vorn nach hinten' : `${Math.round(t)}° schräg, ${r < 90 ? 'rechts nach vorn' : 'rechts nach hinten'}`}.`; } planPaint(); }
{ const e = $('pSvg'), F = new Map(); let moved = 0, ask = 0; const at = q => { const r = e.getBoundingClientRect(); return [q.clientX - r.left, q.clientY - r.top]; }, paint = () => { ask ||= requestAnimationFrame(() => { ask = 0; planPaint(); }); };
  e.onpointerdown = q => { e.setPointerCapture(q.pointerId); if (!F.size) moved = 0; F.set(q.pointerId, at(q)); if (F.size > 1) moved = 99; };
  e.onpointermove = q => { const o = F.get(q.pointerId); if (!o || !P) return; const n = at(q), other = [...F].find(v => v[0] !== q.pointerId); F.set(q.pointerId, n); moved += Math.hypot(n[0] - o[0], n[1] - o[1]);
    if (other) { const p = other[1], d = (a) => Math.hypot(a[0] - p[0], a[1] - p[1]) || 1; planZoom(d(n) / d(o), (n[0] + p[0]) / 2, (n[1] + p[1]) / 2); } else if (moved > 6 && P.z > 1) { const k = pxu(); P.cx -= (n[0] - o[0]) / k; P.cz -= (n[1] - o[1]) / k; clampP(); paint(); } };
  e.onpointerup = e.onpointercancel = q => { const had = F.delete(q.pointerId); if (had && P && !F.size && moved <= 6 && q.type === 'pointerup') planTap(...at(q)); };
  new ResizeObserver(paint).observe(e); }
$('dView').onclick = e => { const v = e.target.dataset.v; if (!v || !cur) return; const p = prog(); if (v === 'plan') { const start = cur.whole ? p ? p.s : 0 : step; view = 'plan'; stepTo(start, false, p?.s === start ? p.l : 0); } else { view = '3d'; if (!cur.whole) stepTo(step); } };

// ---------- Weiterbauen ----------
let progs = new Map(), progT = 0, wake = null, wakeWant = false;
const pid = () => own?.id || cur?.id, prog = () => { const p = progs.get(pid()); if (p && cur && p.s >= cur.labels.length) p.s = cur.labels.length - 1; return p; };
const laid = (s, l) => cur.bricks.filter(b => b.s < s).length + lagen(s).slice(0, l).reduce((a, q) => a + q.length, 0);
function setProg(s, l) { const id = pid(); progs.set(id, { id: 'p-' + id, kind: 'prog', of: id, name: cur.name, s, l, b: laid(s, l), n: cur.bricks.length, m: cur.labels.length, t: Date.now() }); clearTimeout(progT); const p = progs.get(id); progT = setTimeout(() => { progT = 0; persist(p).catch(() => {}); }, 500); }
function progFlush() { if (!progT) return; clearTimeout(progT); progT = 0; const p = prog(); if (p) persist(p).catch(() => {}); }
async function dropProg(id) { clearTimeout(progT); progT = 0; if (!progs.delete(id)) return; const s = await Store; await (queue = queue.catch(() => {}).then(() => s.del('p-' + id))); }
function resume() { const p = prog(); if (p) stepTo(p.s, false, p.l); }
function finish() { fertig = pid(); dropProg(pid()).catch(() => {}); if (own) { $('oDone').checked = true; dirtyOwn = true; flush(); toast('Geschafft! Mach noch ein Foto fürs Bautagebuch.'); } else toast('Geschafft! Mach noch ein Foto fürs Bautagebuch und tippe auf „Speichern“.'); }
async function awake() { wakeWant = !!(cur && !cur.whole && !sim && $('simBox').hidden && prog()?.s === step && document.visibilityState === 'visible'); if (!wakeWant) { const w = wake; wake = null; w?.release?.().catch(() => {}); return; }
  if (wake || !navigator.wakeLock) return; wake = {}; try { const w = await navigator.wakeLock.request('screen'); if (!wakeWant) { wake = null; return w.release(); } wake = w; w.addEventListener('release', () => { if (wake === w) wake = null; }); progDraw(); } catch { wake = null; } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { flush(); progFlush(); filmSave(); filmStop(); } awake(); });
function progDraw() { if (!cur) return; const has = cur.bricks.length > 0, p = prog(), at = p && !cur.whole && step === p.s, go = $('gGo'), alt = $('gAlt'); $('prog').hidden = !has; if (!has) return;
  $('gBar').hidden = $('gText').hidden = !p; if (p) { const b = laid(p.s, p.l), n = cur.bricks.length; $('gBar').firstChild.style.width = b / n * 100 + '%'; $('gText').textContent = `${b} von ${n} Steinen verbaut${at && wake?.release ? '. Der Bildschirm bleibt an.' : at ? '.' : `. Du bist bei Schritt ${p.s + 1}.`}`; }
  go.hidden = !!at; go.textContent = !p ? 'Bau starten' : cur.whole ? `Weiterbauen bei Schritt ${p.s + 1}` : `Zurück zu Schritt ${p.s + 1}`; alt.hidden = !p || at; $('gCam').hidden = !at; if (!alt.dataset.sure) alt.textContent = cur.whole ? 'Von vorn' : 'Hier weiterbauen'; else if (!cur.whole) { alt.dataset.sure = ''; alt.textContent = 'Hier weiterbauen'; } awakeSoon(); }
const awakeSoon = () => { if (!wake || !prog() || cur.whole || step !== prog().s) awake(); };
$('gGo').onclick = async () => { if (prog()) return resume(); if (!pid()) { const m = cur; $('gGo').disabled = true; try { const o = await keep(); if (cur !== m) return; openOwn(o); toast('Unter „Meine“ gespeichert, damit dein Stand erhalten bleibt.'); } catch { return toast('Speichern hat nicht geklappt.'); } finally { $('gGo').disabled = false; } } fertig = ''; setProg(0, 0); stepTo(0); };
$('gAlt').onclick = () => { const a = $('gAlt'); if (cur.whole) { if (!a.dataset.sure) { a.dataset.sure = 1; a.textContent = 'Wirklich von vorn?'; return; } a.dataset.sure = ''; fertig = ''; setProg(0, 0); return stepTo(0); } setProg(step, lev); progDraw(); };
function contDraw() { const L = [...progs.values()].filter(p => byId.has(p.of) || mine.some(o => o.id === p.of)).sort((a, b) => b.t - a.t); $('contBox').hidden = !L.length;
  $('cont').innerHTML = L.map(p => { if (byId.has(p.of)) draw1(p.of); const o = mine.find(q => q.id === p.of); if (o && V && !o.photo && !o.th) { const m = unpack(o); if (m.bricks.length) o.th = thumbs[o.id + o.data.length] ||= V.thumb(m.bricks); } const im = byId.has(p.of) ? thumbs[p.of] : o.photo ? src(o.photo) : o.th;
    return `<button data-id="${esc(p.of)}"><span class="pic">${im ? `<img src="${esc(im)}" alt="">` : ''}</span><span><h3>${esc(o?.name || p.name)}</h3><small class="soft">Schritt ${+p.s + 1} von ${+p.m}, ${+p.b} von ${+p.n} Steinen</small><span class="meter" style="display:block"><i style="width:${p.b / p.n * 100}%"></i></span></span></button>`; }).join(''); }
$('cont').onclick = e => { const b = e.target.closest('button'); if (!b) return; const o = mine.find(q => q.id === b.dataset.id); o ? openOwn(o) : openModel(byId.get(b.dataset.id)); resume(); };

// ---------- Bautagebuch ----------
let tags = [], fertig = '', film = null;
const tagsOf = id => tags.filter(o => o.of === id).sort((a, b) => a.t - b.t);
const tagStand = o => o.n ? o.b >= o.n ? `Fertig, ${count(o.n)}` : `Schritt ${o.s + 1} von ${o.m}, ${count(o.b)}` : '';
const datum = (t, lang) => new Date(t).toLocaleDateString('de-DE', lang ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' });
const tagPic = o => o?.photo ? `<img src="${esc(src(o.photo))}" alt="" loading="lazy">` : '';
async function tagDrop(o) { const s = await Store; await (queue = queue.catch(() => {}).then(() => s.del(o.id))); if (o.photo) s.drop(o.photo)?.catch(() => {}); tags = tags.filter(q => q.id !== o.id); }
async function tagMove(id, o) { for (const t of tagsOf(id)) { t.of = o.id; t.name = o.name; await persist(t); } }
function tagDraw() { if (!cur) return; const id = pid(), L = id ? tagsOf(id) : []; $('tagText').textContent = L.length ? `${L.length} ${L.length === 1 ? 'Eintrag' : 'Einträge'} seit ${datum(L[0].t)}.` : 'Halte deinen Bau mit Fotos fest. Datum und Bauschritt schreibt die App dazu.'; $('tPlay').hidden = L.filter(o => o.photo).length < 2;
  $('tagList').innerHTML = L.map(o => `<button data-id="${esc(o.id)}"><span class="pic">${tagPic(o)}</span><span><b>${datum(o.t)}</b><br>${esc(tagStand(o))}</span></button>`).join(''); }
function bookDraw() { const M = new Map(); for (const o of tags) M.has(o.of) ? M.get(o.of).push(o) : M.set(o.of, [o]); const B = [...M].map(([id, L]) => [id, L.sort((a, b) => a.t - b.t)]).sort((a, b) => b[1].at(-1).t - a[1].at(-1).t); $('bookBox').hidden = !B.length;
  $('books').innerHTML = B.map(([id, L]) => `<button data-id="${esc(id)}"><span class="pic">${tagPic([...L].reverse().find(o => o.photo))}</span><span><h3>${esc(mine.find(o => o.id === id)?.name || byId.get(id)?.name || L[0].name)}</h3><small class="soft">${L.length} ${L.length === 1 ? 'Eintrag' : 'Einträge'}, ${datum(L[0].t)}${datum(L[0].t) === datum(L.at(-1).t) ? '' : ' bis ' + datum(L.at(-1).t)}</small></span></button>`).join(''); }
$('books').onclick = e => { const b = e.target.closest('button'); if (b) filmOpen(b.dataset.id, 0); };
$('tagList').onclick = e => { const b = e.target.closest('button'); if (b) filmOpen(pid(), tagsOf(pid()).findIndex(o => o.id === b.dataset.id)); };
$('tPlay').onclick = () => { filmOpen(pid(), 0); filmPlay(); };
$('tCam').onchange = async e => { const F = [...e.target.files].slice(0, 30); e.target.value = ''; if (!F.length || !cur) return; let n = 0; const m = cur, btn = all('label[for=tCam]'), alt = btn.map(q => q.textContent); if (btn[0].dataset.los) return; btn.forEach(q => { q.dataset.los = 1; q.textContent = 'Wird gespeichert …'; });
  try { if (!(await Store).photos) return toast('Fotos lassen sich hier nicht speichern.'); if (!pid()) { const o = await keep(); if (cur === m) openOwn(o); else return; }
    const id = pid(), name = cur.name, p = prog(), ganz = cur.bricks.length, M = cur.labels.length, done = !p && ganz && (fertig === id || own?.done);
    for (const f of F) { const t = f.lastModified > 9e11 && f.lastModified < Date.now() ? f.lastModified : Date.now(), neu = Date.now() - t < 432e5, st = !neu ? { s: 0, m: 0, b: 0, n: 0 } : p ? { s: p.s, m: M, b: laidOf(m, p), n: ganz } : done ? { s: M - 1, m: M, b: ganz, n: ganz } : { s: 0, m: 0, b: 0, n: 0 };
      const ph = await photoRef(await shrink(f, 1100)); if (!ph) throw 0; const o = { id: newId(), kind: 'tag', of: id, name, note: '', photo: ph, t, ...st }; await persist(o); if (!tags.some(q => q.id === o.id)) tags.push(o); n++; }
    toast(n === 1 ? 'Foto im Bautagebuch.' : `${n} Fotos im Bautagebuch.`); } catch { toast(n ? `Nur ${n} von ${F.length} Fotos gespeichert.` : 'Das Foto konnte nicht gespeichert werden.'); } finally { btn.forEach((q, i) => { delete q.dataset.los; q.textContent = alt[i]; }); tagDraw(); } };
const laidOf = (m, p) => cur === m || own?.id === p.of ? laid(p.s, p.l) : p.b;
// Bilderfolge
function filmOpen(id, i) { if (!tagsOf(id).length) return; film = { id, i, cur: null, dirty: false, run: 0, over: document.body.style.overflow }; $('film').hidden = false; $('film').scrollTop = 0; document.body.style.overflow = 'hidden'; $('fTitle').textContent = mine.find(o => o.id === id)?.name || byId.get(id)?.name || tagsOf(id)[0].name; filmShow(i); $('fBack').focus({ preventScroll: true }); }
function filmShow(i) { filmSave(); const L = tagsOf(film.id); if (!L.length) return filmClose(); film.i = Math.max(0, Math.min(L.length - 1, i)); const o = film.cur = L[film.i];
  $('fPic').innerHTML = o.photo ? `<img src="${esc(src(o.photo))}" alt="Baustand vom ${datum(o.t)}">` : `<p>${esc(o.note || 'Eintrag ohne Foto')}</p>`; const st = tagStand(o); $('fText').textContent = `${film.i + 1} von ${L.length}: ${datum(o.t, true)}${st ? '. ' + st : ''}`; $('fNote').value = o.note || ''; const d = new Date(o.t), z = v => String(v).padStart(2, '0'); $('fDate').value = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  $('fPrev').disabled = !film.i; $('fNext').disabled = film.i === L.length - 1; $('fPlay').hidden = L.length < 2; $('fPlay').textContent = film.run ? 'Anhalten' : 'Abspielen'; $('fDel').textContent = 'Eintrag löschen'; const nx = L[film.i + 1]; if (nx?.photo) new Image().src = src(nx.photo); }
function filmSave() { if (!film?.dirty || !film.cur) return; film.dirty = false; const o = film.cur; o.note = $('fNote').value; const [y, m, d] = $('fDate').value.split('-').map(Number); if (y > 1900) { const t = new Date(o.t); t.setFullYear(y, m - 1, d); o.t = +t; } if (!tags.includes(o)) tags = tags.map(q => q.id === o.id ? o : q); persist(o).catch(() => {}); }
function filmStop() { if (!film?.run) return; clearInterval(film.run); film.run = 0; $('fPlay').textContent = 'Abspielen'; }
function filmPlay() { const f = film; if (f.run) return filmStop(); if (f.i >= tagsOf(f.id).length - 1) filmShow(0); f.run = setInterval(() => { if (film !== f) return clearInterval(f.run); if (f.i >= tagsOf(f.id).length - 1) return filmStop(); filmShow(f.i + 1); if (f.i >= tagsOf(f.id).length - 1) filmStop(); }, 1600); $('fPlay').textContent = 'Anhalten'; $('film').scrollTop = 0; }
function filmClose() { filmStop(); filmSave(); const o = film?.over || ''; film = null; $('film').hidden = true; $('fPic').innerHTML = ''; document.body.style.overflow = o; tagDraw(); bookDraw(); }
$('fBack').onclick = filmClose; $('fPlay').onclick = filmPlay; $('fPrev').onclick = () => { filmStop(); filmShow(film.i - 1); }; $('fNext').onclick = () => { filmStop(); filmShow(film.i + 1); };
$('fNote').oninput = () => { filmStop(); film.dirty = true; }; $('fDate').onchange = () => { filmStop(); film.dirty = true; const id = film.cur.id; filmSave(); filmShow(tagsOf(film.id).findIndex(o => o.id === id)); }; $('fNote').onblur = filmSave;
$('fDel').onclick = async () => { filmStop(); const b = $('fDel'); if (b.textContent === 'Eintrag löschen') return b.textContent = 'Wirklich löschen?'; const f = film, o = f.cur; f.dirty = false; b.disabled = true; try { await tagDrop(o); f.cur = null; if (film === f) filmShow(f.i); toast('Eintrag gelöscht.'); } catch { toast('Löschen hat nicht geklappt.'); } b.disabled = false; };
{ let x0 = null, y0 = 0; const e = $('fPic'); e.onpointerdown = q => { x0 = q.clientX; y0 = q.clientY; e.setPointerCapture(q.pointerId); }; e.onpointercancel = () => x0 = null; e.onpointerup = q => { if (x0 === null) return; const d = q.clientX - x0; x0 = null; if (Math.abs(d) > 45 && Math.abs(d) > Math.abs(q.clientY - y0)) { filmStop(); filmShow(film.i + (d < 0 ? 1 : -1)); } }; }

// ---------- Umwerfen ----------
let sim = null, tool = 'gross', game = null, simRun = 0;
function simStop() { simRun++; if (sim) { sim.free(); sim = null; } game = null; V?.noBalls(); $('simBox').hidden = true; $('dView').hidden = false; $('dBody').hidden = false; $('dStage').style.height = ''; }
async function simStart(g) {
  const m = cur, run = ++simRun; game = g ? { ...g, n: 0, over: false } : null; if (sim) { sim.free(); sim = null; } if (g) tool = g.spiel === 'zieh' ? 'zieh' : 'gross';
  $('dBody').hidden = true; $('dView').hidden = $('plan').hidden = true; awake(); $('simBox').hidden = false; $('detail').scrollTop = 0; $('sDone').hidden = true; $('sTool').hidden = $('sShake').hidden = !!g; $('sEnd').textContent = g ? 'Zurück zur Challenge' : 'Zurück zur Anleitung'; $('sText').textContent = 'Die Physik wird geladen.';
  let R; try { R = await SIM.load(); } catch { if (run === simRun) $('sText').textContent = 'Die Physik ließ sich nicht laden. Prüf deine Verbindung und tippe auf „Wieder aufbauen“.'; return; }
  if (run !== simRun || cur !== m) return; show(m.bricks); sim = SIM.Sim(R, K, m.bricks); mount($('dStage'), m.bricks, simTap); toolDraw(); let last = 0, acc = 0, said = '';
  const loop = t => { if (run !== simRun || !sim) return; acc = Math.min(.05, acc + (last ? (t - last) / 1000 : 0)); last = t; let did = 0; const quiet = sim.calm; while (acc >= 1 / 60) { acc -= 1 / 60; if (!quiet) { sim.step(); did = 1; } } if (did) V.pose(m.bricks, sim);
    const f = sim.fallen(), all = m.bricks.length, say = simSay(f, all, quiet); if (say !== said) $('sText').textContent = said = say; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
function simSay(f, all, quiet) {
  if (game?.spiel === 'zieh') { if (f && !game.over) { game.over = true; if (game.n) { game.score = Math.max(0, game.n - 1); $('sDone').hidden = !game.score; } } return game.over ? `Eingestürzt. Dein Ergebnis: ${count(game.score || 0)} gezogen.` : game.n ? `${count(game.n)} gezogen. Der Turm steht noch.` : 'Tippe auf den Stein, den du ziehen willst.'; }
  if (game) { if (game.n && quiet && !game.over) { game.over = true; game.score = f; $('sDone').hidden = !f; } return !game.n ? 'Ziel anvisieren und tippen. Du hast einen Wurf.' : `${f} von ${all} Steinen gefallen${game.over ? '.' : ' …'}`; }
  return f ? `${f} von ${all} Steinen gefallen` : tool === 'zieh' ? 'Tippe auf einen Stein, um ihn herauszuziehen.' : 'Tippe auf den Bau, um eine Kugel zu werfen.';
}
function simTap(x, z, h) {
  if (!sim || game?.over) return; const bricks = cur.bricks;
  if (tool === 'zieh') { if (h.i < 0) return; if (game) { if (!sim.calm) return; if (K.top(bricks[h.i]) > heightOf(bricks) - 2.5) return toast('Die obersten drei Lagen sind tabu.'); } if (sim.pull(h.i)) { if (game) game.n++; V.pose(bricks, sim); } return; }
  if (game) { if (game.n) return; game.n = 1; } const l = h.cam.distanceTo(h.p), at = d => { const q = h.cam.clone().lerp(h.p, d / l); return { x: q.x, y: q.y, z: q.z }; }, aim = h.i >= 0 ? l : Math.min(l, h.far);
  // neben oder durch den Bau getippt: auf Höhe der Baumitte zielen statt auf den Boden dahinter
  sim.ball(at(Math.max(aim * .45, aim - 70)), at(aim), tool === 'gross');
}
function toolDraw() { all('#sTool button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tool)); $('sHint').textContent = 'Wischen dreht die Ansicht, zwei Finger zoomen.'; }
$('sTool').onclick = e => { const t = e.target.dataset.t; if (t) { tool = t; toolDraw(); } };
$('dSim').onclick = () => { flush(); simStart(null); }; $('sShake').onclick = () => sim?.shake(); $('sAgain').onclick = () => simStart(game && { ...game });
const leaveGame = v => { const c = game.id; close(); chalOpen(c, v); };
$('sEnd').onclick = () => { if (game) return leaveGame(); const m = cur, o = own; openModel(m, o); }; $('sDone').onclick = () => leaveGame(game.score);

// ---------- Challenges ----------
let ch = null, clock = { run: false, t0: 0, sum: 0, id: '' }, tick, audio;
const chals = () => [...CHALLENGES, ...ownCh], mkChal = (id, name, text, einheit, min, t) => ({ id, kind: 'chal', name, text, einheit, weniger: einheit === 'Zeit', uhr: einheit === 'Zeit', minuten: einheit === 'Zeit' ? 0 : Math.min(120, Math.max(0, min)), t });
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, fmt = (c, v) => c.einheit === 'Zeit' ? mmss(v) + ' min' : c.einheit === 'Steine' ? count(v) : c.einheit === 'Bücher' ? v + (v === 1 ? ' Buch' : ' Bücher') : String(v).replace('.', ',') + ' cm';
const best = c => { const by = new Map(); for (const s of scores) if (s.ch === c.id) { const k = s.who.toLowerCase(), o = by.get(k); if (!o || (c.weniger ? s.val < o.val : s.val > o.val)) by.set(k, s); } return [...by.values()].sort((a, b) => (c.weniger ? a.val - b.val : b.val - a.val) || a.t - b.t); };
function chalList() { $('cList').innerHTML = chals().map(c => { const b = best(c)[0]; return `<button data-c="${esc(c.id)}"><b>${esc(c.name)}</b><i>${b ? esc(fmt(c, b.val)) : ''}</i><small class="soft">${b ? `Rekord von ${esc(b.who)}` : c.spiel ? 'In der App spielen' : c.minuten ? `${c.minuten} Minuten Zeit` : c.uhr ? 'Auf Zeit' : 'Ohne Zeitlimit'}</small></button>`; }).join(''); }
$('cList').onclick = e => { const b = e.target.closest('button'); if (b) chalOpen(b.dataset.c); };
$('cRand').onclick = () => { const L = chals(); chalOpen(L[Math.floor(Math.random() * L.length)].id); };
function chalOpen(id, val) {
  const c = chals().find(q => q.id === id); if (!c) return; ch = c; if (clock.id !== id) clock = { run: false, t0: 0, sum: 0, id };
  $('chal').hidden = false; $('chal').scrollTop = 0; document.body.style.overflow = 'hidden'; $('cTitle').textContent = 'Challenge'; $('cName').textContent = c.name; $('cText').textContent = c.text; $('cText').hidden = !c.text; $('cHelp').hidden = !c.hilfe;
  $('cPlay').hidden = !c.spiel; $('cForm').hidden = !!c.spiel && val === undefined; $('cClock').hidden = !c.uhr && !c.minuten; $('cDel').hidden = c.kind !== 'chal'; $('cDel').textContent = 'Challenge löschen';
  $('cValL').firstElementChild.textContent = { Zeit: 'Zeit (Min:Sek)', cm: 'Zentimeter', Steine: 'Steine', Bücher: 'Bücher' }[c.einheit]; $('cVal').inputMode = c.einheit === 'Zeit' ? 'text' : 'decimal'; $('cVal').readOnly = !!c.spiel; $('cVal').value = val ?? ''; $('cWho').value = ls.get('kapla-wer', ''); clockDraw(); chalDraw(); if (val !== undefined) $('cForm').scrollIntoView({ block: 'center' });
}
function chalDraw() { if (tab === 'challenges') chalList(); if (!ch) return; const L = best(ch).slice(0, 20); $('cNone').hidden = L.length > 0; $('cBest').innerHTML = L.map(s => `<li><span>${esc(s.who)}<br><small>${new Date(s.t).toLocaleDateString('de-DE')}</small></span><b>${esc(fmt(ch, s.val))}</b><button data-s="${esc(s.id)}" aria-label="Eintrag von ${esc(s.who)} löschen">×</button></li>`).join('');
  $('names').innerHTML = [...new Set(scores.map(s => s.who))].slice(0, 30).map(n => `<option value="${esc(n)}">`).join(''); }
$('cBest').onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.textContent === '×') { b.textContent = '✓?'; setTimeout(() => { if (b.isConnected) b.textContent = '×'; }, 3000); return; } const id = b.dataset.s; try { await queue.catch(() => {}); await (await Store).del(id); scores = scores.filter(s => s.id !== id); chalDraw(); } catch { toast('Löschen hat nicht geklappt.'); } };
const spent = () => clock.sum + (clock.run ? (Date.now() - clock.t0) / 1000 : 0);
function beep() { try { [0, .25, .5].forEach(d => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.value = .25; o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + .16); }); } catch {} }
function clockDraw() { clearInterval(tick); if (!ch) return; const lim = ch.minuten * 60 || 0, s = spent(); if (lim && s >= lim && clock.run) { clock.sum = lim; clock.run = false; beep(); toast('Die Zeit ist um. Hände weg!'); }
  $('cTime').textContent = lim ? mmss(Math.ceil(lim - Math.min(lim, spent()))) : mmss(Math.floor(s)); $('cStart').textContent = clock.run ? (ch.uhr ? 'Stopp' : 'Pause') : clock.sum ? 'Weiter' : 'Los'; $('cStart').disabled = !!lim && !clock.run && clock.sum >= lim; if (clock.run) tick = setInterval(clockDraw, 250); }
$('cStart').onclick = () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {} if (clock.run) { clock.sum = spent(); clock.run = false; if (ch.uhr) $('cVal').value = mmss(clock.sum); } else { clock.t0 = Date.now(); clock.run = true; navigator.wakeLock?.request('screen').catch(() => {}); } clockDraw(); };
$('cReset').onclick = () => { clock = { run: false, t0: 0, sum: 0, id: ch.id }; clockDraw(); };
function chalClose() { clearInterval(tick); $('chal').hidden = true; ch = null; document.body.style.overflow = ''; chalList(); }
$('cBack').onclick = chalClose; $('cHelp').onclick = () => { const g = byId.get(ch.hilfe); backTo = ch.id; $('chal').hidden = true; openModel(g); };
let backTo = ''; $('dBack').onclick = () => { const b = game?.id || backTo; backTo = ''; close(); if (b) chalOpen(b); };
$('cPlay').onclick = () => { const c = ch, g = byId.get(c.modell); ch = null; clearInterval(tick); $('chal').hidden = true; openModel(g); simStart({ id: c.id, spiel: c.spiel }); };
$('cForm').onsubmit = async e => { e.preventDefault(); const c = ch, who = $('cWho').value.trim(), raw = $('cVal').value.trim().replace(',', '.'); let v = c.einheit === 'Zeit' && /^\d+:\d{1,2}$/.test(raw) ? raw.split(':').reduce((a, b) => a * 60 + +b, 0) : raw ? Number(raw) : NaN; if (!who) return $('cWho').focus(); if (!(v > 0) || v > 1e5) { toast(c.einheit === 'Zeit' ? 'Gib die Zeit so ein: 2:35' : 'Gib eine Zahl größer als null ein.'); return $('cVal').focus(); }
  if (/Steine|Bücher/.test(c.einheit)) v = Math.round(v); const old = best(c)[0], o = { id: newId(), kind: 'score', ch: c.id, who, val: v, t: Date.now() }; try { await persist(o); } catch { return; } if (!scores.some(s => s.id === o.id)) scores.push(o); ls.set('kapla-wer', who); $('cVal').value = ''; if (c.spiel) $('cForm').hidden = true; chalDraw(); toast(!old || (c.weniger ? v < old.val : v > old.val) ? `Neuer Rekord für ${who}!` : 'Eingetragen.'); };
$('nUnit').onchange = () => $('nMinL').hidden = $('nUnit').value === 'Zeit';
$('cNew').onsubmit = async e => { e.preventDefault(); const n = $('nName').value.trim(); if (!n) return; const o = mkChal(newId(), n, $('nText').value.trim(), $('nUnit').value, +$('nMin').value || 0, Date.now()); try { await persist(o); } catch { return; } if (!ownCh.some(q => q.id === o.id)) ownCh.push(o); e.target.reset(); $('nMinL').hidden = false; chalOpen(o.id); };
$('cDel').onclick = async () => { if ($('cDel').textContent === 'Challenge löschen') return $('cDel').textContent = 'Wirklich löschen? Auch die Bestenliste geht verloren.'; const id = ch.id; try { const s = await Store; await queue.catch(() => {}); for (const q of scores.filter(q => q.ch === id)) await s.del(q.id); await s.del(id); scores = scores.filter(q => q.ch !== id); ownCh = ownCh.filter(q => q.id !== id); chalClose(); toast('Gelöscht.'); } catch { toast('Löschen hat nicht geklappt.'); } };

// ---------- Baukasten ----------
let E = null;
function edit(m, o) { simStop(); flush(); E = { list: m.bricks.map(b => ({ ...b })), labels: [...m.labels], base: m.bricks.length, name: m.name, text: m.text, tip: m.tip, own: o, shot: m.shot, g: { x: 0, z: 0, o: 'f', r: 0 } }; progFlush(); cur = own = null; awake(); $('detail').hidden = true; $('editor').hidden = false; $('editor').scrollTop = 0; document.body.style.overflow = 'hidden'; mount($('eStage'), E.list, (x, z) => { E.g.x = Math.round(x * 2) / 2; E.g.z = Math.round(z * 2) / 2; ed(); }); ed(); }
function ed() { const g = E.g; g.y = K.drop(E.list, g); g.s = 1e6; const wob = K.check(E.list), ok = !K.check([...E.list, g]).includes(E.list.length); show(E.list, 1e7, wob); V?.ghost(g, ok);
  $('eInfo').innerHTML = `<b>${count(E.list.length)}</b>${wob.length ? `, <span class="bad">${wob.length} davon kippen</span>` : ''}. ${ok ? 'Dieser Stein liegt sicher.' : '<span class="bad">Dieser Stein würde kippen.</span>'}`;
  all('#eKind button').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === g.o)); $('eUndo').disabled = !E.list.length; $('ePut').disabled = E.list.length >= 1000; }
$('ePut').onclick = () => { const { x, z, o, r, y } = E.g; E.list.push({ x, z, o, r, y, s: 0 }); ed(); const h = K.top(E.g); if (h > (E.seen || 10)) { E.seen = h + 12; V?.refit([...E.list, { ...E.g, y: E.g.y + 12 }]); } };
$('eUndo').onclick = () => { E.list.pop(); E.base = Math.min(E.base, E.list.length); ed(); };
$('eKind').onclick = e => { const o = e.target.dataset.o; if (o) { E.g.o = o; ed(); } };
all('[data-r]').forEach(b => b.onclick = () => { E.g.r = (E.g.r + +b.dataset.r) % 180; ed(); });
all('[data-m]').forEach(b => b.onclick = () => { const [a, c] = b.dataset.m.split(',').map(Number), q = Math.round((V?.yaw || 0) / (Math.PI / 2)) * Math.PI / 2, s = Math.round(Math.sin(q)), k = Math.round(Math.cos(q)); E.g.x += a * k + c * s; E.g.z += c * k - a * s; ed(); });
function edEnd() { $('editor').hidden = true; E = null; V?.ghost(null); document.body.style.overflow = ''; mineDraw(); if (tab === 'ideen') ideaShow(); }
let sureT; $('eBack').onclick = () => { if (E.list.length !== E.base && $('eBack').textContent === 'Abbrechen') { $('eBack').textContent = 'Verwerfen?'; clearTimeout(sureT); sureT = setTimeout(() => $('eBack').textContent = 'Abbrechen', 3000); return; } $('eBack').textContent = 'Abbrechen'; edEnd(); };
$('eSave').onclick = async () => { if (!E.list.length) return toast('Setze zuerst einen Stein.'); const X = E, bricks = X.list.map(b => ({ ...b })), last = bricks[X.base - 1], labels = X.base ? X.labels.slice(0, last.s + 1) : [];
  let y = null, n = 0; const name = o => ({ f: 'flach', e: 'auf der Kante', u: 'hochkant' })[o]; bricks.slice(X.base).forEach(b => { const k = b.o + b.y; if (k !== y || n >= 4) { labels.push(''); y = k; n = 0; } n++; b.s = labels.length - 1; labels[b.s] = `${count(n)} ${name(b.o)} setzen${b.y ? `, Höhe ${cm(b.y)}` : ' (Boden)'}`; });
  $('eSave').disabled = true; try { let o; if (X.own) { const { th, ...c } = X.own; o = { ...c, data: pack({ bricks, labels }) }; await persist(o); mine = mine.map(q => q.id === o.id ? o : q); } else o = await add({ name: X.name || 'Mein Entwurf', text: X.text, tip: X.tip, bricks, labels }, X.shot ? { photo: await photoRef(X.shot) } : {}); edEnd(); openOwn(o); toast('Gespeichert unter „Meine“.'); } catch { toast('Speichern hat nicht geklappt.'); } $('eSave').disabled = false; };
$('blank').onclick = $('blank2').onclick = () => edit({ bricks: [], labels: [] }, null); $('dEdit').onclick = () => edit(cur, own);

// ---------- Sicherung ----------
$('exp').onclick = async () => { const data = JSON.stringify({ kapla: 1, staende: [...progs.values()], tagebuch: tags.map(o => ({ ...o, photo: String(o.photo || '').startsWith('data:') ? o.photo : '' })), ergebnisse: scores, challenges: ownCh, bauten: mine.map(({ th, ...o }) => ({ ...o, photo: String(o.photo || '').startsWith('data:') ? o.photo : '' })) }), filename = 'kapla-sicherung.json'; const d = await use('downloads');
  try { if (d) await d.save({ filename, data }); else if (!window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click(); } else toast('Sichern ist hier nicht möglich.'); } catch { toast('Die Sicherung wurde nicht gespeichert.'); } };
$('imp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const j = JSON.parse(await f.text()); if (!Array.isArray(j.bauten)) throw 0; let n = 0; const okId = i => /^[\w-]{3,40}$/.test(i);
  for (const c of (Array.isArray(j.challenges) ? j.challenges : []).slice(0, 100)) if (okId(c.id) && !chals().some(q => q.id === c.id) && ['cm', 'Steine', 'Zeit'].includes(c.einheit)) { const o = mkChal(c.id, String(c.name || '').slice(0, 60), String(c.text || '').slice(0, 500), c.einheit, +c.minuten || 0, +c.t || Date.now()); await persist(o); if (!ownCh.some(q => q.id === o.id)) ownCh.push(o); n++; }
  for (const c of (Array.isArray(j.ergebnisse) ? j.ergebnisse : []).slice(0, 1000)) if (okId(c.id) && okId(c.ch) && Number.isFinite(c.val) && !scores.some(q => q.id === c.id)) { const o = { id: c.id, kind: 'score', ch: c.ch, who: String(c.who || '?').slice(0, 24), val: c.val, t: +c.t || Date.now() }; await persist(o); if (!scores.some(q => q.id === o.id)) scores.push(o); n++; }  const s = await Store;
  for (const p of (Array.isArray(j.staende) ? j.staende : []).slice(0, 200)) if (okId(p.of) && !progs.has(p.of) && [p.s, p.l, p.b, p.n, p.m].every(v => Number.isInteger(v) && v >= 0)) { const o = { id: 'p-' + p.of, kind: 'prog', of: p.of, name: String(p.name || '').slice(0, 80), s: p.s, l: p.l, b: p.b, n: p.n, m: p.m, t: +p.t || Date.now() }; await persist(o); progs.set(o.of, o); n++; }
  for (const p of (Array.isArray(j.tagebuch) ? j.tagebuch : []).slice(0, 2000)) if (okId(p.id) && okId(p.of) && !tags.some(q => q.id === p.id)) { const z = v => Number.isInteger(v) && v >= 0 ? v : 0, o = { id: p.id, kind: 'tag', of: p.of, name: String(p.name || '').slice(0, 80), note: String(p.note || '').slice(0, 1000), s: z(p.s), m: z(p.m), b: z(p.b), n: z(p.n), t: +p.t || Date.now(), photo: '' };
    if (/^data:image\/jpeg;base64,/.test(p.photo)) { const t = atob(p.photo.split(',')[1]); o.photo = await photoRef(new Blob([Uint8Array.from(t, c => c.charCodeAt(0))], { type: 'image/jpeg' })).catch(() => ''); } if (!o.photo && !o.note) continue; await persist(o); if (!tags.some(q => q.id === o.id)) tags.push(o); n++; }
  for (const o of j.bauten.slice(0, 500)) { const m = unpack(o); m.bricks = m.bricks.filter(b => K.DIM[b.o] && [b.x, b.z, b.y, b.r, b.s].every(Number.isFinite)).slice(0, 1000); m.labels = (m.labels || []).map(String); let photo = ''; if (/^data:image\/jpeg;base64,/.test(o.photo)) { const t = atob(o.photo.split(',')[1]); photo = await photoRef(new Blob([Uint8Array.from(t, c => c.charCodeAt(0))], { type: 'image/jpeg' })).catch(() => ''); }
    if (mine.some(q => q.id === o.id)) continue; await add({ name: String(o.name || '').slice(0, 80), text: String(o.text || ''), tip: String(o.tip || ''), ...m }, { id: /^[\w-]{3,40}$/.test(o.id) ? o.id : newId(), note: String(o.note || ''), done: !!o.done, photo }); n++; } mineDraw(); contDraw(); toast(n ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'} geladen.` : 'Alles davon ist schon da.'); } catch { toast('Diese Datei ist keine Kapla-Sicherung.'); } };

// ---------- Start ----------
$('tech').innerHTML = techs.map(g => card(g, count(g.n))).join(''); watchCards($('tech')); gallery(); heroDraw(); $('analyse').hidden = $('hintL').hidden = true; $('where').textContent = 'Lädt …';
Store.then(s => { src = s.src; $('where').textContent = s.cloud ? 'Privat in deinem Claude-Konto gespeichert, auf allen deinen Geräten.' : 'Nur auf diesem Gerät gespeichert.';
  s.watch(L => { if (!L) return toast('Deine Bauten konnten nicht geladen werden.'); scores = L.filter(o => o.kind === 'score'); ownCh = L.filter(o => o.kind === 'chal'); chalDraw(); const wait = progT && prog(); progs = new Map(L.filter(o => o.kind === 'prog').map(o => [o.of, o])); if (wait) progs.set(wait.of, wait); tags = L.filter(o => o.kind === 'tag').map(o => film && film.dirty && film.cur?.id === o.id ? film.cur : o); tagDraw(); bookDraw(); mine = L.filter(o => !o.kind).sort((a, b) => b.t - a.t).map(o => own?.id === o.id ? own : o); contDraw(); if (!cur && !E) mineDraw(); }); }).catch(() => $('where').textContent = 'Speichern ist in diesem Browser nicht möglich.');
use('sample').then(async s => { sample = s; $('askBox').hidden = !s; if (s) { const l = await s.limits().catch(() => null); $('analyse').hidden = $('hintL').hidden = !l?.images; if (shot && l?.images) $('shotState').textContent = ''; } });
const boot = d => { if (d?.wish) $('wish').value = d.wish; if (d?.word) $('word').value = d.word; if (d?.find) { $('find').value = d.find; gallery(); } if (d?.hint) $('hint').value = d.hint; go(d?.tab || location.hash.slice(1) || 'entdecken', false); if (d?.chal) { clock = d.chal.clock; chalOpen(d.chal.id); } if (d?.E) { edit({ bricks: d.E.list, labels: d.E.labels, name: d.E.name, text: d.E.text, tip: d.E.tip }, d.E.own); E.base = d.E.base; E.g = d.E.g; ed(); } };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ tab, wish: $('wish').value, word: $('word').value, find: $('find').value, chal: ch && { id: ch.id, clock },  hint: $('hint').value, E: E && { ...E, shot: null } })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
addEventListener('pagehide', () => { flush(); progFlush(); filmSave(); });
}
