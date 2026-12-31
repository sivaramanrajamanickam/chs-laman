// Carian ID DELIMa (Cloudflare Pages Function: /api/delima). Guna Apps Script & rahsia yang sama dengan Penjana OPR.
// Hanya Nama, Tingkatan, Kelas dan ID DELIMa dipulangkan. Laman dilindungi kata laluan (_middleware.js).
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
export async function onRequestPost({ request, env }) {
  if (!env.OPR_SCRIPT_URL || !env.OPR_SECRET) return json({ ok: false, error: "Carian belum disediakan oleh pentadbir laman" }, 503);
  let d; try { d = await request.json(); } catch { return json({ ok: false, error: "Data tidak sah" }, 400); }
  const body = JSON.stringify({ secret: env.OPR_SECRET, action: "delima_cari", jenis: d && d.jenis === "guru" ? "guru" : "murid",
    q: String(d && d.q || "").slice(0, 60), ting: String(d && d.ting || "").slice(0, 3), kelas: String(d && d.kelas || "").slice(0, 12) });
  try {
    const r = await fetch(env.OPR_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body, redirect: "follow" });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = null; }
    if (!j) return json({ ok: false, error: "Apps Script tidak memberi jawapan yang sah" }, 502);
    return json(j, j.ok ? 200 : 400);
  } catch (e) { return json({ ok: false, error: "Tidak dapat menghubungi Google: " + String(e && e.message || e) }, 502); }
}
export const onRequest = () => json({ ok: false, error: "Guna POST" }, 405);
