// Album Program Unit: senarai folder program & muat naik gambar/dokumen ke Google Drive (Cloudflare Pages Function: /api/album).
// Guna Apps Script & rahsia yang sama dengan Penjana OPR: OPR_SCRIPT_URL, OPR_SECRET.
// Laman ini sudah dilindungi kata laluan laman (_middleware.js).
const UNITS = ["pentadbiran", "kurikulum", "hem", "kokurikulum"];
const MAX_B64 = 30 * 1024 * 1024; // ~22 MB fail
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const clip = (s, n) => String(s ?? "").slice(0, n);

async function toScript(env, payload) {
  try {
    const r = await fetch(env.OPR_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret: env.OPR_SECRET, ...payload }), redirect: "follow" });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = null; }
    if (!j) return json({ ok: false, error: "Apps Script tidak memberi jawapan yang sah (semak tetapan Web app)" }, 502);
    return json(j, j.ok ? 200 : 502);
  } catch (e) { return json({ ok: false, error: "Tidak dapat menghubungi Google: " + String(e && e.message || e) }, 502); }
}

export async function onRequestPost({ request, env }) {
  if (!env.OPR_SCRIPT_URL || !env.OPR_SECRET) return json({ ok: false, error: "Simpanan Drive belum disediakan oleh pentadbir laman" }, 503);
  let d;
  try { d = await request.json(); } catch { return json({ ok: false, error: "Data tidak sah" }, 400); }
  if (!d || !UNITS.includes(d.unit)) return json({ ok: false, error: "Unit tidak sah" }, 400);
  if (d.action === "list") return toScript(env, { action: "album_list", unit: d.unit });
  if (d.action !== "upload") return json({ ok: false, error: "Tindakan tidak sah" }, 400);
  const fid = /^[A-Za-z0-9_-]{10,80}$/.test(String(d.folderId || "")) ? d.folderId : "";
  if (!fid && !/^\d{4}-\d{2}-\d{2}$/.test(String(d.tarikh || ""))) return json({ ok: false, error: "Tarikh tidak sah" }, 400);
  if (!fid && !String(d.program || "").trim()) return json({ ok: false, error: "Nama program diperlukan" }, 400);
  if (typeof d.data !== "string" || d.data.length < 40 || d.data.length > MAX_B64 || !/^[A-Za-z0-9+/=]+$/.test(d.data.slice(0, 4000)))
    return json({ ok: false, error: "Fail tidak sah atau terlalu besar" }, 400);
  return toScript(env, { action: "album_upload", unit: d.unit, folderId: fid, program: clip(d.program, 120), tarikh: clip(d.tarikh, 10),
    kategori: d.kategori === "dokumen" ? "dokumen" : "gambar", filename: clip(d.filename, 150), asal: clip(d.asal, 150),
    mime: clip(d.mime, 120), oleh: clip(d.oleh, 100), data: d.data });
}
export const onRequest = () => json({ ok: false, error: "Guna POST" }, 405);
