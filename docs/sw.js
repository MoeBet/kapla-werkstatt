const N="kapla-cd07588d",F=["./","index.html","models.js","catalog.js","gross.js","counts.js","three.min.js","sim.js","challenges.js","app.js","rapier.js","manifest.json","icon.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(N).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("kapla-")&&n!==N).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method==="GET")e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
