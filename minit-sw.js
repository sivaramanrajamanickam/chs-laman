// Penjana Minit Curai — service worker: halaman & pustaka Word/PDF tetap boleh dibuka tanpa talian.
// Hanya menyentuh halaman minit-curai dan aset statiknya; /api/ dan halaman lain tidak disentuh.
const C = "chs-minit-v2";
const B = new URL("./", location).pathname;   // folder laman (berfungsi juga jika laman dalam subfolder di pelayan sekolah)
const PAGE = B + "minit-curai";
const ASSETS = ["vendor/docx.iife.js", "vendor/pdfmake.min.js", "vendor/vfs_fonts.js", "crest-128.png", "favicon.png",
  "opr/lencana-chs.png", "opr/logo-kpm.png", "fonts/playfair-display-latin-700-normal.woff2",
  "fonts/source-sans-3-latin-400-normal.woff2", "fonts/source-sans-3-latin-600-normal.woff2", "fonts/source-sans-3-latin-700-normal.woff2"].map(a => B + "assets/" + a);
const plain = r => r.redirected ? r.blob().then(b => new Response(b, { status: 200, headers: r.headers })) : r;
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => Promise.all([PAGE].concat(ASSETS).map(u =>
  fetch(u, { credentials: "same-origin" }).then(plain).then(r => r.ok ? c.put(u, r) : null).catch(() => null)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("chs-minit-") && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.includes("/api/") || u.pathname.endsWith(".php")) return;
  const isPage = u.pathname === PAGE || u.pathname === PAGE + ".html";
  if (isPage) {   // rangkaian dahulu (versi terkini), cache jika luar talian
    e.respondWith(fetch(e.request).then(plain).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(PAGE, cp)); } return r; })
      .catch(() => caches.match(PAGE).then(r => r || new Response("Luar talian", { status: 503 }))));
  } else if (ASSETS.includes(u.pathname)) {   // cache dahulu
    e.respondWith(caches.match(u.pathname).then(r => r || fetch(e.request).then(plain).then(n => { if (n.ok) { const cp = n.clone(); caches.open(C).then(c => c.put(u.pathname, cp)); } return n; })));
  }
});
