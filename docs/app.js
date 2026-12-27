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
  const place = (o, b) => { const [l, w, h] = K.DIM[b.o]; o.position.set(b.x, b.y + h / 2, b.z); o.rotation.set(0, -b.r * K.RAD, 0); o.scale.set(l - .06, h - .04, w - .06); o.updateMatrix(); };
  let yaw = .6, pitch = .42, dist = 90, mid = new THREE.Vector3(), host = null, tap = null, dirty = false;
  const tone = i => [0xf3d29b, 0xeec688, 0xf6dbab, 0xe9be7e][(i * 7) % 4];
  function set(list, step = Infinity, bad = []) {
    let n = 0; const B = new Set(bad);
    list.forEach((b, i) => { if (b.s > step || n >= MAX) return; place(M, b); inst.setMatrixAt(n, M.matrix); col.setHex(B.has(i) ? 0xb0124f : b.s === step ? 0xff6a3c : tone(i)).convertSRGBToLinear(); inst.setColorAt(n, col);
      for (let k = 0; k < 24; k++) { v.fromArray(unit, k * 3).applyMatrix4(M.matrix).toArray(edgePos, n * 72 + k * 3); } n++; });
    inst.count = n; inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    eg.setDrawRange(0, n * 24); eg.attributes.position.needsUpdate = true; draw();
  }
  // Einsturz: Lage aus der Simulation übernehmen
  const ballM = [0, 1, 2, 3, 4, 5, 6, 7].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshLambertMaterial({ color: new THREE.Color(0xe8431a).convertSRGBToLinear() })); m.castShadow = true; m.visible = false; S.add(m); return m; });
  function pose(list, sim) {
    list.forEach((b, i) => { const q = sim.pose(i), [l, w, h] = K.DIM[b.o]; if (q) { M.position.copy(q.p); M.quaternion.copy(q.q); M.scale.set(l - .06, h - .04, w - .06); } else M.scale.set(0, 0, 0); M.updateMatrix(); inst.setMatrixAt(i, M.matrix); for (let k = 0; k < 24; k++) v.fromArray(unit, k * 3).applyMatrix4(M.matrix).toArray(edgePos, i * 72 + k * 3); });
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
  return { set, mount, thumb, size, pose, noBalls() { ballM.forEach(m => m.visible = false); }, get yaw() { return yaw; }, ghost(b, ok) { ghost.visible = !!b; if (b) { place(ghost, b); ghost.material.color.setHex(ok ? 0xff6a3c : 0xb0124f).convertSRGBToLinear(); } draw(); }, refit(list) { fit(list, host.clientWidth / host.clientHeight); draw(); } };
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
  const push = async () => cb(await tx('readonly', s => s.getAll()));
  navigator.storage?.persist?.().catch(() => {});
  return { cloud: false, photos: true, watch: f => { cb = f; push().catch(() => f(null)); }, save: async o => { await tx('readwrite', s => s.put(o)); await push(); }, del: async id => { await tx('readwrite', s => s.delete(id)); await push(); },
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
  $('none').hidden = mine.length > 0; $('exp').disabled = !mine.length && !scores.length && !ownCh.length;
  $('mine').innerHTML = mine.map(o => { const m = unpack(o); if (V && m.bricks.length && !o.photo) { const k = o.id + o.data.length; o.th = thumbs[k] ||= V.thumb(m.bricks); }
    return card(o, (m.bricks.length ? count(m.bricks.length) : 'Nur Foto') + (o.done ? ', gebaut' : ''), o.photo ? `<img class="ph" src="${esc(src(o.photo))}" alt="">` : o.th ? `<img src="${o.th}" alt="">` : ''); }).join('');
  V?.size(); if (cur) stepTo(step); else if (tab === 'ideen' && now && $('editor').hidden) show(now.bricks);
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
let cur = null, own = null, step = 0, bad = [];
function openModel(m, o = null) {
  simStop(); cur = m; own = o; bad = K.check(m.bricks); $('dSim').hidden = !m.bricks.length || !V; $('detail').hidden = false; $('detail').scrollTop = 0; document.body.style.overflow = 'hidden';
  const has = m.bricks.length > 0; $('dStage').hidden = !has; all('.steps,dl', $('detail')).forEach(e => e.hidden = !has); $('dNow').hidden = !has;
  $('dTitle').textContent = m.name; $('dSave').hidden = !!o; $('own').hidden = !o; $('oDel').hidden = !o; $('oDel').textContent = 'Löschen'; $('dEdit').textContent = has ? 'Im Baukasten weiterbauen' : 'Im Baukasten nachbauen';
  $('dN').textContent = m.bricks.length; const sz = K.size(m.bricks); $('dH').textContent = cm(sz.h); $('dL').textContent = cm(sz.l); $('dB').textContent = cm(sz.b); $('dText').textContent = m.text || ''; $('dText').hidden = !m.text; $('dTip').textContent = m.tip || ''; $('dTip').hidden = !m.tip;
  $('dCheck').hidden = !has; $('dCheck').className = bad.length ? 'bad' : 'soft'; $('dCheck').textContent = bad.length ? `Statik-Check: ${count(bad.length)} ${bad.length === 1 ? 'würde' : 'würden'} kippen (dunkelrot markiert). Stütze sie ab oder verschiebe sie.` : 'Statik-Check bestanden: rechnerisch liegt jeder Stein sicher auf.';
  $('dFix').hidden = !(bad.length && m.ai && sample); $('dFix').disabled = false;
  $('dStep').max = Math.max(1, m.labels.length); if (has) mount($('dStage'), m.bricks);
  if (o) { $('oName').value = o.name; $('oNote').value = o.note || ''; $('oDone').checked = !!o.done; $('oPic').hidden = !o.photo; if (o.photo) $('oPic').src = src(o.photo); }
  stepTo(m.labels.length - 1, true);
}
const openOwn = o => openModel({ ...unpack(o), name: o.name, text: o.text, tip: o.tip }, o);
function stepTo(i, whole) { if (!cur) return; const n = cur.labels.length; step = Math.max(0, Math.min(n - 1, i)); $('dStep').value = step + 1; const last = step === n - 1;
  if (whole) { show(cur.bricks, Infinity, bad); $('dNow').textContent = `Fertiger Bau, ${n} ${n === 1 ? 'Schritt' : 'Schritte'}. Tippe auf ›, um von vorn zu beginnen.`; } else { show(cur.bricks, step, bad); $('dNow').textContent = `${step + 1}/${n}  ${cur.labels[step] || ''}`; }
  cur.whole = !!whole; $('dPrev').disabled = !whole && step === 0; $('dK').textContent = whole ? '–' : cur.bricks.filter(b => b.s === step).length; $('dNext').textContent = !whole && last ? '✓' : '›'; $('dNext').setAttribute('aria-label', !whole && last ? 'Fertigen Bau zeigen' : 'Nächster Schritt'); }
$('dNext').onclick = () => cur.whole ? stepTo(0) : step === cur.labels.length - 1 ? stepTo(step, true) : stepTo(step + 1);
$('dPrev').onclick = () => cur.whole ? stepTo(step) : stepTo(step - 1); $('dStep').oninput = e => stepTo(e.target.value - 1);
function close() { simStop(); flush(); $('detail').hidden = true; cur = own = null; document.body.style.overflow = ''; mineDraw(); if (tab === 'ideen') ideaShow(); }
$('dSave').onclick = async () => { $('dSave').disabled = true; try { const o = await add(cur, cur.shot ? { photo: await photoRef(cur.shot) } : {}); toast('Gespeichert unter „Meine“.'); openOwn(o); } catch { toast('Speichern hat nicht geklappt.'); } $('dSave').disabled = false; };
$('dFix').onclick = async () => { const m = cur, b = $('dFix'); b.disabled = true; $('dCheck').textContent = 'Claude überarbeitet den Plan.'; try {
  const list = bad.slice(0, 25).map(i => { const q = m.bricks[i]; return `x${r3(q.x)} z${r3(q.z)} Höhe ${r3(q.y)} Lage ${q.o}: ${m.labels[q.s]}`; }).join('\n');
  const n = toModel(await sample.json(`${SPEC}\n\nDieser Plan "${m.name}" ist instabil. Teile: ${JSON.stringify(m.parts)}\nDiese Steine kippen:\n${list}\nKorrigiere den Plan so, dass alles sicher aufliegt, und erhalte die Form. ${FORM}`, { cache: false }), 1000);
  n.shot = m.shot; if (cur !== m) return; if (!n.bricks.length) throw 0; if (K.check(n.bricks).length >= bad.length) { openModel(m); toast('Die Überarbeitung war nicht stabiler. Der alte Plan bleibt.'); } else openModel(n); } catch (e) { if (cur === m) { $('dCheck').textContent = why(e); b.disabled = false; } } };
// eigene Angaben sichern
let dirtyOwn = false; function flush() { if (!own || !dirtyOwn) return; dirtyOwn = false; Object.assign(own, { name: $('oName').value.trim() || 'Mein Bau', note: $('oNote').value, done: $('oDone').checked }); $('dTitle').textContent = own.name; const { th, ...o } = own; const i = mine.findIndex(q => q.id === o.id); if (i >= 0) mine[i] = own; persist(o).catch(() => {}); }
let noteT; for (const i of ['oName', 'oNote', 'oDone']) { $(i).addEventListener('input', () => { dirtyOwn = true; clearTimeout(noteT); noteT = setTimeout(flush, 900); }); $(i).addEventListener('change', flush); }
$('oCam').onchange = async e => { const f = e.target.files[0], o = own; e.target.value = ''; if (!f || !o) return; try { const p = await photoRef(await shrink(f)); if (!p) throw 0; const old = o.photo; o.photo = p; const { th, ...c } = o; await persist(c); if (old) (await Store).drop(old).catch(() => {}); if (own === o) { $('oPic').src = src(p); $('oPic').hidden = false; } } catch { toast('Das Foto konnte nicht gespeichert werden.'); } };
$('oDel').onclick = async () => { if ($('oDel').textContent === 'Löschen') return $('oDel').textContent = 'Wirklich löschen?'; const o = own; dirtyOwn = false; clearTimeout(noteT); try { const s = await Store; await queue.catch(() => {}); await s.del(o.id); if (o.photo) s.drop(o.photo)?.catch(() => {}); mine = mine.filter(q => q.id !== o.id); close(); toast('Gelöscht.'); } catch { toast('Löschen hat nicht geklappt.'); } };

// ---------- Umwerfen ----------
let sim = null, tool = 'gross', game = null, simRun = 0;
function simStop() { simRun++; if (sim) { sim.free(); sim = null; } game = null; V?.noBalls(); $('simBox').hidden = true; $('dBody').hidden = false; $('dStage').style.height = ''; }
async function simStart(g) {
  const m = cur, run = ++simRun; game = g ? { ...g, n: 0, over: false } : null; if (sim) { sim.free(); sim = null; } if (g) tool = g.spiel === 'zieh' ? 'zieh' : 'gross';
  $('dBody').hidden = true; $('simBox').hidden = false; $('detail').scrollTop = 0; $('sDone').hidden = true; $('sTool').hidden = $('sShake').hidden = !!g; $('sEnd').textContent = g ? 'Zurück zur Challenge' : 'Zurück zur Anleitung'; $('sText').textContent = 'Die Physik wird geladen.';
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
function edit(m, o) { simStop(); flush(); E = { list: m.bricks.map(b => ({ ...b })), labels: [...m.labels], base: m.bricks.length, name: m.name, text: m.text, tip: m.tip, own: o, shot: m.shot, g: { x: 0, z: 0, o: 'f', r: 0 } }; cur = own = null; $('detail').hidden = true; $('editor').hidden = false; $('editor').scrollTop = 0; document.body.style.overflow = 'hidden'; mount($('eStage'), E.list, (x, z) => { E.g.x = Math.round(x * 2) / 2; E.g.z = Math.round(z * 2) / 2; ed(); }); ed(); }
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
$('exp').onclick = async () => { const data = JSON.stringify({ kapla: 1, ergebnisse: scores, challenges: ownCh, bauten: mine.map(({ th, ...o }) => ({ ...o, photo: String(o.photo || '').startsWith('data:') ? o.photo : '' })) }), filename = 'kapla-sicherung.json'; const d = await use('downloads');
  try { if (d) await d.save({ filename, data }); else if (!window.claude) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click(); } else toast('Sichern ist hier nicht möglich.'); } catch { toast('Die Sicherung wurde nicht gespeichert.'); } };
$('imp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const j = JSON.parse(await f.text()); if (!Array.isArray(j.bauten)) throw 0; let n = 0; const okId = i => /^[\w-]{3,40}$/.test(i);
  for (const c of (Array.isArray(j.challenges) ? j.challenges : []).slice(0, 100)) if (okId(c.id) && !chals().some(q => q.id === c.id) && ['cm', 'Steine', 'Zeit'].includes(c.einheit)) { const o = mkChal(c.id, String(c.name || '').slice(0, 60), String(c.text || '').slice(0, 500), c.einheit, +c.minuten || 0, +c.t || Date.now()); await persist(o); if (!ownCh.some(q => q.id === o.id)) ownCh.push(o); n++; }
  for (const c of (Array.isArray(j.ergebnisse) ? j.ergebnisse : []).slice(0, 1000)) if (okId(c.id) && okId(c.ch) && Number.isFinite(c.val) && !scores.some(q => q.id === c.id)) { const o = { id: c.id, kind: 'score', ch: c.ch, who: String(c.who || '?').slice(0, 24), val: c.val, t: +c.t || Date.now() }; await persist(o); if (!scores.some(q => q.id === o.id)) scores.push(o); n++; } const s = await Store;
  for (const o of j.bauten.slice(0, 500)) { const m = unpack(o); m.bricks = m.bricks.filter(b => K.DIM[b.o] && [b.x, b.z, b.y, b.r, b.s].every(Number.isFinite)).slice(0, 1000); m.labels = (m.labels || []).map(String); let photo = ''; if (/^data:image\/jpeg;base64,/.test(o.photo)) { const t = atob(o.photo.split(',')[1]); photo = await photoRef(new Blob([Uint8Array.from(t, c => c.charCodeAt(0))], { type: 'image/jpeg' })).catch(() => ''); }
    if (mine.some(q => q.id === o.id)) continue; await add({ name: String(o.name || '').slice(0, 80), text: String(o.text || ''), tip: String(o.tip || ''), ...m }, { id: /^[\w-]{3,40}$/.test(o.id) ? o.id : newId(), note: String(o.note || ''), done: !!o.done, photo }); n++; } mineDraw(); toast(n ? `${n} ${n === 1 ? 'Eintrag' : 'Einträge'} geladen.` : 'Alles davon ist schon da.'); } catch { toast('Diese Datei ist keine Kapla-Sicherung.'); } };

// ---------- Start ----------
$('tech').innerHTML = techs.map(g => card(g, count(g.n))).join(''); watchCards($('tech')); gallery(); heroDraw(); $('analyse').hidden = $('hintL').hidden = true; $('where').textContent = 'Lädt …';
Store.then(s => { src = s.src; $('where').textContent = s.cloud ? 'Privat in deinem Claude-Konto gespeichert, auf allen deinen Geräten.' : 'Nur auf diesem Gerät gespeichert.';
  s.watch(L => { if (!L) return toast('Deine Bauten konnten nicht geladen werden.'); scores = L.filter(o => o.kind === 'score'); ownCh = L.filter(o => o.kind === 'chal'); chalDraw(); mine = L.filter(o => !o.kind).sort((a, b) => b.t - a.t).map(o => own?.id === o.id ? own : o); if (!cur && !E) mineDraw(); }); }).catch(() => $('where').textContent = 'Speichern ist in diesem Browser nicht möglich.');
use('sample').then(async s => { sample = s; $('askBox').hidden = !s; if (s) { const l = await s.limits().catch(() => null); $('analyse').hidden = $('hintL').hidden = !l?.images; if (shot && l?.images) $('shotState').textContent = ''; } });
const boot = d => { if (d?.wish) $('wish').value = d.wish; if (d?.word) $('word').value = d.word; if (d?.find) { $('find').value = d.find; gallery(); } if (d?.hint) $('hint').value = d.hint; go(d?.tab || location.hash.slice(1) || 'entdecken', false); if (d?.chal) { clock = d.chal.clock; chalOpen(d.chal.id); } if (d?.E) { edit({ bricks: d.E.list, labels: d.E.labels, name: d.E.name, text: d.E.text, tip: d.E.tip }, d.E.own); E.base = d.E.base; E.g = d.E.g; ed(); } };
const hot = window.claude?.hot; hot?.snapshot?.(() => ({ tab, wish: $('wish').value, word: $('word').value, find: $('find').value, chal: ch && { id: ch.id, clock },  hint: $('hint').value, E: E && { ...E, shot: null } })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
addEventListener('pagehide', flush);
}
