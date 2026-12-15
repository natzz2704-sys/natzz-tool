const $ = (s) => document.querySelector(s);
const urlInput = $("#tiktokUrl");
const processBtn = $("#processBtn");
const result = $("#result");
let activeTool = "preset";
let historyItems = [];
const titles = { preset: "TikTok Preset Finder", video: "TikTok Video Downloader", mp3: "TikTok to MP3" };
const actions = { preset: "Find related presets", video: "Process video", mp3: "Convert to MP3" };

function toast(message) {
  const el = $("#toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.remove("show"), 2800);
}
function validTikTok(value) {
  try { const u = new URL(value); return ["tiktok.com","www.tiktok.com","m.tiktok.com","vm.tiktok.com","vt.tiktok.com"].includes(u.hostname); }
  catch { return false; }
}
function setResult(kind, title, message) {
  result.className = `result-panel ${kind || ""}`;
  result.replaceChildren();
  const icon = document.createElement("div"); icon.className = "empty-icon"; icon.textContent = kind === "error" ? "!" : kind === "success" ? "✓" : "✧";
  const strong = document.createElement("strong"); strong.textContent = title;
  const p = document.createElement("p"); p.textContent = message;
  result.append(icon, strong, p);
}
function addHistory(url, tool) {
  historyItems = [{ url, tool }, ...historyItems.filter(x => x.url !== url || x.tool !== tool)].slice(0, 6);
  renderHistory();
}
function renderHistory() {
  const el = $("#history"); el.replaceChildren();
  if (!historyItems.length) { const s = document.createElement("span"); s.className = "history-empty"; s.textContent = "Belum ada aktivitas."; el.append(s); return; }
  historyItems.forEach(item => { const b = document.createElement("button"); b.className = "history-chip"; b.type = "button"; b.textContent = `${item.tool.toUpperCase()} · ${item.url}`; b.title = "Gunakan link ini lagi"; b.onclick = () => { urlInput.value = item.url; updateCount(); window.scrollTo({ top: $(".workspace").offsetTop - 20, behavior: "smooth" }); }; el.append(b); });
}
function updateCount() { $("#urlState").textContent = `${urlInput.value.length} / 2000`; }
function setTool(tool) {
  activeTool = tool;
  document.querySelectorAll(".tool-card").forEach(c => c.classList.toggle("active", c.dataset.tool === tool));
  $("#workspaceTitle").textContent = titles[tool];
  $("#processText").textContent = actions[tool];
  $("#qualityRow").classList.toggle("hidden", tool !== "mp3");
  setResult("", "Your results will appear here", "Tempel link TikTok untuk mulai menggunakan tools.");
}
document.querySelectorAll(".tool-card").forEach(c => c.addEventListener("click", () => setTool(c.dataset.tool)));
urlInput.addEventListener("input", updateCount);
$("#clearBtn").addEventListener("click", () => { urlInput.value = ""; updateCount(); urlInput.focus(); });
$("#clearHistory").addEventListener("click", () => { historyItems = []; renderHistory(); toast("Riwayat aktivitas dibersihkan."); });

async function api(path, payload) {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request gagal (${response.status}).`);
  return data;
}
function addDownload(url, filename, label) {
  const a = document.createElement("a"); a.className = "download-link"; a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = label; a.download = filename || ""; result.append(a);
}
async function process() {
  const url = urlInput.value.trim();
  if (!url) return toast("Tempel link TikTok terlebih dahulu.");
  if (!validTikTok(url)) return setResult("error", "Link tidak valid", "Gunakan URL dari tiktok.com, vm.tiktok.com, atau vt.tiktok.com.");
  processBtn.disabled = true; $("#processText").innerHTML = '<span class="spinner"></span>Processing...';
  setResult("", "Sedang memproses", "Mohon tunggu, kami sedang menghubungi layanan.");
  try {
    if (activeTool === "preset") {
      const data = await api("/api/preset", { url });
      if (!data.found) setResult("", "Preset belum ditemukan", "Belum ada referensi preset terkait yang tersedia untuk video ini.");
      else {
        result.className = "result-panel success"; result.replaceChildren();
        const h = document.createElement("strong"); h.textContent = `Ditemukan ${data.results.length} referensi preset`;
        const p = document.createElement("p"); p.textContent = "Periksa sumber sebelum membuka tautan.";
        const links = document.createElement("div"); links.className = "result-links";
        data.results.forEach(item => { const a = document.createElement("a"); a.className = "result-link"; a.href = item.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = `${item.title || "Preset reference"}${item.source ? " · " + item.source : ""} ↗`; links.append(a); });
        result.append(h, p, links);
      }
    } else {
      // Preview is optional; it provides a thumbnail only when TikTok oEmbed is configured.
      let preview = null;
      try { preview = await api("/api/preview", { url }); } catch {}
      const data = await api("/api/media", { url, purpose: activeTool, quality: $("#quality").value });
      result.className = "result-panel success"; result.replaceChildren();
      if (preview?.thumbnail) {
        const top = document.createElement("div"); top.className = "result-top";
        const img = document.createElement("img"); img.src = preview.thumbnail; img.alt = "Video thumbnail"; img.referrerPolicy = "no-referrer";
        const info = document.createElement("div"); const strong = document.createElement("strong"); strong.textContent = preview.title || "TikTok video";
        const p = document.createElement("p"); p.textContent = preview.author ? `By ${preview.author}` : "Video preview"; info.append(strong,p); top.append(img,info); result.append(top);
      } else {
        const h = document.createElement("strong"); h.textContent = "File siap diunduh"; result.append(h);
      }
      const p = document.createElement("p"); p.textContent = "Tautan sementara dari provider. Gunakan hanya jika kamu memiliki izin."; result.append(p);
      addDownload(data.downloadUrl, data.filename, activeTool === "mp3" ? "Download MP3 ↓" : "Download video ↓");
    }
    addHistory(url, activeTool);
  } catch (error) {
    setResult("error", "Layanan belum tersedia", error.message);
    toast(error.message);
  } finally {
    processBtn.disabled = false; $("#processText").textContent = actions[activeTool];
  }
}
processBtn.addEventListener("click", process);
urlInput.addEventListener("keydown", e => { if (e.key === "Enter") process(); });
updateCount(); renderHistory();
