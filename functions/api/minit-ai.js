// Penjana Minit Curai — AI Gemini (Cloudflare Pages Function: /api/minit-ai). Guna rahsia GEMINI_API_KEY yang sama dengan Penjana OPR.
// Pilihan: MINIT_AI_MODEL (lalai: OPR_AI_MODEL atau gemini-flash-latest).
// Rakaman audio dimuat naik TERUS dari pelayar ke Google (sesi muat naik yang dibuka di sini) supaya fail besar tidak
// melalui Cloudflare. Jika pelayar tidak dapat menghantar terus, fail dihantar dalam cebisan 8 MB melalui fungsi ini.
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const API = "https://generativelanguage.googleapis.com";
const clip = (s, n) => String(s ?? "").slice(0, n);
const model = env => env.MINIT_AI_MODEL || env.OPR_AI_MODEL || "gemini-flash-latest";

const SYS = `Anda setiausaha mesyuarat yang berpengalaman di sebuah sekolah menengah di Malaysia. Tugas anda: menulis MINIT CURAI mesyuarat yang rasmi, tepat dan kemas.
Sumber maklumat (gunakan SEMUA yang diberi): (a) butiran mesyuarat & senarai kehadiran, (b) agenda serta nota ringkas setiap agenda, (c) nota umum, (d) gambar nota tulisan tangan jika ada, (e) rakaman audio mesyuarat jika ada.
PERATURAN:
1. Ikut SUSUNAN AGENDA yang diberi. Jangan tukar tajuk agenda kecuali membetulkan ejaan. Perkara penting dalam rakaman/nota yang tiada dalam agenda dimasukkan di bawah agenda "Hal-hal Lain" (atau "Other Matters"); tambah agenda itu sebelum Penutup jika belum ada.
2. Setiap agenda mengandungi butiran bernombor (aplikasi akan menomborkan 1.1, 1.2 ...). Satu butiran = satu perkara/keputusan, 1-3 ayat, ayat lepas yang formal ("Pengerusi memaklumkan bahawa ...", "Mesyuarat bersetuju ...", "Puan X mencadangkan ..."). Senarai/angka terperinci boleh diletakkan dalam "sub".
3. "tindakan": siapa yang perlu bertindak (nama/jawatan, cth. "Semua Ketua Panitia", "Pn. Chong Lee Ching") atau "Makluman" jika sekadar makluman. Biarkan kosong untuk ucapan/aluan.
4. JANGAN reka fakta, angka, tarikh, nama atau keputusan yang tiada dalam sumber. Jika audio tidak jelas, tulis secara umum. Jika nota bertulis dan audio bercanggah, utamakan nota bertulis.
5. Gunakan nama orang mengikut ejaan dalam senarai kehadiran (betulkan nama yang tersalah dengar kepada nama terdekat dalam senarai). Gunakan gelaran En./Pn./Cik/Mr/Ms/Madam mengikut bahasa minit.
6. "Pengesahan minit lalu": nyatakan siapa mencadangkan dan menyokong jika disebut; jika tidak, tulis bahawa minit disahkan tanpa pindaan.
7. "Perkara berbangkit": nyatakan status setiap tindakan daripada minit lalu yang diberi jika dibincangkan; jika tiada, tulis "Tiada perkara berbangkit." / "There were no matters arising."
8. Penutup: ucapan terima kasih pengerusi. "masa_tamat": masa mesyuarat ditangguhkan jika diketahui (cth. "3.25 petang"), jika tidak kosong.
9. Bahasa minit: ikut "bahasa" yang diminta (ms = Bahasa Melayu baku; en = formal British English). Ejaan dan tatabahasa mesti betul.
10. "nota": satu atau dua ayat kepada setiausaha tentang perkara yang perlu disemak (cth. nama/angka yang kurang jelas dalam audio). Kosong jika tiada.
Balas HANYA dengan JSON mengikut skema.`;

const SCHEMA = { type: "OBJECT", properties: {
  agenda: { type: "ARRAY", items: { type: "OBJECT", properties: {
    tajuk: { type: "STRING" },
    butiran: { type: "ARRAY", items: { type: "OBJECT", properties: { teks: { type: "STRING" }, sub: { type: "ARRAY", items: { type: "STRING" } }, tindakan: { type: "STRING" } }, required: ["teks"] } } },
    required: ["tajuk", "butiran"] } },
  masa_tamat: { type: "STRING" }, nota: { type: "STRING" } }, required: ["agenda"] };

async function g(env, path, init = {}) {
  const r = await fetch(API + path, { ...init, headers: { "x-goog-api-key": env.GEMINI_API_KEY, ...(init.headers || {}) } });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
  return { r, j, t };
}
const okUploadUrl = u => typeof u === "string" && u.startsWith(API + "/upload/") && u.length < 2000;

