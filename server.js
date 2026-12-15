require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "32kb" }));
app.use(rateLimit({ windowMs: 60 * 1000, limit: 45, standardHeaders: true, legacyHeaders: false }));
app.use(express.static(path.join(__dirname, "public")));

function isTikTokUrl(value) {
  try {
    const u = new URL(value);
    return ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"].includes(u.hostname);
  } catch { return false; }
}
function cleanString(v, max = 2000) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
async function fetchJson(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const body = await response.text();
    let data = {};
    try { data = body ? JSON.parse(body) : {}; } catch { throw new Error("Provider mengirim respons yang bukan JSON."); }
    if (!response.ok) throw new Error(data.error || `Provider merespons HTTP ${response.status}.`);
    return data;
  } finally { clearTimeout(timer); }
}

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "NATZZ TOOLS" }));

app.post("/api/preview", async (req, res) => {
  const url = cleanString(req.body?.url);
  if (!isTikTokUrl(url)) return res.status(400).json({ error: "Masukkan URL TikTok yang valid." });
  const endpoint = process.env.TIKTOK_OEMBED_URL;
  if (!endpoint) return res.status(503).json({ error: "Pratinjau belum dikonfigurasi oleh admin." });
  try {
    const data = await fetchJson(`${endpoint}?url=${encodeURIComponent(url)}`);
    res.json({
      title: cleanString(data.title, 300),
      author: cleanString(data.author_name, 120),
      thumbnail: cleanString(data.thumbnail_url, 2000),
      provider: "TikTok oEmbed"
    });
  } catch (e) {
    res.status(502).json({ error: `Pratinjau tidak tersedia: ${e.message}` });
  }
});

app.post("/api/preset", async (req, res) => {
  const url = cleanString(req.body?.url);
  if (!isTikTokUrl(url)) return res.status(400).json({ error: "Masukkan URL TikTok yang valid." });
  const endpoint = process.env.PRESET_SEARCH_API_URL;
  if (!endpoint) return res.status(503).json({ error: "Preset Finder belum terhubung ke layanan pencarian preset. Admin perlu mengatur PRESET_SEARCH_API_URL." });
  try {
    const headers = { "Content-Type": "application/json" };
    if (process.env.PRESET_SEARCH_API_KEY) headers.Authorization = `Bearer ${process.env.PRESET_SEARCH_API_KEY}`;
    const data = await fetchJson(endpoint, { method: "POST", headers, body: JSON.stringify({ url }) });
    const results = Array.isArray(data.results) ? data.results.slice(0, 10).map(x => ({
      title: cleanString(x.title, 160),
      url: cleanString(x.url, 1000),
      source: cleanString(x.source, 100)
    })).filter(x => /^https:\/\//i.test(x.url)) : [];
    res.json({ found: results.length > 0, results });
  } catch (e) { res.status(502).json({ error: `Pencarian preset gagal: ${e.message}` }); }
});

app.post("/api/media", async (req, res) => {
  const url = cleanString(req.body?.url);
  const purpose = cleanString(req.body?.purpose, 10);
  const quality = cleanString(req.body?.quality, 3);
  if (!isTikTokUrl(url)) return res.status(400).json({ error: "Masukkan URL TikTok yang valid." });
  if (!["video", "mp3"].includes(purpose)) return res.status(400).json({ error: "Jenis proses tidak valid." });
  if (process.env.MEDIA_PROVIDER_VERIFIES_RIGHTS !== "true") {
    return res.status(403).json({ error: "Fitur media dinonaktifkan. Admin harus menghubungkan provider yang memverifikasi izin pemilik konten terlebih dahulu." });
  }
  const endpoint = process.env.AUTHORIZED_MEDIA_API_URL;
  if (!endpoint) return res.status(503).json({ error: "Layanan media resmi belum dikonfigurasi." });
  try {
    const headers = { "Content-Type": "application/json" };
    if (process.env.AUTHORIZED_MEDIA_API_KEY) headers.Authorization = `Bearer ${process.env.AUTHORIZED_MEDIA_API_KEY}`;
    const data = await fetchJson(endpoint, {
      method: "POST", headers,
      body: JSON.stringify({ url, purpose, quality: purpose === "mp3" ? (["128","192","320"].includes(quality) ? quality : "192") : undefined })
    }, 30000);
    // The provider is responsible for checking rights and returning a temporary authorized URL.
    const downloadUrl = cleanString(data.downloadUrl, 2000);
    if (!/^https:\/\//i.test(downloadUrl)) throw new Error("Provider tidak memberikan tautan unduhan HTTPS yang valid.");
    res.json({ downloadUrl, filename: cleanString(data.filename, 180) || (purpose === "mp3" ? "audio.mp3" : "video.mp4"), expiresAt: data.expiresAt || null });
  } catch (e) { res.status(502).json({ error: `Pemrosesan media gagal: ${e.message}` }); }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`NATZZ TOOLS running at http://localhost:${PORT}`));
