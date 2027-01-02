/* =====================================================================
   PEMBANTU LAMAN CHS  –  penyunting laman mesra pentadbir
   - Pilih butang / kotak / seksyen, seret untuk pindah
   - Tambah / padam butang & seksyen, tukar teks & pautan
   - Setiap perubahan = sandaran automatik (Undo / Redo / Sejarah / Versi asal)
   - Muat turun halaman yang telah disunting untuk simpan kekal
   Fail ini berdiri sendiri. Tiada sambungan internet diperlukan.
   ===================================================================== */
(function () {
  "use strict";
  if (window.__chsEditor) return; window.__chsEditor = true;

  var MAIN = document.querySelector('[jsname="ZBtY8b"]') || document.body;
  var PAGE = decodeURIComponent((location.pathname.split("/").pop() || "home.html").split("?")[0]);
  if (!/\.html?$/i.test(PAGE)) PAGE = PAGE + ".html";   /* Cloudflare: /kurikulum -> kurikulum.html */
  if (PAGE === "index.html") PAGE = "home.html";
  var LOCAL = location.protocol === "file:";
  var MAX_SNAPS = 150;

  /* ------------------------------------------------------------------ storage */
  var mem = { snaps: [], current: {} };
  var Store = (function () {
    var dbp = null;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        try {
          var r = indexedDB.open("chs-editor", 1);
          r.onupgradeneeded = function () {
            var d = r.result;
            var s = d.createObjectStore("snaps", { keyPath: "id", autoIncrement: true });
            s.createIndex("page", "page");
            d.createObjectStore("current");
          };
          r.onsuccess = function () { res(r.result); };
          r.onerror = function () { rej(r.error); };
        } catch (e) { rej(e); }
      });
      return dbp;
    }
    function req(store, mode, fn) {
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var t = d.transaction(store, mode), out = fn(t.objectStore(store));
          t.oncomplete = function () { res(out && "result" in out ? out.result : out); };
          t.onerror = function () { rej(t.error); };
        });
      });
    }
    return {
      add: function (snap) {
        return req("snaps", "readwrite", function (s) { return s.add(snap); })
          .catch(function () { snap.id = mem.snaps.length + 1; mem.snaps.push(snap); return snap.id; });
      },
      list: function (page) {
        return req("snaps", "readonly", function (s) { return s.index("page").getAll(page); })
          .catch(function () { return mem.snaps.filter(function (x) { return x.page === page; }); });
      },
      all: function () {
        return req("snaps", "readonly", function (s) { return s.getAll(); }).catch(function () { return mem.snaps; });
      },
      del: function (id) { return req("snaps", "readwrite", function (s) { return s.delete(id); }).catch(function () {}); },
      getCur: function (page) {
        return req("current", "readonly", function (s) { return s.get(page); }).catch(function () { return mem.current[page]; });
      },
      setCur: function (page, v) {
        return req("current", "readwrite", function (s) { return s.put(v, page); }).catch(function () { mem.current[page] = v; });
      },
      delCur: function (page) {
        return req("current", "readwrite", function (s) { return s.delete(page); }).catch(function () { delete mem.current[page]; });
      }
    };
  })();

  /* ------------------------------------------------------------------ helpers */
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) {
      if (k === "on") for (var ev in attrs.on) e.addEventListener(ev, attrs.on[ev]);
      else if (k === "html") e.innerHTML = attrs[k];
      else if (k === "text") e.textContent = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }
  function sha256(str) {
    var data = new TextEncoder().encode(str);
    if (window.crypto && crypto.subtle && window.isSecureContext) return crypto.subtle.digest("SHA-256", data).then(function (b) { return hex(new Uint8Array(b)); });
    return Promise.resolve(hex(sha256js(data)));
  }
  function hex(a) { var o = ""; for (var i = 0; i < a.length; i++) o += (a[i] < 16 ? "0" : "") + a[i].toString(16); return o; }
  function sha256js(m) {
    var K = [], H = [], i, j, p = 0, isP = function (n) { for (var f = 2; f * f <= n; f++) if (n % f === 0) return false; return true; };
    for (var c = 2; p < 64; c++) if (isP(c)) { if (p < 8) H[p] = (Math.pow(c, 1 / 2) * 4294967296) | 0; K[p++] = (Math.pow(c, 1 / 3) * 4294967296) | 0; }
    var l = m.length, n = ((l + 9 + 63) >> 6) << 4, w = new Array(n).fill(0);
    for (i = 0; i < l; i++) w[i >> 2] |= m[i] << (24 - (i % 4) * 8);
    w[l >> 2] |= 0x80 << (24 - (l % 4) * 8); w[n - 1] = l * 8; w[n - 2] = Math.floor(l / 536870912);
    var r = function (x, k) { return (x >>> k) | (x << (32 - k)); }, W = [];
    for (j = 0; j < n; j += 16) {
      var a = H[0], b = H[1], c2 = H[2], d = H[3], e = H[4], f = H[5], g = H[6], hh = H[7];
      for (i = 0; i < 64; i++) {
        W[i] = i < 16 ? w[j + i] | 0 : (r(W[i - 2], 17) ^ r(W[i - 2], 19) ^ (W[i - 2] >>> 10)) + W[i - 7] + (r(W[i - 15], 7) ^ r(W[i - 15], 18) ^ (W[i - 15] >>> 3)) + W[i - 16] | 0;
        var t1 = hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i] | 0, t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c2) ^ (b & c2)) | 0;
        hh = g; g = f; f = e; e = d + t1 | 0; d = c2; c2 = b; b = a; a = t1 + t2 | 0;
      }
      H[0] = H[0] + a | 0; H[1] = H[1] + b | 0; H[2] = H[2] + c2 | 0; H[3] = H[3] + d | 0; H[4] = H[4] + e | 0; H[5] = H[5] + f | 0; H[6] = H[6] + g | 0; H[7] = H[7] + hh | 0;
    }
    var out = new Uint8Array(32); for (i = 0; i < 32; i++) out[i] = (H[i >> 2] >>> (24 - (i % 4) * 8)) & 255; return out;
  }
  function hash(s) { var x = 5381; for (var i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function txt(el) { return (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim(); }
  function now() { var d = new Date(); return d.toLocaleDateString("ms-MY") + " " + d.toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" }); }
  function isUI(el) { return el && el.closest && el.closest(".chs-ui"); }

  function cleanHTML(root) {
    var c = root.cloneNode(true);
    c.querySelectorAll(".chs-ui").forEach(function (n) { n.remove(); });
    c.querySelectorAll(".chs-sel,.chs-hov,.chs-drag,.chs-flash").forEach(function (n) { n.classList.remove("chs-sel", "chs-hov", "chs-drag", "chs-flash"); });
    c.querySelectorAll("[contenteditable]").forEach(function (n) { n.removeAttribute("contenteditable"); });
    return c.innerHTML;
  }
  var ORIGINAL = cleanHTML(MAIN), ORIGINAL_HASH = hash(ORIGINAL);

  /* ------------------------------------------------------------------ history */
  var hist = [], pos = -1;
  function pushHist(label, html) { hist = hist.slice(0, pos + 1); hist.push({ label: label, html: html }); pos = hist.length - 1; }
  function commit(label) {
    var html = cleanHTML(MAIN);
    pushHist(label, html);
    Store.setCur(PAGE, { html: html, base: ORIGINAL_HASH, time: Date.now() });
    Store.add({ page: PAGE, time: Date.now(), label: label, html: html }).then(trim).then(renderHistory);
    toast("✔ " + label + " — sandaran disimpan. ", "Batal (Undo)", undo);
    refresh();
  }
  function trim() {
    return Store.list(PAGE).then(function (l) {
      var extra = l.filter(function (x) { return !x.keep; }).sort(function (a, b) { return a.time - b.time; });
      var cut = extra.length - MAX_SNAPS; for (var i = 0; i < cut; i++) Store.del(extra[i].id);
    });
  }
  function applyHTML(html) { deselect(); MAIN.innerHTML = html; markPlaceholders(); }
  function undo() {
    if (pos <= 0) return toast("Tiada lagi perubahan untuk dibatalkan.");
    pos--; applyHTML(hist[pos].html); saveCur(); toast("↶ Dibatalkan: kembali ke \"" + hist[pos].label + "\""); refresh();
  }
  function redo() {
    if (pos >= hist.length - 1) return toast("Tiada perubahan untuk diulang.");
    pos++; applyHTML(hist[pos].html); saveCur(); toast("↷ Diulang: " + hist[pos].label); refresh();
  }
  function saveCur() { Store.setCur(PAGE, { html: hist[pos].html, base: ORIGINAL_HASH, time: Date.now() }); }

  /* ------------------------------------------------------------------ CSS */
  var css = "\
.chs-ui,.chs-ui *{box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;letter-spacing:normal;text-transform:none}\
#chs-fab{position:fixed;right:22px;bottom:22px;z-index:2147483000;display:flex;align-items:center;gap:0;background:none;border:0;padding:0;cursor:pointer;font-family:inherit;-webkit-tap-highlight-color:transparent}\
#chs-fab .chs-fab-av{position:relative;z-index:2;width:74px;height:74px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff 0,#fdf6e3 55%,#f1dfb0 100%);border:3px solid #c99a2e;box-shadow:0 6px 18px rgba(13,38,80,.35);display:flex;align-items:center;justify-content:center;transition:transform .2s}\
#chs-fab .chs-owl{width:62px;height:62px;animation:chsBob 3.2s ease-in-out infinite;transform-origin:50% 90%}\
#chs-fab .chs-eyes{animation:chsBlink 5s infinite;transform-origin:32px 28px}\
#chs-fab .chs-fab-tx{margin-left:-18px;padding:10px 20px 10px 28px;background:#0d2650;color:#fff;border-radius:0 30px 30px 0;box-shadow:0 6px 18px rgba(13,38,80,.3);text-align:left;line-height:1.15;transition:background .2s}\
#chs-fab .chs-fab-tx b{display:block;font-size:17px;font-weight:700;color:#fff}#chs-fab .chs-fab-tx small{display:block;font-size:12.5px;color:#e8c46a;font-weight:600;letter-spacing:.3px}\
#chs-fab .chs-fab-bub{position:absolute;left:0;bottom:86px;background:#fff;color:#1c2533;border:1.5px solid #c99a2e;border-radius:14px;padding:9px 13px;font-size:14px;font-weight:600;white-space:nowrap;box-shadow:0 6px 16px rgba(0,0,0,.15);opacity:0;transform:translateY(6px);transition:all .2s;pointer-events:none}\
#chs-fab .chs-fab-bub::after{content:'';position:absolute;left:30px;bottom:-8px;border:8px solid transparent;border-bottom:0;border-top-color:#c99a2e}\
#chs-fab:hover .chs-fab-bub,#chs-fab:focus-visible .chs-fab-bub{opacity:1;transform:none}\
#chs-fab:hover .chs-fab-av{transform:scale(1.07) rotate(-4deg)}#chs-fab:hover .chs-fab-tx{background:#a8242f}\
#chs-fab:focus-visible{outline:3px solid #c99a2e;outline-offset:4px;border-radius:40px}\
@keyframes chsBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}@keyframes chsBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}\
@media (prefers-reduced-motion:reduce){#chs-fab .chs-owl,#chs-fab .chs-eyes{animation:none}}\
.chs-hd-owl{width:34px;height:34px;vertical-align:middle;margin:-6px 6px -4px -2px;background:#fdf6e3;border-radius:50%;border:2px solid #c99a2e}\
@media (max-width:640px){#chs-fab{right:12px;bottom:12px}#chs-fab .chs-fab-tx,#chs-fab .chs-fab-bub{display:none}#chs-fab .chs-fab-av{width:60px;height:60px}#chs-fab .chs-owl{width:50px;height:50px}}\
#chs-panel{position:fixed;top:0;right:0;bottom:0;width:380px;z-index:2147483001;background:#fff;box-shadow:-4px 0 18px rgba(0,0,0,.25);display:none;flex-direction:column;font-size:16px;color:#1f1f1f}\
#chs-fab:not(.on){display:none!important}#chs-panel footer .full{grid-column:1/-1}#chs-panel footer .lo{grid-column:1/-1;background:none;border:0;color:#5b6475;font-size:13.5px;text-decoration:underline;padding:2px}\
#chs-modal input[type=password]{width:100%;font-size:16px;padding:10px;border:1px solid #c9cfdd;border-radius:8px}.chs-ok{background:#e6f4ea;border:1px solid #9fd3ad;border-radius:8px;padding:10px;margin:8px 0}\
body.chs-editing #chs-panel{display:flex}body.chs-editing{margin-right:380px!important}body.chs-editing #chs-fab{display:none}\
#chs-panel header{background:#102a60;color:#fff;padding:14px 16px;display:flex;align-items:center;gap:10px}\
#chs-panel header b{font-size:19px;flex:1}#chs-panel header button{background:#be1e2d;color:#fff;border:0;border-radius:8px;padding:8px 12px;font-size:15px;cursor:pointer}\
#chs-body{flex:1;overflow:auto;padding:14px 16px}\
.chs-card{border:1px solid #e3e6ee;border-radius:10px;padding:12px;margin-bottom:14px;background:#fafbfe}\
.chs-card h4{margin:0 0 8px;font-size:15px;color:#be1e2d;text-transform:uppercase;letter-spacing:.5px}\
.chs-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}\
.chs-b{border:1px solid #c9cfdd;background:#fff;border-radius:8px;padding:10px 8px;font-size:15px;cursor:pointer;text-align:center;line-height:1.25;color:#1f1f1f}\
.chs-b:hover:not([disabled]){background:#e8efff;border-color:#1a73e8}.chs-b[disabled]{opacity:.4;cursor:not-allowed}\
.chs-b.pri{background:#1a73e8;color:#fff;border-color:#1a73e8}.chs-b.pri:hover{background:#155ab6}.chs-b.dan{color:#be1e2d;border-color:#e7a3aa}.chs-b.dan:hover{background:#fdecee}\
.chs-b.wide{grid-column:1/3}\
#chs-sel-info{font-size:15px;line-height:1.4}#chs-sel-info .k{display:inline-block;background:#102a60;color:#fff;border-radius:6px;padding:1px 8px;font-size:13px;margin-right:6px}\
#chs-sel-info .u{word-break:break-all;color:#555;font-size:13px;margin-top:4px}\
.chs-ask{display:flex;gap:6px}.chs-ask input{flex:1;font-size:15px;padding:10px;border:1px solid #c9cfdd;border-radius:8px}\
.chs-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.chs-chip{font-size:13px;background:#eef2fb;border:1px solid #d3dbef;border-radius:14px;padding:5px 10px;cursor:pointer}\
#chs-reply{margin-top:8px;font-size:14px;line-height:1.45;color:#333}#chs-reply a{color:#1a73e8;cursor:pointer;text-decoration:underline}\
#chs-hist{max-height:240px;overflow:auto}.chs-hrow{display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #eee;font-size:13.5px}\
.chs-hrow span{flex:1}.chs-hrow small{color:#777;display:block}.chs-hrow button{font-size:13px;padding:5px 9px}\
#chs-panel footer{padding:12px 16px;border-top:1px solid #e3e6ee;display:grid;grid-template-columns:1fr 1fr;gap:8px}\
.chs-hov{outline:2px dashed #1a73e8!important;outline-offset:2px;cursor:pointer!important}\
.chs-sel{outline:3px solid #1a73e8!important;outline-offset:3px;box-shadow:0 0 0 6px rgba(26,115,232,.18)!important}\
.chs-drag{opacity:.45}.chs-flash{animation:chsflash 1.4s ease 2}@keyframes chsflash{50%{box-shadow:0 0 0 8px #f0be28}}\
body.chs-editing iframe{pointer-events:none}body.chs-editing [jsname=ZBtY8b] img,body.chs-editing [jsname=ZBtY8b] a{-webkit-user-drag:none;user-select:none}\
#chs-drop{position:fixed;z-index:2147483002;background:#be1e2d;pointer-events:none;display:none;border-radius:3px}\
#chs-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483003;background:#1f1f1f;color:#fff;padding:12px 18px;border-radius:10px;font-size:15px;display:none;max-width:560px;box-shadow:0 4px 14px rgba(0,0,0,.3)}\
#chs-toast button{margin-left:10px;background:#f0be28;border:0;border-radius:6px;padding:6px 10px;font-weight:600;cursor:pointer}\
#chs-modal{position:fixed;inset:0;z-index:2147483004;background:rgba(10,20,40,.55);display:none;align-items:center;justify-content:center}\
#chs-modal .box{background:#fff;border-radius:14px;width:min(560px,92vw);max-height:90vh;overflow:auto;padding:22px;font-size:16px;box-shadow:0 10px 40px rgba(0,0,0,.35)}\
.chs-pick{margin-top:10px;border:1px solid #e3e6ee;border-radius:10px;background:#fafbfe;padding:10px}.chs-pick input[type=search]{width:100%;font-size:16px;padding:9px;border:1px solid #c9cfdd;border-radius:8px}\
.chs-nl{max-height:240px;overflow:auto;margin-top:8px;display:flex;flex-direction:column;gap:4px}.chs-nl button{text-align:left;font:inherit;font-size:15px;background:#fff;border:1px solid #e3e6ee;border-radius:8px;padding:7px 10px;cursor:pointer}\
.chs-nl button:hover{border-color:#102a60;background:#eef3fb}.chs-nl small{display:block;color:#666;font-size:12.5px}.chs-pick .row2{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin-top:8px;font-size:14px}\
#chs-modal .chs-pick label{display:inline-flex;align-items:center;gap:6px;margin:0;font-weight:400}.chs-tbd-on .tbd{outline:3px dashed #e0a100;outline-offset:2px}\
#chs-modal h3{margin:0 0 12px;font-size:21px;color:#102a60}#chs-modal label{display:block;font-weight:600;margin:12px 0 4px}\
#chs-modal input[type=text],#chs-modal textarea,#chs-modal select{width:100%;font-size:16px;padding:10px;border:1px solid #c9cfdd;border-radius:8px}\
#chs-modal .hint{font-size:13.5px;color:#666;margin-top:4px}#chs-modal .err{color:#be1e2d;font-size:14px;margin-top:6px}\
#chs-modal .row{display:flex;gap:8px;justify-content:flex-end;margin-top:18px;flex-wrap:wrap}\
.chs-banner{position:fixed;top:0;left:0;right:0;z-index:2147483000;background:#fff4d6;border-bottom:2px solid #f0be28;padding:10px 16px;font-size:15px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}\
.chs-banner b{flex:1}\
.chs-new-section{padding:56px 24px;background:#fff}.chs-new-section.merah{background:#d3413f;color:#fff}.chs-new-section.kelabu{background:#f4f4f4}\
.chs-new-section .chs-sec-inner{max-width:1000px;margin:0 auto;text-align:center}\
.chs-new-section h2{font-family:Oswald,Arial,sans-serif;font-size:32px;font-weight:400;text-transform:uppercase;margin:0 0 12px}\
.chs-new-section p{font-size:17px;line-height:1.6;margin:0 0 18px}\
.chs-btn-row{display:flex;flex-wrap:wrap;gap:12px;justify-content:center}\
a.chs-btn{display:inline-block;background:#d3413f;color:#fff!important;border:2px solid #fff;border-radius:6px;padding:12px 26px;font-size:16px;text-decoration:none!important;font-family:'Open Sans',Arial,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.2)}\
.chs-new-section.merah a.chs-btn{background:#fff;color:#d3413f!important;border-color:#f34f4c}\
.chs-btn-wrap{text-align:center;margin:12px 0}\
@media(max-width:900px){#chs-panel{width:100%;top:auto;height:62vh}body.chs-editing{margin-right:0!important}}";
  document.head.appendChild(h("style", { class: "chs-ui", html: css }));

  /* ------------------------------------------------------------------ UI shell */
  var fab = h("button", { id: "chs-fab", class: "chs-ui", title: "Buka Pembantu Laman untuk menyunting halaman ini", "aria-label": "Sunting Laman - buka Pembantu Laman" });
  fab.innerHTML = '<span class="chs-fab-bub">Hai! Klik untuk sunting laman.</span><span class="chs-fab-av"><svg class="chs-owl" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="60" rx="15" ry="2.5" fill="rgba(0,0,0,.18)"/><path d="M14 30c0-12 8-20 18-20s18 8 18 20v12c0 9-8 16-18 16s-18-7-18-16z" fill="#163a78"/><path d="M20 40c0-6 5-10 12-10s12 4 12 10v4c0 6-5 10-12 10s-12-4-12-10z" fill="#f3e6c4"/><path d="M24 41q2 2 4 0M30 44q2 2 4 0M36 41q2 2 4 0M27 48q2 2 4 0M33 48q2 2 4 0" stroke="#d9b56a" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M14 34c-4 4-5 10-2 14 3-1 5-4 5-8z" fill="#0d2650"/><path d="M50 34c4 4 5 10 2 14-3-1-5-4-5-8z" fill="#0d2650"/><circle cx="24" cy="28" r="8" fill="#fff"/><circle cx="40" cy="28" r="8" fill="#fff"/><g class="chs-eyes"><circle cx="25" cy="28.5" r="3.6" fill="#1c2533"/><circle cx="39" cy="28.5" r="3.6" fill="#1c2533"/><circle cx="26.2" cy="27.2" r="1.2" fill="#fff"/><circle cx="40.2" cy="27.2" r="1.2" fill="#fff"/></g><path d="M29.5 33l2.5 4 2.5-4z" fill="#e8a317"/><path d="M12 13l20-8 20 8-20 8z" fill="#1c2533"/><path d="M22 17v5c0 2 5 4 10 4s10-2 10-4v-5l-10 4z" fill="#26324a"/><path d="M50 14v9" stroke="#e8c46a" stroke-width="1.6"/><circle cx="50" cy="24" r="2" fill="#e8c46a"/><g transform="rotate(-35 54 46)"><rect x="51" y="34" width="6" height="18" rx="1" fill="#e8c46a"/><rect x="51" y="34" width="6" height="3" fill="#c0392b"/><path d="M51 52l3 5 3-5z" fill="#f3e6c4"/><path d="M53.2 55.6l.8 1.4.8-1.4z" fill="#1c2533"/></g></svg></span><span class="chs-fab-tx"><b>Sunting Laman</b><small>Pembantu Si Bijak</small></span>';
  var drop = h("div", { id: "chs-drop", class: "chs-ui" });
  var toastEl = h("div", { id: "chs-toast", class: "chs-ui" });
  var modal = h("div", { id: "chs-modal", class: "chs-ui" });
  var panel = h("aside", { id: "chs-panel", class: "chs-ui" });
  panel.innerHTML = '\
<header><b><svg class=\"chs-hd-owl\" viewBox=\"0 0 64 64\" aria-hidden=\"true\"><ellipse cx=\"32\" cy=\"60\" rx=\"15\" ry=\"2.5\" fill=\"rgba(0,0,0,.18)\"/><path d=\"M14 30c0-12 8-20 18-20s18 8 18 20v12c0 9-8 16-18 16s-18-7-18-16z\" fill=\"#163a78\"/><path d=\"M20 40c0-6 5-10 12-10s12 4 12 10v4c0 6-5 10-12 10s-12-4-12-10z\" fill=\"#f3e6c4\"/><path d=\"M24 41q2 2 4 0M30 44q2 2 4 0M36 41q2 2 4 0M27 48q2 2 4 0M33 48q2 2 4 0\" stroke=\"#d9b56a\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M14 34c-4 4-5 10-2 14 3-1 5-4 5-8z\" fill=\"#0d2650\"/><path d=\"M50 34c4 4 5 10 2 14-3-1-5-4-5-8z\" fill=\"#0d2650\"/><circle cx=\"24\" cy=\"28\" r=\"8\" fill=\"#fff\"/><circle cx=\"40\" cy=\"28\" r=\"8\" fill=\"#fff\"/><g class=\"chs-eyes\"><circle cx=\"25\" cy=\"28.5\" r=\"3.6\" fill=\"#1c2533\"/><circle cx=\"39\" cy=\"28.5\" r=\"3.6\" fill=\"#1c2533\"/><circle cx=\"26.2\" cy=\"27.2\" r=\"1.2\" fill=\"#fff\"/><circle cx=\"40.2\" cy=\"27.2\" r=\"1.2\" fill=\"#fff\"/></g><path d=\"M29.5 33l2.5 4 2.5-4z\" fill=\"#e8a317\"/><path d=\"M12 13l20-8 20 8-20 8z\" fill=\"#1c2533\"/><path d=\"M22 17v5c0 2 5 4 10 4s10-2 10-4v-5l-10 4z\" fill=\"#26324a\"/><path d=\"M50 14v9\" stroke=\"#e8c46a\" stroke-width=\"1.6\"/><circle cx=\"50\" cy=\"24\" r=\"2\" fill=\"#e8c46a\"/><g transform=\"rotate(-35 54 46)\"><rect x=\"51\" y=\"34\" width=\"6\" height=\"18\" rx=\"1\" fill=\"#e8c46a\"/><rect x=\"51\" y=\"34\" width=\"6\" height=\"3\" fill=\"#c0392b\"/><path d=\"M51 52l3 5 3-5z\" fill=\"#f3e6c4\"/><path d=\"M53.2 55.6l.8 1.4.8-1.4z\" fill=\"#1c2533\"/></g></svg>Si Bijak</b><button data-a="help" style="background:#1a73e8">? Panduan</button><button data-a="exit">Tutup</button></header>\
<div id="chs-body">\
 <div class="chs-card"><h4>1. Elemen dipilih</h4><div id="chs-sel-info">Klik mana-mana butang, gambar atau seksyen pada halaman untuk memilihnya.</div>\
  <div class="chs-grid" style="margin-top:10px">\
   <button class="chs-b" data-a="parent" title="Pilih kotak / lajur / seksyen yang membungkus elemen ini">⬚ Pilih lebih besar</button>\
   <button class="chs-b" data-a="find">🔍 Cari butang</button></div></div>\
 <div class="chs-card"><h4>2. Apa yang mahu dibuat?</h4><div class="chs-grid">\
   <button class="chs-b pri" data-a="link">🔗 Tukar pautan</button>\
   <button class="chs-b" data-a="text">✏️ Tukar teks</button>\
   <button class="chs-b" data-a="up">⬆ Naik</button>\
   <button class="chs-b" data-a="down">⬇ Turun</button>\
   <button class="chs-b" data-a="dup">⧉ Salin (duplikat)</button>\
   <button class="chs-b dan" data-a="del">🗑 Padam</button>\
   <button class="chs-b" data-a="addbtn">➕ Tambah butang</button>\
   <button class="chs-b" data-a="addsec">➕ Tambah seksyen</button>\
   <button class="chs-b" data-a="names" title="Isi nama daripada senarai guru & staf">👥 Pilih nama guru</button>\
   <button class="chs-b" data-a="tbd" id="chs-tbd-b" hidden>🟨 Jawatan belum diisi</button>\
   <button class="chs-b wide" data-a="empty">🟧 Tunjuk butang tanpa pautan</button></div>\
  <div class="hint" style="font-size:13.5px;color:#666;margin-top:8px">Tip: tekan &amp; seret elemen yang dipilih untuk memindahkannya.</div></div>\
 <div class="chs-card"><h4>3. Tanya pembantu</h4><div class="chs-ask"><input id="chs-q" type="text" placeholder="cth: tukar pautan MINIT CURAI ke https://..."><button class="chs-b pri" data-a="ask">Hantar</button></div>\
  <div class="chs-chips"><span class="chs-chip">cari JADUAL WAKTU</span><span class="chs-chip">butang belum ada pautan</span><span class="chs-chip">tambah butang LAPORAN 2027</span><span class="chs-chip">batal</span><span class="chs-chip">bantuan</span></div>\
  <div id="chs-reply"></div></div>\
 <div class="chs-card"><h4>4. Sandaran &amp; sejarah</h4><div class="chs-grid">\
   <button class="chs-b" data-a="undo">↶ Batal (Undo)</button><button class="chs-b" data-a="redo">↷ Ulang (Redo)</button>\
   <button class="chs-b" data-a="orig">⟲ Versi asal fail</button><button class="chs-b" data-a="export">💾 Eksport sandaran</button>\
   <button class="chs-b wide" data-a="import">📂 Import sandaran (.json)</button></div>\
  <div id="chs-hist" style="margin-top:10px"></div></div>\
</div>\
<footer><button class="chs-b pri full" data-a="publish" id="chs-pub" hidden>🚀 Terbitkan halaman ini</button><button class="chs-b" data-a="download">⬇ Muat turun</button><button class="chs-b" data-a="exit">Selesai</button><button class="lo" data-a="logout" id="chs-lo" hidden>Log keluar penyunting</button></footer>';
  [fab, drop, toastEl, modal, panel].forEach(function (n) { document.body.appendChild(n); });

  /* ------------------------------------------------------------------ toast & modal */
  var toastT;
  function toast(msg, btnLabel, fn) {
    toastEl.innerHTML = esc(msg);
    if (btnLabel) toastEl.appendChild(h("button", { text: btnLabel, on: { click: function () { toastEl.style.display = "none"; fn(); } } }));
    toastEl.style.display = "block"; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.style.display = "none"; }, 6500);
  }
  function dialog(title, bodyHTML, buttons, onOpen) {
    var box = h("div", { class: "box", html: "<h3>" + esc(title) + "</h3>" + bodyHTML + '<div class="err" id="chs-err"></div>' });
    var row = h("div", { class: "row" });
    buttons.forEach(function (b) {
      row.appendChild(h("button", { class: "chs-b " + (b.cls || ""), text: b.label, on: { click: function () { if (b.fn && b.fn(box) === false) return; closeModal(); } } }));
    });
    box.appendChild(row); modal.innerHTML = ""; modal.appendChild(box); modal.style.display = "flex";
    var first = box.querySelector("input,textarea,select"); if (first) setTimeout(function () { first.focus(); first.select && first.select(); }, 30);
    if (onOpen) onOpen(box);
    return box;
  }
  function closeModal() { modal.style.display = "none"; }
  function err(box, m) { box.querySelector("#chs-err").textContent = m; return false; }
  function confirmBox(title, msg, yesLabel, fn, danger) {
    dialog(title, "<p>" + msg + "</p>", [{ label: "Tidak", fn: null }, { label: yesLabel, cls: danger ? "dan" : "pri", fn: fn }]);
  }

  /* ------------------------------------------------------------------ selection */
  var editing = false, sel = null, hov = null;
  var LEVELS = [".grid", ".tiles", ".oKdM2c", ".JNdkSc", ".chs-btn-wrap", "section"];
  function kind(el) {
    if (!el) return "";
    if (el.matches("a")) return "Butang / pautan";
    if (el.matches(".grid,.tiles")) return "Kumpulan butang";
    if (el.matches("img")) return "Gambar";
    if (el.matches("h1,h2,h3,h4")) return "Tajuk";
    if (el.matches(".tk-t")) return "Program (takwim)";
    if (el.matches(".ev .t")) return "Program";
    if (el.matches(".org span.n")) return "Nama (carta)";
    if (el.matches(".org span.r,.org-uh,.org-t")) return "Jawatan / tajuk (carta)";
    if (el.matches("td,th")) return "Sel jadual";
    if (el.matches("p,li")) return "Teks";
    if (el.matches("section")) return "Seksyen";
    if (el.matches(".JNdkSc")) return "Lajur";
    if (el.matches(".chs-btn-wrap")) return "Butang";
    if (el.matches(".oKdM2c")) return "Kotak";
    return "Elemen";
  }
  function pickTarget(t) {
    if (!t || isUI(t) || !MAIN.contains(t) || t === MAIN) return null;
    if (t.closest && t.closest("[data-chs-pass]")) return null;
    var a = t.closest("a"); if (a && MAIN.contains(a)) return a;
    var x = t.closest("img,h1,h2,h3,p,.org-b>span,.org-ub>span,.org-uh,.org-t,.tk-t,.ev .t,li,td,th"); if (x && MAIN.contains(x)) return x;
    for (var i = 0; i < LEVELS.length; i++) { var c = t.closest(LEVELS[i]); if (c && MAIN.contains(c)) return c; }
    return null;
  }
  function select(el, scroll) {
    deselect(); if (!el) return; sel = el; el.classList.add("chs-sel");
    if (scroll) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("chs-flash"); setTimeout(function () { el.classList.remove("chs-flash"); }, 3000); }
    refresh();
  }
  function deselect() { if (sel) sel.classList.remove("chs-sel"); sel = null; refresh(); }
  function linksOf(el) { if (!el) return []; if (el.matches("a")) return [el]; return Array.prototype.slice.call(el.querySelectorAll("a[href]")); }
  function label(el) { var ct = el.querySelector && el.querySelector(".ct,.tt"); var t = (el.matches && el.matches("a") && ct) ? txt(ct) : (el.matches && el.matches("section") && el.querySelector("h2")) ? txt(el.querySelector("h2")) : txt(el); if (!t && el.querySelector) { var im = el.querySelector("img"); t = im ? "(gambar)" : ""; } if (!t && el.matches && el.matches("a")) { var c = el.closest(".JNdkSc"); t = c ? "(gambar) " + txt(c).slice(0, 40) : "(gambar)"; } return t.slice(0, 70) || "(tanpa teks)"; }
  function isPlaceholder(a) { return /pautan-belum-diisi\.html/.test(a.getAttribute("href") || ""); }

  function refresh() {
    var info = panel.querySelector("#chs-sel-info");
    if (!sel) info.innerHTML = "Klik mana-mana <b>butang, gambar atau seksyen</b> pada halaman untuk memilihnya.";
    else {
      var ls = linksOf(sel), u = ls.length ? ls[0].getAttribute("href") : "";
      info.innerHTML = '<span class="k">' + kind(sel) + "</span><b>" + esc(label(sel)) + "</b>" +
        (u ? '<div class="u">🔗 ' + (isPlaceholder(ls[0]) ? '<span style="color:#c06000;font-weight:600">Belum ada pautan</span>' : esc(u)) + (ls.length > 1 ? " (+" + (ls.length - 1) + " lagi)" : "") + "</div>" : "");
    }
    refreshTbd();
    var need = { names: !!sel && !sel.matches("img"), link: !!sel, text: !!sel && !sel.matches("img"), up: !!sel, down: !!sel, dup: !!sel, del: !!sel, parent: !!sel };
    for (var k in need) panel.querySelectorAll('[data-a="' + k + '"]').forEach(function (b) { b.disabled = !need[k]; });
    panel.querySelector('[data-a="undo"]').disabled = pos <= 0;
    panel.querySelector('[data-a="redo"]').disabled = pos >= hist.length - 1;
  }

  /* ------------------------------------------------------------------ edit mode */
  function enter() {
    editing = true; document.body.classList.add("chs-editing"); refresh(); renderHistory();
    try { if (!localStorage.getItem("chs-editor-guide")) { help(); localStorage.setItem("chs-editor-guide", "1"); } } catch (e) {}
  }
  function exit() { editing = false; deselect(); if (hov) hov.classList.remove("chs-hov"); document.body.classList.remove("chs-editing", "chs-tbd-on"); }
  fab.addEventListener("click", enter);
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="?sunting"]'); if (!a) return;
    e.preventDefault(); loginDialog();
  });

  window.addEventListener("click", function (e) {
    if (!editing || isUI(e.target)) return;
    if (!MAIN.contains(e.target)) return;
    if (e.target.closest && e.target.closest("[data-chs-pass]")) return;   /* page controls (e.g. takwim filters) keep working while editing */
    e.preventDefault(); e.stopImmediatePropagation();
    if (justDragged) { justDragged = false; return; }
    var t = pickTarget(e.target);
    if (t && sel && (t === sel || sel.contains(t)) && t !== sel) t = sel; // keep larger selection when clicking inside it
    select(t);
  }, true);
  document.addEventListener("mouseover", function (e) {
    if (!editing || dragging) return;
    var t = pickTarget(e.target);
    if (hov && hov !== t) hov.classList.remove("chs-hov");
    hov = t; if (t && t !== sel) t.classList.add("chs-hov");
  }, true);
  document.addEventListener("keydown", function (e) {
    if (!editing) return;
    if (modal.style.display === "flex") { if (e.key === "Escape") closeModal(); return; }
    if (e.target.matches && e.target.matches("input,textarea")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    else if (e.key === "Delete" && sel) actDel();
    else if (e.key === "Escape") deselect();
  }, true);

  /* ------------------------------------------------------------------ drag & drop */
  var dragging = false, justDragged = false, dragStart = null, dropTarget = null, dropBefore = true;
  function siblingsOf(el) { return Array.prototype.filter.call(el.parentElement.children, function (c) { return c !== el && !isUI(c) && c.offsetParent !== null; }); }
  function horizontal(el) {
    var s = Array.prototype.filter.call(el.parentElement.children, function (c) { return !isUI(c) && c.offsetParent !== null; });
    if (s.length < 2) return false; var a = s[0].getBoundingClientRect(), b = s[1].getBoundingClientRect(); return Math.abs(a.top - b.top) < 20;
  }
  document.addEventListener("dragstart", function (e) { if (editing && !isUI(e.target)) e.preventDefault(); }, true);
  document.addEventListener("pointerdown", function (e) {
    if (!editing || !sel || isUI(e.target) || !sel.contains(e.target) || e.button !== 0) return;
    dragStart = { x: e.clientX, y: e.clientY };
  }, true);
  document.addEventListener("pointermove", function (e) {
    if (!dragStart) return;
    if (!dragging) { if (Math.abs(e.clientX - dragStart.x) + Math.abs(e.clientY - dragStart.y) < 8) return; dragging = true; sel.classList.add("chs-drag"); }
    e.preventDefault();
    var under = document.elementFromPoint(e.clientX, e.clientY), sibs = siblingsOf(sel), horiz = horizontal(sel);
    dropTarget = null;
    for (var i = 0; i < sibs.length; i++) if (sibs[i].contains(under)) { dropTarget = sibs[i]; break; }
    if (!dropTarget) { drop.style.display = "none"; return; }
    var r = dropTarget.getBoundingClientRect();
    dropBefore = horiz ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2;
    drop.style.display = "block";
    if (horiz) { drop.style.left = (dropBefore ? r.left - 4 : r.right) + "px"; drop.style.top = r.top + "px"; drop.style.width = "5px"; drop.style.height = r.height + "px"; }
    else { drop.style.left = r.left + "px"; drop.style.top = (dropBefore ? r.top - 4 : r.bottom) + "px"; drop.style.width = r.width + "px"; drop.style.height = "5px"; }
  }, true);
  document.addEventListener("pointerup", function () {
    if (!dragStart) return; dragStart = null; drop.style.display = "none";
    if (!dragging) return; dragging = false; justDragged = true; sel.classList.remove("chs-drag");
    if (dropTarget) { dropTarget.parentElement.insertBefore(sel, dropBefore ? dropTarget : dropTarget.nextSibling); commit("Pindah: " + label(sel)); }
    else toast("Lepaskan di atas elemen lain dalam kumpulan yang sama untuk memindah.");
  }, true);

  /* ------------------------------------------------------------------ actions */
  var PAGES = [["home.html", "Laman Utama"], ["pentadbiran.html", "Pentadbiran"], ["kurikulum.html", "Kurikulum"],
    ["hal-ehwal-murid.html", "Hal Ehwal Murid"], ["kokurikulum.html", "Kokurikulum"], ["erph.html", "eRPH"],
    ["teachers-e-world.html", "Teachers' e-World"], ["program-aktiviti.html", "Program & Aktiviti"], ["senarai-guru.html", "Senarai Guru & Staf"], ["bacaan-pagi.html", "Bacaan Pagi 2027 (PSS)"]];
  var ICON_LINK = '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>';
  var ICON_GO = '<svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>';
  function metaFor(u) { if (!u || /pautan-belum-diisi\.html/.test(u)) return "Belum ada pautan"; if (/drive\.google\.com/.test(u)) return "Folder Google Drive"; if (/^https?:/.test(u)) return "Laman web luar"; return "Halaman dalam laman ini"; }
  function normURL(u) {
    u = (u || "").trim(); if (!u) return "";
    if (/^(www\.|drive\.google|docs\.google|sites\.google)/i.test(u)) u = "https://" + u;
    return u;
  }
  function validURL(u) { return /^https?:\/\/[^\s]+\.[^\s]+/i.test(u) || /^[\w-]+\.html(#.*)?$/i.test(u) || /^mailto:/i.test(u) || u === "#"; }
  function setLink(a, url, newTab) {
    a.setAttribute("href", url);
    if (newTab) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); } else a.removeAttribute("target");
    var j = a.closest("[data-jslink]"); if (j) j.setAttribute("data-jslink", url);
    a.querySelectorAll("[data-jslink]").forEach(function (n) { n.setAttribute("data-jslink", url); });
    a.style.outline = "";
    if (a.classList.contains("card")) { var m = a.querySelector(".cm"); if (m && /^(Belum ada pautan|Folder Google Drive|Laman web luar|Halaman dalam laman ini)$/.test(m.textContent.trim())) m.textContent = metaFor(url); a.classList.toggle("ph", /pautan-belum-diisi\.html/.test(url)); }
  }

  function actLink(target, presetURL) {
    target = target || sel; if (!target) return toast("Pilih butang dahulu.");
    var ls = linksOf(target);
    if (!ls.length) {
      return confirmBox("Tiada pautan di sini", "Elemen ini tiada pautan. Mahu <b>tambah butang baharu</b> di sini?", "Tambah butang", function () { actAddBtn(); });
    }
    var a = ls[0], old = a.getAttribute("href") || "";
    var col = a.closest("section") || a.parentElement;
    var twins = Array.prototype.filter.call(col.querySelectorAll("a[href]"), function (x) { return x !== a && x.getAttribute("href") === old; });
    var opts = PAGES.map(function (p) { return '<option value="' + p[0] + '">' + esc(p[1]) + "</option>"; }).join("");
    dialog("🔗 Tukar pautan", '\
<label>Butang</label><div>' + esc(label(a)) + '</div>\
<label for="chs-url">Pautan baharu</label><input type="text" id="chs-url" value="' + esc(presetURL || (isPlaceholder(a) ? "" : old)) + '" placeholder="Tampal pautan Google Drive / laman web di sini">\
<div class="hint">Salin pautan dari Google Drive (Kongsi → Salin pautan) dan tampal di sini.</div>\
<label for="chs-page">…atau pilih halaman dalam laman ini</label><select id="chs-page"><option value="">— pilih —</option>' + opts + '</select>\
<label><input type="checkbox" id="chs-tab"' + (a.getAttribute("target") === "_blank" || !old || isPlaceholder(a) ? " checked" : "") + '> Buka dalam tab baharu</label>' +
      (twins.length ? '<label><input type="checkbox" id="chs-twins"' + (isPlaceholder(a) ? "" : " checked") + '> Tukar juga ' + twins.length + ' pautan lain dalam seksyen ini yang menggunakan pautan lama yang sama</label>' : "") +
      '<div class="hint">Pautan lama: ' + esc(isPlaceholder(a) ? "(belum ada)" : old) + "</div>",
      [{ label: "Batal" },
       { label: "Uji pautan", fn: function (box) { var u = normURL(box.querySelector("#chs-url").value); if (!validURL(u)) return err(box, "Pautan tidak sah. Pastikan bermula dengan https://"); window.open(u, "_blank"); return false; } },
       { label: "Simpan", cls: "pri", fn: function (box) {
          var u = normURL(box.querySelector("#chs-url").value);
          if (!validURL(u)) return err(box, "Pautan tidak sah. Contoh: https://drive.google.com/drive/folders/....");
          var nt = box.querySelector("#chs-tab").checked, tw = box.querySelector("#chs-twins");
          setLink(a, u, nt); if (tw && tw.checked) twins.forEach(function (x) { setLink(x, u, nt); });
          commit("Tukar pautan: " + label(a));
        } }],
      function (box) { box.querySelector("#chs-page").addEventListener("change", function () { if (this.value) { box.querySelector("#chs-url").value = this.value; box.querySelector("#chs-tab").checked = false; } }); });
  }

  function textNodesHost(el) {
    var ct = el.querySelector(".ct,.tt"); if (ct) return [ct];
    var spans = el.querySelectorAll("span.C9DxTc"); if (spans.length) return Array.prototype.slice.call(spans);
    var p = el.querySelector("p"); if (p && !el.matches("p")) return [p];
    return [el];
  }
  /* ---------- staff name list (for "Akan dimaklumkan" posts) ---------- */
  var NAMES = null, TBD = "Akan dimaklumkan";
  function titleName(s) {
    var LOW = { BIN: "bin", BINTI: "binti", BT: "bt", "B.": "b.", "A/L": "a/l", "A/P": "a/p", ANAK: "anak", AL: "al", BTE: "bte" };
    return s.trim().split(/\s+/).map(function (w, i) {
      var u = w.toUpperCase(); if (i && LOW[u]) return LOW[u];
      return w.toLowerCase().replace(/(^|[.\-(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); });
    }).join(" ");
  }
  function namesFrom(doc) {
    var out = [];
    doc.querySelectorAll("table.tbl").forEach(function (t, ti) {
      t.querySelectorAll("tbody tr").forEach(function (tr) {
        var c = tr.querySelectorAll("td"); if (c.length < 3) return;
        var n = c[1].textContent.trim(); if (!n) return;
        out.push(ti === 0 ? { n: titleName(n), k: c[2].textContent.trim(), j: (c[4] ? c[4].textContent : "").trim(), o: (c[3] ? c[3].textContent : "").trim() }
                          : { n: titleName(n), k: "", j: c[2].textContent.trim(), o: "Staf sokongan" });
      });
    });
    return out;
  }
  function loadNames() {
    if (NAMES) return Promise.resolve(NAMES);
    if (PAGE === "senarai-guru.html") { NAMES = namesFrom(document); return Promise.resolve(NAMES); }
    if (LOCAL) return Promise.resolve([]);
    return fetch("senarai-guru.html", { cache: "no-store", credentials: "same-origin" }).then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (t) { NAMES = t ? namesFrom(new DOMParser().parseFromString(t, "text/html")) : []; return NAMES; }).catch(function () { return []; });
  }
  function tbdList() { return [].slice.call(MAIN.querySelectorAll(".tbd")).filter(function (n) { return !isUI(n); }); }
  function refreshTbd() {
    var b = panel.querySelector("#chs-tbd-b"); if (!b) return;
    var n = tbdList().length; b.hidden = !n; b.textContent = "🟨 Jawatan belum diisi (" + n + ")";
  }
  var tbdIdx = 0;
  function actTbd() {
    var l = tbdList(); if (!l.length) return toast("Tiada jawatan 'Akan dimaklumkan' di halaman ini.");
    var t = l[tbdIdx++ % l.length]; document.body.classList.add("chs-tbd-on");
    select(t); t.scrollIntoView({ block: "center", behavior: "smooth" }); setTimeout(function () { actText(true); }, 350);
  }
  function actNames() { if (!sel || sel.matches("img")) return toast("Pilih nama atau kotak jawatan dahulu (cth. nama dalam carta)."); actText(true); }
  function actText(wantPick) {
    if (!sel) return toast("Pilih elemen dahulu.");
    var target = sel;
    if (target.matches("section,.JNdkSc,.oKdM2c")) {
      var hd = target.querySelector("h2") || target.querySelector("h1,h3,a,p"); if (!hd) return toast("Tiada teks untuk ditukar di sini.");
      target = hd;
    }
    var cur = txt(target), role = "";
    var rb = target.closest(".org-b,.org-ub"); if (rb && rb.querySelector(".r") && rb.querySelector(".r") !== target) role = rb.querySelector(".r").textContent.trim();
    var box = dialog("✏️ Tukar teks", (role ? '<p class="hint" style="margin:0 0 6px">Jawatan: <b>' + esc(role) + "</b></p>" : "") +
      '<label for="chs-t">Teks</label><textarea id="chs-t" rows="3">' + esc(cur) + "</textarea>" +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"><button type="button" class="chs-b" id="chs-pick-b">👥 Pilih nama guru</button>' +
      '<button type="button" class="chs-b" id="chs-tbd-set">🟨 Tukar kepada "Akan dimaklumkan"</button></div>' +
      '<div class="chs-pick" id="chs-pick" hidden><input type="search" id="chs-nq" placeholder="Cari nama, kod atau jawatan (cth. ISL, matematik)">' +
      '<div class="row2"><label><input type="checkbox" id="chs-add"> Tambah nama (gabung dengan " / ")</label><span id="chs-ncount" style="color:#666"></span></div>' +
      '<div class="chs-nl" id="chs-nl"></div></div>',
      [{ label: "Batal" }, { label: "Simpan", cls: "pri", fn: function (bx) {
        var v = bx.querySelector("#chs-t").value.trim(); if (!v) return err(bx, "Teks tidak boleh kosong. Gunakan 'Padam' jika mahu buang.");
        var hosts = textNodesHost(target); hosts[0].textContent = v; for (var i = 1; i < hosts.length; i++) hosts[i].textContent = "";
        if (v === TBD) target.classList.add("tbd"); else { target.classList.remove("tbd"); if (!target.getAttribute("class")) target.removeAttribute("class"); }
        commit((role ? role + ": " : "Tukar teks: ") + v.slice(0, 40)); refreshTbd();
      } }]);
    var ta = box.querySelector("#chs-t"), pk = box.querySelector("#chs-pick"), nl = box.querySelector("#chs-nl"), nq = box.querySelector("#chs-nq");
    box.querySelector("#chs-tbd-set").addEventListener("click", function () { ta.value = TBD; ta.focus(); });
    function render() {
      var q = nq.value.trim().toLowerCase(), shown = 0; nl.innerHTML = "";
      (NAMES || []).forEach(function (p) {
        if (q && (p.n + " " + p.k + " " + p.j + " " + p.o).toLowerCase().indexOf(q) < 0) return;
        if (shown++ > 120) return;
        var b = h("button", { type: "button" }); b.innerHTML = esc(p.n) + "<small>" + esc([p.k, p.o, p.j].filter(Boolean).join(" · ")) + "</small>";
        b.addEventListener("click", function () {
          var v = ta.value.trim(), add = box.querySelector("#chs-add").checked && v && v !== TBD;
          ta.value = add ? v + " / " + p.n : p.n; ta.focus(); toast("✔ " + p.n);
        });
        nl.appendChild(b);
      });
      box.querySelector("#chs-ncount").textContent = shown ? shown + " nama" : "";
      if (!shown) nl.innerHTML = '<div class="hint">' + (NAMES && NAMES.length ? "Tiada nama sepadan." : (LOCAL ? "Senarai nama hanya tersedia apabila laman dibuka melalui pelayan (bukan fail terus)." : "Senarai nama tidak dapat dimuatkan.")) + "</div>";
    }
    function openPick() {
      pk.hidden = false; nl.innerHTML = '<div class="hint">Memuatkan senarai nama…</div>';
      loadNames().then(function () { render(); nq.focus(); });
    }
    box.querySelector("#chs-pick-b").addEventListener("click", openPick);
    nq.addEventListener("input", render);
    if (wantPick === true || target.classList.contains("tbd") || cur === TBD) openPick();
  }
  function move(dir) {
    if (!sel) return; var s = dir < 0 ? sel.previousElementSibling : sel.nextElementSibling;
    while (s && isUI(s)) s = dir < 0 ? s.previousElementSibling : s.nextElementSibling;
    if (!s) return toast(dir < 0 ? "Sudah berada paling atas dalam kumpulan ini. Cuba 'Pilih lebih besar'." : "Sudah berada paling bawah dalam kumpulan ini. Cuba 'Pilih lebih besar'.");
    sel.parentElement.insertBefore(sel, dir < 0 ? s : s.nextSibling); sel.scrollIntoView({ block: "center", behavior: "smooth" });
    commit((dir < 0 ? "Naik: " : "Turun: ") + label(sel));
  }
  function actDup() {
    if (!sel) return; var c = sel.cloneNode(true); c.classList.remove("chs-sel", "chs-hov"); c.removeAttribute("id"); c.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
    sel.parentElement.insertBefore(c, sel.nextSibling); var l = label(sel); select(c, true); commit("Salin: " + l);
  }
  function actDel() {
    if (!sel) return; var l = label(sel), k = kind(sel);
    confirmBox("🗑 Padam " + k.toLowerCase() + "?", "Padam <b>" + esc(l) + "</b>?<br><br>Jangan risau — anda boleh kembalikan dengan <b>Batal (Undo)</b> atau dari <b>Sejarah</b>.", "Ya, padam", function () {
      var el = sel; deselect(); el.remove(); commit("Padam " + k.toLowerCase() + ": " + l);
    }, true);
  }
  function actParent() {
    if (!sel) return; var p = sel.parentElement;
    while (p && p !== MAIN) { for (var i = 0; i < LEVELS.length; i++) if (p.matches(LEVELS[i])) { select(p, false); return; } p = p.parentElement; }
    toast("Ini sudah elemen paling besar (seksyen).");
  }
  function makeCard(lbl, url) {
    var a = h("a", { class: "card", href: url || "pautan-belum-diisi.html" });
    a.innerHTML = '<span class="ic">' + ICON_LINK + '</span><span class="cb"><span class="ct"></span><span class="cm"></span></span><span class="go">' + ICON_GO + "</span>";
    a.querySelector(".ct").textContent = lbl; a.querySelector(".cm").textContent = metaFor(url);
    if (!url) a.classList.add("ph");
    if (url && /^https?:/.test(url)) { a.setAttribute("target", "_blank"); a.setAttribute("rel", "noopener"); }
    return a;
  }
  function makeBtn(lbl, url) {
    if (document.querySelector("main .grid") || !document.querySelector(".tyJCtd")) return makeCard(lbl, url);
    var wrap = h("p", { class: "chs-btn-wrap" });
    var a = h("a", { class: "chs-btn", href: url || "pautan-belum-diisi.html", text: lbl });
    if (url && /^https?:/.test(url)) a.setAttribute("target", "_blank");
    wrap.appendChild(a); return wrap;
  }
  function insertNear(node) {
    if (sel) {
      if (node.matches && node.matches("a.card")) {
        var g = sel.matches(".grid") ? sel : sel.closest(".grid");
        if (g && sel.matches("a.card")) { g.insertBefore(node, sel.nextSibling); return; }
        if (!g) { var s0 = sel.closest("section"); g = s0 && s0.querySelector(".grid"); if (s0 && !g) { g = h("div", { class: "grid" }); (s0.querySelector(".wrap") || s0).appendChild(g); } }
        if (g) { g.appendChild(node); return; }
      }
      if (sel.matches("section")) { var inner = sel.querySelector(".chs-btn-row") || sel.querySelector(".tyJCtd") || sel.querySelector(".mYVXT") || sel; inner.appendChild(node); return; }
      var anchor = sel.closest(".oKdM2c,.chs-btn-wrap,.chs-btn-row>a") || sel;
      if (sel.matches("a.chs-btn") && sel.parentElement.classList.contains("chs-btn-row")) { sel.parentElement.insertBefore(node.firstChild, sel.nextSibling); return; }
      anchor.parentElement.insertBefore(node, anchor.nextSibling); return;
    }
    var secs = MAIN.querySelectorAll("section"), last = secs[secs.length - 1];
    if (node.matches && node.matches("a.card") && last) { var lg = last.querySelector(".grid"); if (!lg) { lg = h("div", { class: "grid" }); (last.querySelector(".wrap") || last).appendChild(lg); } lg.appendChild(node); return; }
    (last || MAIN).appendChild(node);
  }
  function actAddBtn(presetLabel, presetURL) {
    dialog("➕ Tambah butang baharu", '\
<label for="chs-bl">Nama butang</label><input type="text" id="chs-bl" value="' + esc(presetLabel || "") + '" placeholder="cth: LAPORAN TAHUNAN 2027">\
<label for="chs-bu">Pautan (boleh diisi kemudian)</label><input type="text" id="chs-bu" value="' + esc(presetURL || "") + '" placeholder="https://drive.google.com/...">\
<div class="hint">' + (sel ? "Butang akan diletak selepas: <b>" + esc(label(sel)) + "</b>" : "Tiada elemen dipilih — butang akan diletak di hujung halaman. (Pilih elemen dahulu untuk letak di tempat lain.)") + "</div>",
      [{ label: "Batal" }, { label: "Tambah", cls: "pri", fn: function (box) {
        var l = box.querySelector("#chs-bl").value.trim(), u = normURL(box.querySelector("#chs-bu").value);
        if (!l) return err(box, "Sila isi nama butang.");
        if (u && !validURL(u)) return err(box, "Pautan tidak sah. Biarkan kosong jika belum ada.");
        var node = makeBtn(l, u), a = node.matches("a") ? node : node.querySelector("a"); insertNear(node); select(a.parentElement && a.parentElement.classList.contains("chs-btn-wrap") ? a.parentElement : a, true);
        commit("Tambah butang: " + l);
      } }]);
  }
  function actAddSec(presetTitle) {
    dialog("➕ Tambah seksyen baharu", '\
<label for="chs-st">Tajuk seksyen</label><input type="text" id="chs-st" value="' + esc(presetTitle || "") + '" placeholder="cth: PROGRAM KHAS 2027">\
<label for="chs-sd">Keterangan ringkas (pilihan)</label><textarea id="chs-sd" rows="2"></textarea>\
<label for="chs-sb">Nama butang pertama (pilihan)</label><input type="text" id="chs-sb" placeholder="cth: BUKA FOLDER">\
<label for="chs-su">Pautan butang (pilihan)</label><input type="text" id="chs-su" placeholder="https://drive.google.com/...">\
<label for="chs-sc">Warna latar</label><select id="chs-sc"><option value="">Putih</option><option value="alt">Krim (seperti tema)</option></select>\
<div class="hint">' + (sel ? "Seksyen akan diletak selepas seksyen yang dipilih." : "Seksyen akan diletak di hujung halaman.") + "</div>",
      [{ label: "Batal" }, { label: "Tambah", cls: "pri", fn: function (box) {
        var t = box.querySelector("#chs-st").value.trim(); if (!t) return err(box, "Sila isi tajuk seksyen.");
        var d = box.querySelector("#chs-sd").value.trim(), bl = box.querySelector("#chs-sb").value.trim(), bu = normURL(box.querySelector("#chs-su").value);
        if (bu && !validURL(bu)) return err(box, "Pautan tidak sah.");
        var sec = h("section", { class: "sec " + box.querySelector("#chs-sc").value });
        var inner = h("div", { class: "wrap" }, [h("div", { class: "sec-h" }, [h("h2", { text: t }), d ? h("p", { text: d }) : null])]);
        var row = h("div", { class: "grid" });
        if (bl) row.appendChild(makeCard(bl, bu));
        inner.appendChild(row); sec.appendChild(inner);
        var ref = sel ? sel.closest("section") : null;
        if (ref) ref.parentElement.insertBefore(sec, ref.nextSibling); else MAIN.appendChild(sec);
        select(sec, true); commit("Tambah seksyen: " + t);
      } }]);
  }
  function allButtons() {
    var seen = [], out = [];
    MAIN.querySelectorAll("a[href]").forEach(function (a) { var l = label(a); if (/^\(gambar\)/.test(l) && !isPlaceholder(a)) return; out.push(a); });
    return out;
  }
  function score(q, t) {
    q = q.toLowerCase().trim(); t = t.toLowerCase(); if (!q) return 0; if (t === q) return 100; if (t.indexOf(q) > -1) return 80 - Math.min(30, t.length - q.length);
    var w = q.split(/\s+/), hit = w.filter(function (x) { return x.length > 1 && t.indexOf(x) > -1; }).length; return hit ? 40 * hit / w.length : 0;
  }
  function findButtons(q) {
    return allButtons().map(function (a) { return { a: a, s: score(q, txt(a.closest(".JNdkSc") && !txt(a) ? a.closest(".JNdkSc") : a)) }; })
      .filter(function (x) { return x.s > 0; }).sort(function (a, b) { return b.s - a.s; }).slice(0, 6);
  }
  function actFind() {
    dialog("🔍 Cari butang", '<label for="chs-fq">Taip sebahagian nama butang</label><input type="text" id="chs-fq" placeholder="cth: minit"><div id="chs-fr" style="margin-top:10px"></div>',
      [{ label: "Tutup" }], function (box) {
        var inp = box.querySelector("#chs-fq"), out = box.querySelector("#chs-fr");
        inp.addEventListener("input", function () {
          out.innerHTML = ""; findButtons(inp.value).forEach(function (r) {
            out.appendChild(h("button", { class: "chs-b", style: "display:block;width:100%;text-align:left;margin-bottom:6px", text: label(r.a) + (isPlaceholder(r.a) ? "  🟧" : ""),
              on: { click: function () { closeModal(); select(r.a, true); } } }));
          });
        });
      });
  }
  function markPlaceholders() { /* CSS handles the orange outline; nothing to do */ }
  function actEmpty() {
    var ph = allButtons().filter(isPlaceholder);
    var reply = panel.querySelector("#chs-reply");
    if (!ph.length) { reply.innerHTML = "✔ Semua butang di halaman ini sudah ada pautan."; return; }
    reply.innerHTML = "<b>" + ph.length + " butang belum ada pautan:</b><br>";
    ph.forEach(function (a) {
      var x = h("a", { text: label(a) }); x.addEventListener("click", function () { select(a, true); actLink(a); });
      reply.appendChild(x); reply.appendChild(h("br"));
    });
  }

  /* ------------------------------------------------------------------ assistant (rule-based) */
  var URLRX = /((?:https?:\/\/|www\.)\S+|[\w-]+\.html)/i;
  function say(html) { panel.querySelector("#chs-reply").innerHTML = html; }
  function suggest(q, then) {
    var r = findButtons(q);
    if (!r.length) { say("Maaf, tiada butang bernama <b>" + esc(q) + "</b> di halaman ini. Cuba 🔍 Cari butang."); return; }
    if (r[0].s >= 80 || r.length === 1) { select(r[0].a, true); then(r[0].a); return; }
    say("Butang mana satu?<br>"); var box = panel.querySelector("#chs-reply");
    r.forEach(function (x) { var l = h("a", { text: label(x.a) }); l.addEventListener("click", function () { select(x.a, true); then(x.a); }); box.appendChild(l); box.appendChild(h("br")); });
  }
  function ask(raw) {
    var q = (raw || "").trim(); if (!q) return; var lq = q.toLowerCase(), m;
    if (/^(bantuan|help|tolong|\?)$/.test(lq)) return say("Contoh arahan:<br>• <b>cari</b> MINIT CURAI<br>• <b>tukar pautan</b> MINIT CURAI <b>ke</b> https://...<br>• <b>tukar nama</b> PBPPP <b>kepada</b> PBPPP 2027<br>• <b>padam</b> GAMBAR PORTRAIT<br>• <b>tambah butang</b> LAPORAN 2027 https://...<br>• <b>tambah seksyen</b> PROGRAM KHAS<br>• <b>naik</b> / <b>turun</b> (untuk elemen dipilih)<br>• <b>butang belum ada pautan</b><br>• <b>batal</b> / <b>ulang</b> / <b>simpan</b>");
    if (/^(batal|undo|undur)/.test(lq)) return undo();
    if (/^(ulang|redo)/.test(lq)) return redo();
    if (/^(simpan|muat turun|download)/.test(lq)) return download();
    if (/(belum|tiada|kosong).*(pautan|link)|(pautan|link).*(belum|kosong)/.test(lq)) return actEmpty();
    if (/^naik\b/.test(lq)) return sel ? move(-1) : say("Pilih elemen dahulu.");
    if (/^turun\b/.test(lq)) return sel ? move(1) : say("Pilih elemen dahulu.");
    if ((m = q.match(/^(?:tukar|ubah|change)\s+(?:pautan|link|url)\s+(.+?)\s+(?:ke|kepada|to|=)\s+(\S+)$/i))) {
      var url = normURL(m[2]); if (!validURL(url)) return say("Pautan <b>" + esc(m[2]) + "</b> tidak sah.");
      return suggest(m[1], function (a) { actLink(a, url); });
    }
    if ((m = q.match(/^(?:tukar|ubah|change)\s+(?:pautan|link|url)\s+(.+)$/i))) return suggest(m[1], function (a) { actLink(a); });
    if ((m = q.match(/^(?:tukar|ubah)\s+(?:nama|teks|tajuk)\s+(.+?)\s+(?:ke|kepada|to)\s+(.+)$/i))) {
      var nv = m[2];
      return suggest(m[1], function (a) { var hs = textNodesHost(a); hs[0].textContent = nv; for (var i = 1; i < hs.length; i++) hs[i].textContent = ""; commit("Tukar teks: " + nv); say("✔ Nama ditukar kepada <b>" + esc(nv) + "</b>."); });
    }
    if ((m = q.match(/^(?:padam|buang|delete|hapus)\s+(?:butang\s+)?(.+)$/i))) return suggest(m[1], function () { actDel(); });
    if ((m = q.match(/^(?:tambah|add)\s+(?:butang|button)\s+(.+)$/i))) {
      var rest = m[1], u = (rest.match(URLRX) || [])[0] || ""; var l = rest.replace(u, "").replace(/\s+(ke|pautan|link)\s*$/i, "").trim();
      return actAddBtn(l, u);
    }
    if ((m = q.match(/^(?:tambah|add)\s+(?:seksyen|section|bahagian)\s*(.*)$/i))) return actAddSec(m[1]);
    if ((m = q.match(/^(?:cari|pilih|find|select)\s+(.+)$/i))) return suggest(m[1], function (a) { say("✔ Dipilih: <b>" + esc(label(a)) + "</b>. Pilih tindakan di atas (Tukar pautan, Padam, dll.)."); });
    // fallback: treat as a button name
    var r = findButtons(q);
    if (r.length) return suggest(q, function (a) { say("✔ Dipilih: <b>" + esc(label(a)) + "</b>. Apa mahu dibuat? Tekan <b>🔗 Tukar pautan</b>, <b>✏️ Tukar teks</b> atau <b>🗑 Padam</b>."); });
    say("Saya kurang faham. Taip <b>bantuan</b> untuk contoh arahan.");
  }

  /* ------------------------------------------------------------------ history UI, export/import, download */
  function renderHistory() {
    Store.list(PAGE).then(function (l) {
      var box = panel.querySelector("#chs-hist"); if (!box) return;
      l.sort(function (a, b) { return b.time - a.time; });
      box.innerHTML = l.length ? "" : '<div style="font-size:13.5px;color:#777">Belum ada perubahan. Setiap perubahan akan disimpan di sini secara automatik.</div>';
      l.slice(0, 60).forEach(function (s) {
        var d = new Date(s.time);
        var row = h("div", { class: "chs-hrow" }, [h("span", { html: esc(s.label) + "<small>" + d.toLocaleDateString("ms-MY") + " " + d.toLocaleTimeString("ms-MY", { hour: "2-digit", minute: "2-digit" }) + "</small>" })]);
        row.appendChild(h("button", { class: "chs-b", text: "Pulihkan", on: { click: function () {
          confirmBox("Pulihkan versi ini?", "Halaman akan kembali kepada versi <b>" + esc(s.label) + "</b>.<br>Versi semasa tetap disimpan dalam sejarah.", "Ya, pulihkan", function () {
            applyHTML(s.html); commit("Pulih versi: " + s.label);
          });
        } } }));
        box.appendChild(row);
      });
    });
  }
  function downloadBlob(name, data, type) {
    var a = h("a", { href: URL.createObjectURL(new Blob([data], { type: type })), download: name }); document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function stamp() { var d = new Date(); function p(n) { return ("0" + n).slice(-2); } return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()); }
  function exportBackup() {
    Store.all().then(function (all) {
      downloadBlob("sandaran-laman-chs-" + stamp() + ".json", JSON.stringify({ app: "chs-editor", version: 1, exported: new Date().toISOString(), snaps: all }), "application/json");
      toast("💾 Fail sandaran dimuat turun. Simpan di tempat selamat (cth. Google Drive).");
    });
  }
  function importBackup() {
    var inp = h("input", { type: "file", accept: ".json,application/json" });
    inp.addEventListener("change", function () {
      var f = inp.files[0]; if (!f) return; var r = new FileReader();
      r.onload = function () {
        try {
          var j = JSON.parse(r.result); if (j.app !== "chs-editor") throw 0;
          var n = 0; j.snaps.forEach(function (s) { delete s.id; s.label = s.label + " (import)"; Store.add(s); n++; });
          setTimeout(renderHistory, 400); toast("📂 " + n + " sandaran diimport. Pilih versi dari Sejarah untuk dipulihkan.");
        } catch (e) { toast("Fail ini bukan sandaran Pembantu Laman CHS."); }
      };
      r.readAsText(f);
    });
    inp.click();
  }
  function stripRuntime(root) {
    root.querySelectorAll(".chs-ui").forEach(function (n) { n.remove(); });
    root.querySelectorAll("tr[style]").forEach(function (n) { n.style.display = ""; if (!n.getAttribute("style")) n.removeAttribute("style"); });
    root.querySelectorAll(".tk-hide,.tk-past,.tk-next,.tk-months a.on").forEach(function (n) { n.classList.remove("tk-hide", "tk-past", "tk-next", "on"); if (!n.getAttribute("class")) n.removeAttribute("class"); });
    root.querySelectorAll(".tk-units button").forEach(function (b, i) { b.classList.toggle("on", i === 0); b.removeAttribute("aria-pressed"); });
    root.querySelectorAll("#tk-empty").forEach(function (n) { n.hidden = true; });
    root.querySelectorAll("#tk-note").forEach(function (n) { n.removeAttribute("style"); });
    root.querySelectorAll("#tk-q").forEach(function (n) { n.removeAttribute("value"); });
    var nv = root.querySelector("#nav"); if (nv) nv.classList.remove("open");
    var mb = root.querySelector(".menu-btn"); if (mb) mb.setAttribute("aria-expanded", "false");
  }
  /* Build the full page file. Uses the file as served (RAW) so header/footer stay exactly as published. */
  function buildPageHTML() {
    var tmp = document.createElement("div"); tmp.innerHTML = cleanHTML(MAIN); stripRuntime(tmp);
    var doc;
    if (RAW) { doc = new DOMParser().parseFromString(RAW, "text/html"); }
    else {
      doc = document.implementation.createHTMLDocument(""); doc.replaceChild(doc.importNode(document.documentElement, true), doc.documentElement);
      stripRuntime(doc); var b = doc.body; b.classList.remove("chs-editing"); b.style.marginRight = ""; if (!b.getAttribute("class")) b.removeAttribute("class"); if (!b.getAttribute("style")) b.removeAttribute("style");
    }
    var m = doc.querySelector('[jsname="ZBtY8b"]') || doc.body; m.innerHTML = tmp.innerHTML;
    return "<!DOCTYPE html>\n" + doc.documentElement.outerHTML + "\n";
  }
  function download() {
    var html = cleanHTML(MAIN);
    downloadBlob(PAGE, buildPageHTML(), "text/html");
    dialog("⬇ Halaman dimuat turun", "<p>Fail <b>" + esc(PAGE) + "</b> telah dimuat turun.</p>" + (ED.backend ? "<p class=\"hint\">Lebih mudah: tekan <b>🚀 Terbitkan halaman ini</b> untuk simpan terus ke laman.</p>" : "") + "<p>Untuk simpan perubahan secara kekal:</p><ol><li>Buka folder laman (cth. <i>SMJK_Katholik_Melaka_site</i>).</li><li>Simpan fail lama sebagai sandaran (cth. namakan <i>" + esc(PAGE.replace(".html", "")) + "-lama.html</i>).</li><li>Letakkan fail yang baru dimuat turun di tempatnya.</li></ol><p class=\"hint\">Sejarah perubahan dalam pelayar ini tidak terjejas.</p>",
      [{ label: "Faham", cls: "pri" }]);
    Store.add({ page: PAGE, time: Date.now(), label: "Dimuat turun sebagai fail", html: html });
  }

  /* ------------------------------------------------------------------ editor login + publish (Terbitkan) */
  var ED = { backend: null, url: null, info: null, token: null, exp: 0 };
  var RAW = null, BASE = null;           /* file as served when this page was opened, and its SHA-256 */
  var API = ["api/sunting", "simpan.php"];
  try { var sv = JSON.parse(localStorage.getItem("chs-ed") || "null"); if (sv && sv.exp > Date.now()) { ED.token = sv.token; ED.exp = sv.exp; ED.url = sv.url; } } catch (e) {}
  function unlocked() { if (LOCAL || ED.token) return true; try { return sessionStorage.getItem("chs-ed-local") === "1"; } catch (e) { return false; } }
  function post(url, obj) {
    return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(obj), cache: "no-store", credentials: "same-origin" })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: "Jawapan pelayan tidak sah (" + r.status + ")." }; }).then(function (j) { j._status = r.status; return j; }); });
  }
  function detect(force) {
    if (LOCAL) return Promise.resolve(null);
    try { if (!force && !ED.token && sessionStorage.getItem("chs-ed-local") === "1") return Promise.resolve(null); } catch (e) {}
    if (ED.info) return Promise.resolve(ED.info);
    var list = ED.url ? [ED.url].concat(API.filter(function (u) { return u !== ED.url; })) : API.slice();
    function tryNext(i) {
      if (i >= list.length) return null;
      return post(list[i], { action: "status" }).then(function (j) {
        if (j && j.ok && j.backend) { ED.url = list[i]; ED.backend = j.backend; ED.info = j; return j; }
        return tryNext(i + 1);
      }, function () { return tryNext(i + 1); });
    }
    return tryNext(0);
  }
  function loadRaw() {
    if (LOCAL) return Promise.resolve();
    return fetch(location.href.split("#")[0], { cache: "no-store", credentials: "same-origin" }).then(function (r) { return r.ok ? r.text() : null; })
      .then(function (t) { if (t && t.indexOf('jsname="ZBtY8b"') > -1) { RAW = t; return sha256(t).then(function (hx) { BASE = hx; }); } }).catch(function () {});
  }
  function saveTok() { try { localStorage.setItem("chs-ed", JSON.stringify({ token: ED.token, exp: ED.exp, url: ED.url })); } catch (e) {} }
  function showEditorUI() {
    fab.classList.add("on");
    panel.querySelector("#chs-pub").hidden = !(ED.backend && ED.token);
    panel.querySelector("#chs-lo").hidden = !ED.token;
  }
  function logout() {
    ED.token = null; ED.exp = 0; try { localStorage.removeItem("chs-ed"); sessionStorage.removeItem("chs-ed-local"); } catch (e) {}
    exit(); fab.classList.remove("on"); toast("Anda telah log keluar sebagai penyunting.");
  }
  function loginDialog() {
    if (unlocked() && (LOCAL || ED.token)) { showEditorUI(); enter(); return; }
    var box = dialog("🔐 Log masuk penyunting", '<p>Masukkan kata laluan penyunting untuk menyunting dan menerbitkan halaman.</p><input type="password" id="chs-pw" autocomplete="current-password" placeholder="Kata laluan penyunting"><p class="hint" id="chs-li-note">Menyemak pelayan…</p>',
      [{ label: "Batal" }, { label: "Masuk", cls: "pri", fn: function (bx) { doLogin(bx); return false; } }]);
    box.querySelector("#chs-pw").addEventListener("keydown", function (e) { if (e.key === "Enter") doLogin(box); });
    detect(true).then(function (inf) {
      var note = box.querySelector("#chs-li-note"); if (!note) return;
      if (!inf) {
        note.innerHTML = "Pelayan ini tidak menyokong penerbitan terus. Anda masih boleh menyunting dalam pelayar ini dan <b>memuat turun</b> fail halaman.";
        var row = box.querySelector(".row");
        row.insertBefore(h("button", { class: "chs-b", text: "Sunting tanpa terbit", on: { click: function () { try { sessionStorage.setItem("chs-ed-local", "1"); } catch (e) {} closeModal(); afterUnlock(); } } }), row.lastChild);
      } else if (!inf.ready) note.innerHTML = "⚠️ Penerbitan belum dikonfigurasi di pelayan (" + esc(inf.backend) + "). Rujuk BACA_SAYA.";
      else note.textContent = "Pelayan: " + (inf.backend === "cloudflare" ? "Cloudflare → GitHub" : "Pelayan sekolah") + ". Sesi tamat selepas " + (inf.hours || 12) + " jam.";
    });
  }
  function doLogin(box) {
    var pw = box.querySelector("#chs-pw").value; if (!pw) return err(box, "Sila masukkan kata laluan.");
    err(box, "Menyemak…");
    detect(true).then(function (inf) {
      if (!inf) return err(box, "Penerbitan tidak tersedia di pelayan ini. Tekan \"Sunting tanpa terbit\".");
      return post(ED.url, { action: "login", password: pw }).then(function (j) {
        if (!j.ok) return err(box, j.error || "Gagal log masuk.");
        ED.token = j.token; ED.exp = Date.now() + (j.hours || 12) * 3600e3 - 60e3; saveTok(); closeModal(); afterUnlock();
        toast("✔ Log masuk penyunting berjaya.");
      });
    }).catch(function () { err(box, "Tidak dapat menghubungi pelayan."); });
  }
  function afterUnlock() { if (!booted) boot(); detect().then(function () { showEditorUI(); }); loadRaw(); enter(); }

  function publish() {
    if (!ED.token || !ED.backend) return loginDialog();
    var name = ""; try { name = localStorage.getItem("chs-ed-name") || ""; } catch (e) {}
    var box = dialog("🚀 Terbitkan " + PAGE, '<p>Perubahan pada halaman ini akan disimpan terus ke laman dan dilihat oleh semua pengguna.</p><label>Nama anda (untuk rekod)</label><input type="text" id="chs-nm" maxlength="40" value="' + esc(name) + '" placeholder="cth. Pn. Lim">' +
      (ED.backend === "cloudflare" ? '<p class="hint">Laman dikemas kini dalam kira-kira 1 minit selepas diterbitkan.</p>' : '<p class="hint">Salinan fail lama disimpan dalam folder <i>sandaran</i> di pelayan.</p>'),
      [{ label: "Batal" }, { label: "🚀 Terbitkan", cls: "pri", fn: function (bx) { go(bx); return false; } }]);
    function go(bx) {
      var nm = bx.querySelector("#chs-nm").value.trim(); if (!nm) return err(bx, "Sila isi nama anda.");
      try { localStorage.setItem("chs-ed-name", nm); } catch (e) {}
      err(bx, "Menerbitkan…"); bx.querySelectorAll(".row button").forEach(function (b) { b.disabled = true; });
      var ready = BASE ? Promise.resolve() : loadRaw();
      ready.then(function () {
        var html = buildPageHTML();
        return post(ED.url, { action: "publish", token: ED.token, page: PAGE, html: html, baseHash: BASE, name: nm }).then(function (j) {
          bx.querySelectorAll(".row button").forEach(function (b) { b.disabled = false; });
          if (j.ok) {
            closeModal(); BASE = j.hash; RAW = html;
            var cl = cleanHTML(MAIN);
            Store.add({ page: PAGE, time: Date.now(), label: "🚀 Diterbitkan oleh " + nm, html: cl }).then(renderHistory);
            Store.setCur(PAGE, { html: cl, base: ORIGINAL_HASH, time: Date.now(), published: true });
            dialog("✔ Berjaya diterbitkan", '<div class="chs-ok"><b>' + esc(PAGE) + '</b> telah disimpan.</div>' + (j.live ? "<p>" + esc(j.live) + "</p>" : "") + (j.commit ? '<p class="hint"><a href="' + esc(j.commit) + '" target="_blank" rel="noopener">Lihat rekod perubahan</a></p>' : ""), [{ label: "Baik", cls: "pri" }]);
            return;
          }
          if (j.relogin) { ED.token = null; try { localStorage.removeItem("chs-ed"); } catch (e) {} closeModal(); return loginDialog(); }
          if (j.conflict) {
            closeModal();
            return dialog("⚠️ Halaman telah berubah", "<p>" + esc(j.error) + "</p><p>Suntingan anda <b>tidak</b> disimpan ke laman supaya kerja orang lain tidak tertimpa. Suntingan anda masih selamat dalam Sejarah pelayar ini.</p><p>Langkah dicadangkan: tekan <b>Eksport sandaran</b>, kemudian <b>Muat semula</b> untuk melihat versi terkini dan ulang perubahan anda.</p>",
              [{ label: "💾 Eksport sandaran", fn: function () { exportBackup(); } }, { label: "⟳ Muat semula", cls: "pri", fn: function () { Store.delCur(PAGE).then(function () { location.reload(); }); } }]);
          }
          err(bx, j.error || "Gagal menerbitkan.");
        });
      }).catch(function () { bx.querySelectorAll(".row button").forEach(function (b) { b.disabled = false; }); err(bx, "Tidak dapat menghubungi pelayan. Cuba lagi."); });
    }
  }
  function restoreOriginal() {
    Store.list(PAGE).then(function (l) {
      var o = l.filter(function (s) { return s.keep; }).sort(function (a, b) { return a.time - b.time; })[0];
      var html = o ? o.html : ORIGINAL;
      confirmBox("Kembali ke versi asal fail?", "Semua perubahan akan dibuang dari paparan, tetapi <b>masih disimpan dalam Sejarah</b> dan boleh dipulihkan bila-bila masa.", "Ya, kembali ke asal", function () {
        applyHTML(html); commit("Kembali ke versi asal fail");
      });
    });
  }
  function help() {
    dialog("Selamat datang ke Pembantu Laman 👋", '\
<p><b>1. Pilih</b> — klik mana-mana butang, gambar atau seksyen. Ia akan bergaris biru.</p>\
<p><b>2. Ubah</b> — tekan butang di panel kanan: <i>Tukar pautan, Tukar teks, Naik/Turun, Salin, Padam, Tambah butang / seksyen</i>.</p>\
<p><b>3. Pindah</b> — tekan dan seret elemen yang dipilih ke kedudukan baharu (garisan merah menunjukkan tempat).</p>\
<p><b>4. Selamat</b> — setiap perubahan disimpan automatik. Tekan <b>↶ Batal</b> untuk undur, atau pulihkan mana-mana versi dalam <b>Sejarah</b>.</p>\
<p><b>5. Simpan kekal</b> — tekan <b>🚀 Terbitkan halaman ini</b> (jika anda log masuk sebagai penyunting), atau <b>⬇ Muat turun</b> dan gantikan fail dalam folder laman.</p>\
<p class="hint">Butang bergaris jingga putus-putus = belum ada pautan. Pintasan: Ctrl+Z (batal), Ctrl+Y (ulang), Delete (padam), Esc (nyahpilih).</p>',
      [{ label: "Mula", cls: "pri" }]);
  }

  /* ------------------------------------------------------------------ panel wiring */
  panel.addEventListener("click", function (e) {
    var chip = e.target.closest(".chs-chip"); if (chip) { var qi = panel.querySelector("#chs-q"); qi.value = chip.textContent; ask(qi.value); return; }
    var b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
    ({ exit: exit, help: help, parent: actParent, find: actFind, link: function () { actLink(); }, text: actText, up: function () { move(-1); }, down: function () { move(1); },
       dup: actDup, del: actDel, addbtn: function () { actAddBtn(); }, addsec: function () { actAddSec(); }, empty: actEmpty, undo: undo, redo: redo,
       orig: restoreOriginal, export: exportBackup, import: importBackup, download: download, publish: publish, logout: logout, names: actNames, tbd: actTbd,
       ask: function () { ask(panel.querySelector("#chs-q").value); } })[b.getAttribute("data-a")]();
  });
  panel.querySelector("#chs-q").addEventListener("keydown", function (e) { if (e.key === "Enter") ask(this.value); });

  /* ------------------------------------------------------------------ boot: original backup + restore saved edits */
  var booted = false;
  function boot() {
  booted = true; hist = []; pos = -1;
  Store.list(PAGE).then(function (l) {
    var hasOrig = l.some(function (s) { return s.keep && s.base === ORIGINAL_HASH; });
    if (!hasOrig) return Store.add({ page: PAGE, time: Date.now(), label: "Versi asal fail (" + now() + ")", html: ORIGINAL, keep: true, base: ORIGINAL_HASH });
  }).then(function () { return Store.getCur(PAGE); }).then(function (cur) {
    if (cur && cur.published && cur.base !== ORIGINAL_HASH) { Store.delCur(PAGE); cur = null; }  /* published version is now live */
    if (cur && cur.html && cur.html !== ORIGINAL) {
      if (cur.base === ORIGINAL_HASH) {
        pushHist("Versi asal fail", ORIGINAL); applyHTML(cur.html); pushHist("Suntingan tersimpan", cur.html);
        var bn = h("div", { class: "chs-banner chs-ui" }, [h("b", { text: cur.published ? "⏳ Suntingan anda telah diterbitkan dan sedang dikemas kini di laman (biasanya dalam 1 minit)." : (ED.token ? "✏️ Halaman ini memaparkan suntingan anda yang belum diterbitkan." : "✏️ Halaman ini memaparkan suntingan anda yang belum dimuat turun sebagai fail.") })]);
        bn.appendChild(h("button", { class: "chs-b pri", text: "Buka Pembantu", on: { click: function () { bn.remove(); enter(); } } }));
        bn.appendChild(h("button", { class: "chs-b", text: "Tutup", on: { click: function () { bn.remove(); } } }));
        document.body.appendChild(bn);
      } else {
        pushHist("Versi asal fail", ORIGINAL);
        var bn2 = h("div", { class: "chs-banner chs-ui" }, [h("b", { text: "ℹ️ Fail halaman ini telah dikemas kini. Suntingan lama anda tidak dipaparkan, tetapi masih ada dalam Sejarah." })]);
        bn2.appendChild(h("button", { class: "chs-b", text: "Lihat Sejarah", on: { click: function () { bn2.remove(); enter(); } } }));
        bn2.appendChild(h("button", { class: "chs-b", text: "Tutup", on: { click: function () { bn2.remove(); Store.delCur(PAGE); } } }));
        document.body.appendChild(bn2);
      }
    } else pushHist("Versi asal fail", ORIGINAL);
    refresh();
  }).catch(function () { pushHist("Versi asal fail", ORIGINAL); });
  }
  if (unlocked()) { boot(); showEditorUI(); detect().then(showEditorUI); loadRaw(); }
  else pushHist("Versi asal fail", ORIGINAL);
  if (/[?&]sunting\b/.test(location.search)) {
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
    setTimeout(loginDialog, 50);
  }
})();