export async function onRequestGet({ env }) { return json({ ok: true, ai: !!env.GEMINI_API_KEY, model: env.GEMINI_API_KEY ? model(env) : "" }); }

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return json({ ok: false, error: "AI belum disediakan oleh pentadbir laman (GEMINI_API_KEY)" }, 503);
  const url = new URL(request.url);

  // Cebisan audio (laluan sandaran): badan = bait mentah, ?u=<upload url>&off=<offset>&fin=1
  if (url.searchParams.get("action") === "chunk") {
    const u = url.searchParams.get("u"), off = Number(url.searchParams.get("off") || 0), fin = url.searchParams.get("fin") === "1";
    if (!okUploadUrl(u) || !(off >= 0)) return json({ ok: false, error: "Sesi muat naik tidak sah" }, 400);
    const buf = await request.arrayBuffer();
    if (buf.byteLength > 9 * 1024 * 1024) return json({ ok: false, error: "Cebisan terlalu besar" }, 413);
    const r = await fetch(u, { method: "POST", headers: { "X-Goog-Upload-Command": fin ? "upload, finalize" : "upload", "X-Goog-Upload-Offset": String(off) }, body: buf });
    const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
    if (!r.ok) return json({ ok: false, error: "Muat naik audio gagal (" + r.status + ")" }, 502);
    return json({ ok: true, file: j && j.file || null });
  }

  if (Number(request.headers.get("content-length") || 0) > 8 * 1024 * 1024) return json({ ok: false, error: "Data terlalu besar" }, 413);
  let d; try { d = await request.json(); } catch { return json({ ok: false, error: "Data tidak sah" }, 400); }

  if (d.action === "upload_start") {
    const size = Number(d.size || 0), mime = clip(d.mime, 80);
    if (!(size > 0) || size > 500 * 1024 * 1024 || !/^(audio|video)\//.test(mime)) return json({ ok: false, error: "Fail audio tidak sah (maksimum 500 MB)" }, 400);
    const h = { "X-Goog-Upload-Protocol": "resumable", "X-Goog-Upload-Command": "start", "X-Goog-Upload-Header-Content-Length": String(size),
      "X-Goog-Upload-Header-Content-Type": mime, "Content-Type": "application/json" };
    const origin = request.headers.get("origin"); if (origin) h.Origin = origin;
    const r = await fetch(API + "/upload/v1beta/files", { method: "POST", headers: { "x-goog-api-key": env.GEMINI_API_KEY, ...h },
      body: JSON.stringify({ file: { display_name: clip(d.name || "rakaman-mesyuarat", 100) } }) });
    const up = r.headers.get("x-goog-upload-url");
    if (!r.ok || !up) return json({ ok: false, error: "Tidak dapat membuka sesi muat naik Gemini (" + r.status + ")" }, 502);
    return json({ ok: true, url: up });
  }

  if (d.action === "status") {
    const name = clip(d.name, 80); if (!/^files\/[a-z0-9-]+$/.test(name)) return json({ ok: false, error: "Nama fail tidak sah" }, 400);
    const { r, j } = await g(env, "/v1beta/" + name);
    if (!r.ok || !j) return json({ ok: false, error: "Status fail tidak dapat dibaca" }, 502);
    return json({ ok: true, state: j.state, uri: j.uri, mime: j.mimeType });
  }

  if (d.action === "delete") {
    const name = clip(d.name, 80); if (/^files\/[a-z0-9-]+$/.test(name)) await g(env, "/v1beta/" + name, { method: "DELETE" });
    return json({ ok: true });
  }

  if (d.action === "draft") {
    const m = d.meta || {}, arr = (a, n) => (Array.isArray(a) ? a : []).slice(0, n);
    const input = {
      bahasa: d.bahasa === "en" ? "en" : "ms",
      mesyuarat: clip(m.mesyuarat, 160), bil: clip(m.bil, 30), tarikh: clip(m.tarikh, 40), masa: clip(m.masa, 40), tempat: clip(m.tempat, 80), pengerusi: clip(m.pengerusi, 100),
      hadir: arr(d.hadir, 120).map(x => clip(x.n, 90) + (x.j ? " (" + clip(x.j, 60) + ")" : "")),
      tidak_hadir: arr(d.tidakHadir, 60).map(x => clip(x.n, 90) + (x.s ? " — " + clip(x.s, 60) : "")),
      turut_hadir: arr(d.turut, 30).map(x => clip(x, 120)),
      agenda: arr(d.agenda, 30).map(a => ({ tajuk: clip(a.tajuk, 160), nota: clip(a.nota, 6000) })),
      nota_umum: clip(d.notaUmum, 20000),
      tindakan_minit_lalu: arr(d.berbangkit, 40).map(x => ({ perkara: clip(x.perkara, 400), tindakan: clip(x.tindakan, 120) }))
    };
    const parts = [{ text: "MAKLUMAT MESYUARAT (JSON):\n" + JSON.stringify(input) }];
    arr(d.images, 6).forEach((b64, i) => {
      if (typeof b64 === "string" && /^[A-Za-z0-9+/=]+$/.test(b64) && b64.length < 1500000) parts.push({ text: "Gambar nota " + (i + 1) + ":" }, { inline_data: { mime_type: "image/jpeg", data: b64 } });
    });
    if (d.file && typeof d.file.uri === "string" && d.file.uri.startsWith(API + "/v1beta/files/"))
      parts.push({ text: "Rakaman audio mesyuarat (dengar keseluruhannya dan gunakan bersama nota di atas):" }, { file_data: { mime_type: clip(d.file.mime, 80) || "audio/mpeg", file_uri: d.file.uri } });
    const { r, j } = await g(env, "/v1beta/models/" + encodeURIComponent(model(env)) + ":generateContent", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ system_instruction: { parts: [{ text: SYS }] }, contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, maxOutputTokens: 16384, temperature: 0.3 } }) });
    if (!r.ok || !j) return json({ ok: false, error: "Gemini gagal" + (j && j.error && j.error.message ? ": " + j.error.message : " (" + r.status + ")") }, 502);
    const text = ((j.candidates || [])[0]?.content?.parts || []).map(p => p.text || "").join("");
    let out = null; try { out = JSON.parse(text); } catch { const mm = text.match(/\{[\s\S]*\}/); if (mm) try { out = JSON.parse(mm[0]); } catch {} }
    if (!out || !Array.isArray(out.agenda)) return json({ ok: false, error: "Jawapan AI tidak dapat dibaca. Cuba lagi." }, 502);
    return json({ ok: true, draft: out, model: model(env) });
  }
  return json({ ok: false, error: "Tindakan tidak sah" }, 400);
}
