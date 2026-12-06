// Pintu kata laluan Laman Pengurusan SMJK Katholik Melaka (Cloudflare Pages Functions).
// Kata laluan disimpan sebagai pemboleh ubah persekitaran SITE_PASSWORD di Cloudflare
// (Settings -> Variables and Secrets). Tukar kata laluan = semua sesi lama tamat.
const COOKIE = "chs_sesi";
const DAYS = 30;
const PUBLIC = [/^\/assets\/crest-128\.png$/, /^\/assets\/favicon\.png$/, /^\/assets\/fonts\/[\w.-]+\.woff2$/];

const enc = new TextEncoder();
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret + "|chs-laman"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function same(secret, a, b) { // perbandingan masa-tetap
  const [x, y] = await Promise.all([hmac(secret, "cmp:" + a), hmac(secret, "cmp:" + b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
function getCookie(req, name) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? m[1] : null;
}
async function validSession(secret, val) {
  if (!val) return false;
  const [exp, sig] = val.split(".");
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  return same(secret, sig, await hmac(secret, "sesi:" + exp));
}
function safeNext(n) { return typeof n === "string" && n.startsWith("/") && !n.startsWith("//") && !n.includes("\\") ? n : "/home.html"; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function page(title, body, status) {
  return new Response(`<!doctype html><html lang="ms"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${title} | SMJK Katholik Melaka</title><link rel="icon" href="/assets/favicon.png">
<style>
@font-face{font-family:"Playfair Display";font-weight:700;src:url(/assets/fonts/playfair-display-latin-700-normal.woff2) format("woff2")}
@font-face{font-family:"Source Sans 3";font-weight:400;src:url(/assets/fonts/source-sans-3-latin-400-normal.woff2) format("woff2")}
@font-face{font-family:"Source Sans 3";font-weight:700;src:url(/assets/fonts/source-sans-3-latin-700-normal.woff2) format("woff2")}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:"Source Sans 3","Segoe UI",Arial,sans-serif;font-size:17px;color:#1c2533;
background:linear-gradient(160deg,#0d2650 0%,#163a78 60%,#0d2650 100%)}
.box{width:100%;max-width:420px;background:#fff;border-radius:18px;box-shadow:0 20px 50px rgba(0,0,0,.35);padding:34px 32px 28px;border-top:5px solid #c99a2e;text-align:center}
img{height:84px;width:auto}h1{font-family:"Playfair Display",Georgia,serif;color:#0d2650;font-size:26px;margin:12px 0 4px}
.sub{color:#5b6475;margin:0 0 22px;font-size:15.5px}label{display:block;text-align:left;font-weight:700;color:#0d2650;margin:0 0 6px}
input[type=password]{width:100%;font:inherit;padding:13px 14px;border:1.5px solid #c9cfda;border-radius:10px}input:focus{outline:3px solid #e8c46a;border-color:#c99a2e}
button{width:100%;margin-top:16px;font:inherit;font-weight:700;background:#0d2650;color:#fff;border:0;border-radius:10px;padding:13px;cursor:pointer}button:hover{background:#a8242f}
.err{background:#fdecec;color:#a8242f;border-radius:8px;padding:9px 12px;margin:0 0 14px;font-weight:700;font-size:15px}
.foot{margin-top:20px;font-size:13.5px;color:#5b6475}.foot a{color:#163a78}
</style></head><body><main class="box"><img src="/assets/crest-128.png" alt="Lencana SMJK Katholik Melaka">${body}</main></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY" } });
}
function loginPage(next, error) {
  return page("Log masuk", `<h1>Laman Pengurusan</h1><p class="sub">SMJK Katholik Melaka &middot; untuk pentadbir dan guru sahaja</p>
${error ? `<p class="err">${error}</p>` : ""}<form method="post" action="/__masuk"><input type="hidden" name="next" value="${esc(next)}">
<label for="p">Kata laluan</label><input id="p" type="password" name="password" autocomplete="current-password" required autofocus>
<button type="submit">Masuk</button></form>
<p class="foot">Lupa kata laluan? Hubungi <a href="https://t.me/norislambinramley" rel="noopener">Admin DELIMa (Cikgu Nor Islam)</a> atau pentadbir laman.</p>`, error ? 401 : 401);
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const secret = env.SITE_PASSWORD;
  if (PUBLIC.some(r => r.test(url.pathname))) return next();
  if (!secret) return page("Belum dikonfigurasi", `<h1>Laman dikunci</h1><p class="sub">Kata laluan laman belum ditetapkan oleh pentadbir. Tetapkan SITE_PASSWORD dalam tetapan Cloudflare Pages, kemudian lakukan deploy semula.</p>`, 503);

  if (url.pathname === "/__keluar") {
    return new Response(null, { status: 302, headers: { Location: "/", "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
  }
  if (url.pathname === "/__masuk" && request.method === "POST") {
    const form = await request.formData();
    const pw = String(form.get("password") || ""), dest = safeNext(String(form.get("next") || ""));
    if (await same(secret, pw, secret)) {
      const exp = Date.now() + DAYS * 864e5;
      const val = exp + "." + await hmac(secret, "sesi:" + exp);
      return new Response(null, { status: 303, headers: { Location: dest, "Set-Cookie": `${COOKIE}=${val}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` } });
    }
    await new Promise(r => setTimeout(r, 800));
    return loginPage(dest, "Kata laluan salah. Cuba lagi.");
  }
  if (await validSession(secret, getCookie(request, COOKIE))) {
    const res = await next();
    const r2 = new Response(res.body, res); r2.headers.set("X-Robots-Tag", "noindex, nofollow"); r2.headers.set("Cache-Control", "private, no-store");
    return r2;
  }
  return loginPage(safeNext(url.pathname + url.search), "");
}
