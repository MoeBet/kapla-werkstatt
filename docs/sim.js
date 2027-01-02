// Einsturz-Simulation. Steine stehen fest, bis sie getroffen werden oder der Statik-Check sagt, dass ihre Stütze fehlt.
// Erst dann werden sie an die Physik (Rapier) übergeben. So bleiben hohe Stapel ruhig stehen.
(function (root) {
const S = .1, DT = 1 / 60, me = typeof document === 'object' && document.currentScript ? document.currentScript.src : '';
let lib; const load = () => lib ||= import(new URL('rapier.js', me).href).then(async R => { await R.init(); return R; }).catch(e => { lib = null; throw e; });
function Sim(R, K, list) {
  const w = new R.World({ x: 0, y: -40, z: 0 }), balls = [], gone = new Set(), loose = new Set(); let since = 0, shake = 0, asked = true, exact = K.check(list, .02, false).length > 0; // nur bei Gegengewichts-Bauten genau rechnen, und nur solange sie heil sind
  const table = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -1, 0)); w.createCollider(R.ColliderDesc.cuboid(200, 1, 200).setFriction(.8), table);
  const owner = new Map(), start = list.map(b => ({ x: b.x, y: b.y + K.DIM[b.o][2] / 2, z: b.z }));
  const body = list.map((b, i) => { const [l, d, h] = K.REAL[b.o], a = -b.r * K.RAD / 2, t = (K.TILT[b.o] || 0) / 2, B = w.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(start[i].x * S, start[i].y * S, start[i].z * S).setRotation({ x: Math.sin(a) * Math.sin(t), y: Math.sin(a) * Math.cos(t), z: Math.cos(a) * Math.sin(t), w: Math.cos(a) * Math.cos(t) }).setAngularDamping(.4));
    const c = w.createCollider(R.ColliderDesc.cuboid(l * S / 2 - .002, h * S / 2 - .001, d * S / 2 - .002).setFriction(.55).setRestitution(.08), B); owner.set(c.handle, i); return B; });
  const free = (i, v) => { if (loose.has(i) || gone.has(i)) return false; loose.add(i); body[i].setBodyType(R.RigidBodyType.Dynamic, true); if (v) body[i].setLinvel(v, true); asked = true; since = 0; return true; };
  // Was hält noch? Wiederholt prüfen, bis der feste Rest für sich allein steht.
  function settle() { asked = false; const t = Date.now(); for (;;) { const ix = list.map((_, i) => i).filter(i => !loose.has(i) && !gone.has(i)), bad = K.check(ix.map(i => list[i]), 0.02, exact); if (!bad.length) break; exact = false; bad.forEach(k => free(ix[k])); if (Date.now() - t > 12) return; } asked = false; }
  function near(i, p, r) { const b = list[i], [l, d, h] = K.DIM[b.o], c = Math.cos(b.r * K.RAD), s = Math.sin(b.r * K.RAD), x = p.x / S - start[i].x, z = p.z / S - start[i].z, y = p.y / S - start[i].y, a = Math.abs(x * c + z * s) - l / 2, q = Math.abs(z * c - x * s) - d / 2, e = Math.abs(y) - h / 2; return Math.hypot(Math.max(0, a), Math.max(0, q), Math.max(0, e)) < r; }
  const X = {
    balls, loose, gone, body,
    ball(from, to, big) { const r = big ? 3.6 : 2, dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, t = Math.hypot(dx, dy, dz) / (big ? 150 : 170);
      const B = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(from.x * S, Math.max(r + .2, from.y) * S, from.z * S).setLinvel(dx * S / t, dy * S / t + 20 * t, dz * S / t).setLinearDamping(.25).setAngularDamping(1.5).setCcdEnabled(true)); w.createCollider(R.ColliderDesc.ball(r * S).setDensity(big ? 4 : 3).setFriction(.5).setRestitution(.2), B); balls.push({ B, r }); since = 0; },
    pull(i) { if (gone.has(i)) return false; gone.add(i); loose.delete(i); w.removeRigidBody(body[i]); asked = true; since = 0; return true; },
    shake() { shake = 90; since = 0; },
    step() {
      if (asked) settle();
      if (shake) { shake--; const a = Math.sin(shake * .55) * .13 * Math.min(1, shake / 15); table.setNextKinematicTranslation({ x: a, y: -1, z: a * .5 }); if (shake === 84) list.forEach((_, i) => free(i)); }
      for (const { B, r } of balls) { const p = B.translation(), v = B.linvel(), sp = Math.hypot(v.x, v.y, v.z); if (sp > 1.5) for (let i = 0; i < list.length; i++) if (!loose.has(i) && !gone.has(i) && near(i, p, r + .5 + sp * DT / S)) free(i); }
      w.step(); since += DT;
      const hit = []; for (const i of loose) { const v = body[i].linvel(), sp = Math.hypot(v.x, v.y, v.z); if (sp < 2.2) continue; w.contactPairsWith(body[i].collider(0), c => { const j = owner.get(c.handle); if (j !== undefined && !loose.has(j)) hit.push([j, v]); }); }
      for (const [j, v] of hit) free(j, { x: v.x * .4, y: Math.min(0, v.y) * .3, z: v.z * .4 });
    },
    pose: i => { if (gone.has(i)) return null; const p = body[i].translation(); return { p: { x: p.x / S, y: p.y / S, z: p.z / S }, q: body[i].rotation() }; },
    ballPose: b => { const p = b.B.translation(); return { x: p.x / S, y: p.y / S, z: p.z / S, r: b.r }; },
    fallen() { let n = 0; for (const i of loose) { const p = body[i].translation(); if (Math.hypot(p.x / S - start[i].x, p.y / S - start[i].y, p.z / S - start[i].z) > 1.5) n++; } return n; },
    get calm() { return !shake && !asked && (since > 9 || since > .8 && [...loose].every(i => { const v = body[i].linvel(); return Math.hypot(v.x, v.y, v.z) < .25; }) && balls.every(b => { const v = b.B.linvel(); return Math.hypot(v.x, v.y, v.z) < 1; })); },
    free: () => w.free()
  };
  return X;
}
root.SIM = { Sim, load };
})(typeof module === 'object' ? module.exports : window);
