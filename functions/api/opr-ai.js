// Mod Kreatif AI untuk Penjana OPR (Cloudflare Pages Function: /api/opr-ai). PILIHAN — laman berfungsi tanpanya.
// Rahsia di Cloudflare (Settings -> Variables and secrets) — isi SATU sahaja:
//   GEMINI_API_KEY     kunci API Google Gemini (aistudio.google.com/apikey)   <- digunakan dahulu jika ada
//   ANTHROPIC_API_KEY  kunci API Claude (console.anthropic.com)
// Pilihan: OPR_AI_MODEL (lalai gemini-flash-latest bagi Gemini, claude-sonnet-5-5 bagi Claude)
// Tanpa sebarang kunci, Mod Kreatif disembunyikan.
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

const SYS_TEKS = `Anda pembantu penulisan Laporan Satu Muka Surat (OPR) untuk guru sekolah menengah di Malaysia.
Tulis semula kandungan dalam Bahasa Melayu baku yang formal, ringkas dan jelas, sesuai untuk laporan rasmi sekolah.
Peraturan:
- Kekalkan fakta asal. JANGAN reka nombor, peratus, nama, tarikh atau perkara yang tiada dalam input.
- Betulkan ejaan, tatabahasa dan huruf besar. Setiap item satu ayat lengkap, maksimum 18 patah perkataan.
- Objektif dimulakan dengan kata kerja (cth. "Meningkatkan", "Membimbing"). Maksimum 4 item bagi setiap senarai.
- Jika senarai kosong, kekalkan kosong — kecuali "impak" atau "cadangan" boleh dicadangkan secara umum berdasarkan objektif dan aktiviti (tanpa angka).
- Nama program: huruf besar pada awal perkataan, tanpa titik di hujung.
Balas HANYA dengan JSON: {"program":"","objektif":[],"aktiviti":[],"impak":[],"cadangan":[],"sasaran":"","nota":"satu ayat ringkas tentang perubahan"}`;

const SYS_GAMBAR = `Anda pereka susun atur gambar untuk laporan satu muka surat (OPR) sekolah.
Anda diberi beberapa gambar bernombor (0, 1, 2, ...). Pilih susunan terbaik:
- "order": senarai nombor gambar mengikut keutamaan. Gambar pertama ialah gambar utama: pilih yang paling jelas menunjukkan aktiviti program (orang beraktiviti, tidak kabur, pencahayaan baik).
- Gugurkan gambar yang kabur teruk atau hampir sama dengan gambar lain (senaraikan dalam "buang").
- "layout": satu daripada "auto", "sorotan" (satu gambar utama besar), "grid", "jalur". Pilih "sorotan" jika ada satu gambar yang jelas paling menarik.
- "fokus": bagi setiap gambar, titik fokus {"i":nombor,"fx":0-1,"fy":0-1} supaya muka/aktiviti utama tidak terpotong.
Balas HANYA dengan JSON: {"order":[],"buang":[],"layout":"auto","fokus":[],"nota":"satu ayat ringkas"}`;

function pickJSON(t) { const m = String(t || "").match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]); } catch { return null; } }
const strs = (a, n) => (Array.isArray(a) ? a : []).map(x => String(x || "").slice(0, 400)).filter(Boolean).slice(0, n);

const provider = env => env.GEMINI_API_KEY ? "gemini" : env.ANTHROPIC_API_KEY ? "claude" : "";
export async function onRequestGet({ env }) { const p = provider(env); return json({ ok: true, ai: !!p, name: p === "gemini" ? "Gemini" : p === "claude" ? "Claude" : "" }); }

async function askGemini(env, system, content) {
  const parts = content.map(c => c.type === "image" ? { inline_data: { mime_type: c.source.media_type, data: c.source.data } } : { text: c.text });
  const model = env.OPR_AI_MODEL || "gemini-flash-latest";
  const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
    method: "POST", headers: { "x-goog-api-key": env.GEMINI_API_KEY, "content-type": "application/json" },
    body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", maxOutputTokens: 4096, temperature: 0.4 } }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error("Gemini tidak dapat dihubungi" + (j && j.error && j.error.message ? ": " + j.error.message : ""));
  return ((j.candidates || [])[0]?.content?.parts || []).map(p => p.text || "").join("");
}
async function askClaude(env, system, content) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST", headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: env.OPR_AI_MODEL || "claude-sonnet-5-5", max_tokens: 1500, system, messages: [{ role: "user", content }] }) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error("Claude tidak dapat dihubungi" + (j && j.error && j.error.message ? ": " + j.error.message : ""));
  return (j.content || []).filter(c => c.type === "text").map(c => c.text).join("");
}

export async function onRequestPost({ request, env }) {
  if (!provider(env)) return json({ ok: false, error: "Mod Kreatif AI belum disediakan oleh pentadbir laman" }, 503);
  const len = Number(request.headers.get("content-length") || 0);
  if (len > 4 * 1024 * 1024) return json({ ok: false, error: "Data terlalu besar" }, 413);
  let d; try { d = await request.json(); } catch { return json({ ok: false, error: "Data tidak sah" }, 400); }
  let system, content;
  if (d.task === "teks") {
    const x = d.data || {};
    const inp = { unit: String(x.unit || "").slice(0, 40), program: String(x.program || "").slice(0, 200), sasaran: String(x.sasaran || "").slice(0, 200),
      objektif: strs(x.objektif, 8), aktiviti: strs(x.aktiviti, 8), impak: strs(x.impak, 8), cadangan: strs(x.cadangan, 8) };
    system = SYS_TEKS; content = [{ type: "text", text: "Kandungan OPR (JSON):\n" + JSON.stringify(inp) }];
  } else if (d.task === "gambar") {
    const imgs = (Array.isArray(d.images) ? d.images : []).slice(0, 8);
    if (!imgs.length) return json({ ok: false, error: "Tiada gambar" }, 400);
    content = [];
    imgs.forEach((b64, i) => {
      if (typeof b64 !== "string" || !/^[A-Za-z0-9+/=]+$/.test(b64) || b64.length > 600000) return;
      content.push({ type: "text", text: "Gambar " + i + ":" }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64 } });
    });
    content.push({ type: "text", text: "Program: " + String(d.program || "").slice(0, 200) + ". Bilangan gambar: " + imgs.length + "." });
    system = SYS_GAMBAR;
  } else return json({ ok: false, error: "Tugasan tidak sah" }, 400);
  try {
    const text = provider(env) === "gemini" ? await askGemini(env, system, content) : await askClaude(env, system, content);
    const out = pickJSON(text);
    if (!out) return json({ ok: false, error: "Jawapan AI tidak dapat dibaca. Cuba lagi." }, 502);
    return json({ ok: true, result: out });
  } catch (e) { return json({ ok: false, error: String(e && e.message || e) }, 502); }
}
