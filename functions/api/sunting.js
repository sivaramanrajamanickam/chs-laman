// Terbitkan suntingan Si Bijak ke GitHub (Cloudflare Pages Function: /api/sunting).
// Rahsia yang perlu ditetapkan di Cloudflare (Settings -> Variables and secrets):
//   EDITOR_PASSWORD  kata laluan penyunting (berbeza daripada SITE_PASSWORD)
//   GITHUB_TOKEN     token GitHub fine-grained: repo chs-laman sahaja, Contents = Read and write
// Pilihan: GITHUB_REPO (lalai sivaramanrajamanickam/chs-laman), GITHUB_BRANCH (lalai main)
const enc = new TextEncoder();
const PAGE_RE = /^[a-z0-9][a-z0-9-]{0,60}\.html$/;
const TOKEN_HOURS = 12;

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
async function sha256(text) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(text))); }
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret + "|chs-sunting"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
async function same(secret, a, b) {
  const [x, y] = await Promise.all([hmac(secret, "cmp:" + a), hmac(secret, "cmp:" + b)]);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
async function makeToken(secret) { const exp = Date.now() + TOKEN_HOURS * 3600e3; return exp + "." + await hmac(secret, "tok:" + exp); }
async function checkToken(secret, tok) {
  if (typeof tok !== "string") return false;
  const [exp, sig] = tok.split(".");
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  return same(secret, sig, await hmac(secret, "tok:" + exp));
}
function b64encode(text) {
  const bytes = enc.encode(text); let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, "")); const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export async function onRequestPost({ request, env }) {
  const pw = env.EDITOR_PASSWORD, gh = env.GITHUB_TOKEN;
  const repo = env.GITHUB_REPO || "sivaramanrajamanickam/chs-laman", branch = env.GITHUB_BRANCH || "main";
  const api = (env.GITHUB_API || "https://api.github.com") + "/repos/" + repo + "/contents/";
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: "Permintaan tidak sah." }, 400); }
  const action = body && body.action;

  if (action === "status") return json({ ok: true, backend: "cloudflare", ready: !!(pw && gh), history: "https://github.com/" + repo + "/commits/" + branch + "/" });
  if (!pw || !gh) return json({ ok: false, error: "Penerbitan belum dikonfigurasi. Tetapkan EDITOR_PASSWORD dan GITHUB_TOKEN di Cloudflare, kemudian deploy semula." }, 503);

  if (action === "login") {
    if (await same(pw, String(body.password || ""), pw)) return json({ ok: true, token: await makeToken(pw), hours: TOKEN_HOURS });
    await new Promise(r => setTimeout(r, 900));
    return json({ ok: false, error: "Kata laluan penyunting salah." }, 401);
  }
  if (!(await checkToken(pw, body.token))) return json({ ok: false, error: "Sesi penyunting tamat. Log masuk semula.", relogin: true }, 401);

  const page = String(body.page || "");
  if (!PAGE_RE.test(page) || page === "index.html") return json({ ok: false, error: "Nama halaman tidak sah." }, 400);
  const ghHeaders = { "Authorization": "Bearer " + gh, "Accept": "application/vnd.github+json", "User-Agent": "chs-laman-si-bijak", "X-GitHub-Api-Version": "2022-11-28" };
  const cur = await fetch(api + page + "?ref=" + encodeURIComponent(branch), { headers: ghHeaders });
  if (cur.status === 404) return json({ ok: false, error: "Halaman tiada dalam repositori (hanya halaman sedia ada boleh diterbitkan)." }, 404);
  if (!cur.ok) return json({ ok: false, error: "GitHub menolak akses (" + cur.status + "). Semak GITHUB_TOKEN." }, 502);
  const curJ = await cur.json();
  const curHash = await sha256(b64decode(curJ.content || ""));

  if (action === "info") return json({ ok: true, hash: curHash });

  if (action === "publish") {
    const html = String(body.html || "");
    if (html.length < 500 || html.length > 2e6 || !/<html[\s>]/i.test(html) || !/chs-editor\.js/.test(html) || /<\?php/i.test(html))
      return json({ ok: false, error: "Kandungan halaman tidak sah." }, 400);
    if (body.baseHash && body.baseHash !== curHash)
      return json({ ok: false, conflict: true, error: "Halaman ini telah dikemas kini oleh penyunting lain (atau penerbitan sebelum ini belum siap dideploy)." }, 409);
    const who = String(body.name || "Penyunting").replace(/[^\p{L}\p{N} .'-]/gu, "").slice(0, 40) || "Penyunting";
    const put = await fetch(api + page, { method: "PUT", headers: { ...ghHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Terbit " + page + " melalui Si Bijak (" + who + ")", content: b64encode(html), sha: curJ.sha, branch }) });
    if (put.status === 409 || put.status === 422) return json({ ok: false, conflict: true, error: "Halaman berubah semasa menerbitkan. Muat semula dan cuba lagi." }, 409);
    if (!put.ok) return json({ ok: false, error: "GitHub gagal menyimpan (" + put.status + ")." }, 502);
    const pj = await put.json();
    return json({ ok: true, hash: await sha256(html), commit: pj.commit && pj.commit.html_url, live: "Laman akan dikemas kini dalam kira-kira 1 minit." });
  }
  return json({ ok: false, error: "Tindakan tidak dikenali." }, 400);
}
export async function onRequest() { return json({ ok: false, error: "Gunakan POST." }, 405); }
