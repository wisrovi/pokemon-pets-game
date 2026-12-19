const CDN_BASE = "https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev";

let currentLang = "en";
let currentTheme = "dark";

function detectOS() {
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("android")) return "android";
  if (ua.includes("windows")) return "windows";
  return "linux";
}

function updateBannerText() {
  const os = detectOS();
  const labels = {
    en: {
      android: "📱 Android detected: download the APK directly or scan the QR code.",
      linux: "🐧 Linux detected: use the 1-line installer or download the binary.",
      windows: "🪟 Windows detected: download the .EXE or run PowerShell."
    },
    es: {
      android: "📱 Detectamos Android: descarga el APK directamente o escanea el QR.",
      linux: "🐧 Detectamos Linux: usa el comando de 1 línea o descarga el binario.",
      windows: "🪟 Detectamos Windows: descarga el .EXE o usa PowerShell."
    }
  };
  const banner = document.getElementById("detectedBanner");
  if (banner) banner.textContent = labels[currentLang][os];
}

function highlightOS() {
  const os = detectOS();
  updateBannerText();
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
      badge.setAttribute("data-en", `✅ Version ${data.version} live on Cloudflare R2 • Updated ${data.updatedAt}`);
      badge.setAttribute("data-es", `✅ Versión ${data.version} activa en Cloudflare R2 • Actualizado ${data.updatedAt}`);
      badge.textContent = badge.getAttribute(`data-${currentLang}`);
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
    btn.textContent = currentLang === "en" ? "Copied!" : "¡Copiado!";
    setTimeout(() => (btn.textContent = prev), 1600);
  });
});

const langBtn = document.getElementById("langToggle");
if (langBtn) {
  langBtn.addEventListener("click", () => {
    currentLang = currentLang === "en" ? "es" : "en";
    document.documentElement.lang = currentLang;
    langBtn.textContent = currentLang === "en" ? "ES" : "EN";
    document.querySelectorAll("[data-en]").forEach((el) => {
      const val = el.getAttribute(`data-${currentLang}`);
      if (val) el.innerHTML = val;
    });
    updateBannerText();
  });
}

const themeBtn = document.getElementById("themeToggle");
if (themeBtn) {
  themeBtn.addEventListener("click", () => {
    currentTheme = currentTheme === "dark" ? "light" : "dark";
    if (currentTheme === "light") {
      document.documentElement.setAttribute("data-theme", "light");
      themeBtn.textContent = "🌙";
    } else {
      document.documentElement.removeAttribute("data-theme");
      themeBtn.textContent = "☀️";
    }
  });
}

highlightOS();
loadVersion();
