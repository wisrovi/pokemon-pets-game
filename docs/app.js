const CDN_BASE = "https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev";

function detectOS() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("android")) return "android";
  if (ua.includes("windows")) return "windows";
  return "linux";
}

function highlightOS() {
  const os = detectOS();
  const labels = {
    android: "📱 Detectamos Android: descarga el APK directamente o escanea el QR.",
    linux: "🐧 Detectamos Linux: usa el comando de 1 línea o descarga el binario.",
    windows: "🪟 Detectamos Windows: descarga el .EXE o usa PowerShell."
  };
  const banner = document.getElementById("detectedBanner");
  if (banner) banner.textContent = labels[os];
  document.querySelectorAll(".install-card").forEach((card) => {
    if (card.getAttribute("data-os") === os) {
      card.classList.add("recommended");
    }
  });
}

async function loadVersion() {
  try {
    const res = await fetch(`${CDN_BASE}/download/version.json`);
    if (!res.ok) return;
    const data = await res.json();
    const badge = document.getElementById("versionBadge");
    if (badge) {
      badge.textContent = `✅ Versión ${data.version} activa en Cloudflare R2 • Actualizado ${data.updatedAt}`;
    }
    if (data.files) {
      for (const [name, info] of Object.entries(data.files)) {
        const el = document.querySelector(`[data-size="${name}"]`);
        if (el && info.sizeMb) el.textContent = `${info.sizeMb} MB`;
      }
    }
  } catch {
    // Keep fallback labels
  }
}

document.querySelectorAll(".copy-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const target = document.getElementById(btn.getAttribute("data-copy"));
    if (!target) return;
    await navigator.clipboard.writeText(target.textContent || "");
    const prev = btn.textContent;
    btn.textContent = "¡Copiado!";
    setTimeout(() => (btn.textContent = prev), 1600);
  });
});

let currentLang = "es";
const langBtn = document.getElementById("langToggle");
if (langBtn) {
  langBtn.addEventListener("click", () => {
    currentLang = currentLang === "es" ? "en" : "es";
    langBtn.textContent = currentLang === "es" ? "EN" : "ES";
    document.querySelectorAll("[data-es]").forEach((el) => {
      const val = el.getAttribute(`data-${currentLang}`);
      if (val) el.innerHTML = val;
    });
  });
}

highlightOS();
loadVersion();
