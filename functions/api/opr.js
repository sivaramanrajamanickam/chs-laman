// Simpan OPR (PDF) ke Google Drive, mengikut unit (Cloudflare Pages Function: /api/opr).
// Laman ini sudah dilindungi kata laluan laman (_middleware.js), jadi hanya pengguna yang log masuk sampai ke sini.
// Rahsia yang perlu ditetapkan di Cloudflare (Settings -> Variables and secrets):
//   OPR_SCRIPT_URL  URL "Web app" Google Apps Script (berakhir dengan /exec)
//   OPR_SECRET      kunci rahsia yang sama dengan Script Property OPR_SECRET dalam Apps Script
const UNITS = ["kurikulum", "hem", "kokurikulum"];
const MAX_B64 = 28 * 1024 * 1024; // ~20 MB PDF
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }) {
  if (!env.OPR_SCRIPT_URL || !env.OPR_SECRET) return json({ ok: false, error: "Simpanan Drive belum disediakan oleh pentadbir laman" }, 503);
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: "Data tidak sah" }, 400); }
  if (!d || !UNITS.includes(d.unit)) return json({ ok: false, error: "Unit tidak sah" }, 400);
  if (typeof d.pdf !== "string" || d.pdf.length < 100 || d.pdf.length > MAX_B64 || !/^[A-Za-z0-9+/=\s]+$/.test(d.pdf.slice(0, 2000)))
    return json({ ok: false, error: "Fail PDF tidak sah atau terlalu besar" }, 400);
  const clip = (s, n) => String(s || "").slice(0, n);
  const body = JSON.stringify({ secret: env.OPR_SECRET, unit: d.unit, filename: clip(d.filename, 150), program: clip(d.program, 200),
    tarikh: clip(d.tarikh, 20), nama: clip(d.nama, 100), pdf: d.pdf });
  try {
    const r = await fetch(env.OPR_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body, redirect: "follow" });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = null; }
    if (!j) return json({ ok: false, error: "Apps Script tidak memberi jawapan yang sah (semak tetapan Web app)" }, 502);
    return json(j, j.ok ? 200 : 502);
  } catch (e) { return json({ ok: false, error: "Tidak dapat menghubungi Google: " + String(e && e.message || e) }, 502); }
}
export const onRequest = () => json({ ok: false, error: "Guna POST" }, 405);
