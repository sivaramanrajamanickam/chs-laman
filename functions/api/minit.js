// Penjana Minit Curai: senarai mesyuarat, ambil minit lalu, simpan minit (Word/PDF/JSON) ke Google Drive (Cloudflare Pages Function: /api/minit).
// Guna Apps Script & rahsia yang sama dengan Penjana OPR: OPR_SCRIPT_URL, OPR_SECRET. Laman dilindungi kata laluan (_middleware.js).
const UNITS = ["pentadbiran", "kurikulum", "hem", "kokurikulum"];
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const clip = (s, n) => String(s ?? "").slice(0, n);
const b64ok = (s, max) => typeof s === "string" && s.length > 20 && s.length <= max && /^[A-Za-z0-9+/=]+$/.test(s.slice(0, 2000));

export async function onRequestPost({ request, env }) {
  if (!env.OPR_SCRIPT_URL || !env.OPR_SECRET) return json({ ok: false, error: "Simpanan Drive belum disediakan oleh pentadbir laman" }, 503);
  // Rakaman audio: badan = teks base64 mentah, dihantar terus (stream) ke Apps Script tanpa diproses di sini — jimat CPU Cloudflare.
  const url = new URL(request.url);
  if (url.searchParams.get("action") === "audio") {
    const q = url.searchParams, len = Number(request.headers.get("content-length") || 0);
    if (!UNITS.includes(q.get("unit"))) return json({ ok: false, error: "Unit tidak sah" }, 400);
    if (!(len > 0) || len > 48 * 1024 * 1024) return json({ ok: false, error: "Rakaman terlalu besar untuk disimpan ke Drive (maksimum ~35 MB)" }, 413);
    const p = new URLSearchParams({ action: "minit_audio", secret: env.OPR_SECRET, unit: q.get("unit"), mesyuarat: clip(q.get("mesyuarat"), 120),
      fname: clip(q.get("fname"), 160), mime: clip(q.get("mime"), 80), oleh: clip(q.get("oleh"), 100) });
    try {
      // Apps Script menjawab POST dengan 302 ke URL keputusan; badan stream tidak boleh dihantar semula, jadi ikut redirect sendiri (GET).
      let r = await fetch(env.OPR_SCRIPT_URL + "?" + p.toString(), { method: "POST", headers: { "Content-Type": "text/plain" }, body: request.body, redirect: "manual" });
      const loc = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && loc) r = await fetch(loc, { redirect: "follow" });
      const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = null; }
      if (!j) return json({ ok: false, error: "Apps Script tidak memberi jawapan yang sah" }, 502);
      return json(j, j.ok ? 200 : 502);
    } catch (e) { return json({ ok: false, error: "Tidak dapat menghubungi Google: " + String(e && e.message || e) }, 502); }
  }
  if (Number(request.headers.get("content-length") || 0) > 40 * 1024 * 1024) return json({ ok: false, error: "Data terlalu besar" }, 413);
  let d; try { d = await request.json(); } catch { return json({ ok: false, error: "Data tidak sah" }, 400); }
  if (!d || !UNITS.includes(d.unit)) return json({ ok: false, error: "Unit tidak sah" }, 400);
  let p;
  if (d.action === "list") p = { action: "minit_senarai", unit: d.unit };
  else if (d.action === "get") p = { action: "minit_ambil", unit: d.unit, mesyuarat: clip(d.mesyuarat, 120) };
  else if (d.action === "save") {
    if (!b64ok(d.docx, 20e6) || !b64ok(d.pdf, 20e6) || !b64ok(d.json, 4e6)) return json({ ok: false, error: "Fail minit tidak sah atau terlalu besar" }, 400);
    p = { action: "minit_simpan", unit: d.unit, mesyuarat: clip(d.mesyuarat, 120), fname: clip(d.fname, 150), oleh: clip(d.oleh, 100), docx: d.docx, pdf: d.pdf, json: d.json };
  } else return json({ ok: false, error: "Tindakan tidak sah" }, 400);
  try {
    const r = await fetch(env.OPR_SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ secret: env.OPR_SECRET, ...p }), redirect: "follow" });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = null; }
    if (!j) return json({ ok: false, error: "Apps Script tidak memberi jawapan yang sah (semak tetapan Web app)" }, 502);
    return json(j, j.ok ? 200 : 502);
  } catch (e) { return json({ ok: false, error: "Tidak dapat menghubungi Google: " + String(e && e.message || e) }, 502); }
}
export const onRequest = () => json({ ok: false, error: "Guna POST" }, 405);
