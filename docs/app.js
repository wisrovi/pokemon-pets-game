const CDN_BASE = "https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev";

let currentLang = "en";
let currentTheme = "dark";
let currentTab = "brawl";

const SHOWCASE_DATA = {
  brawl: {
    gif: "media/hook_1_tap_to_battle.gif",
    tag: "REAL-TIME 60 FPS",
    enTitle: "Instant 1-Tap Multiplayer Brawls",
    esTitle: "Peleas Multijugador en 1 Toque",
    enDesc: "Up to 10 kids join over Wi-Fi with zero typing. Neon elemental projectiles, hit-sparks, screen shake, and a pulsing golden ⚡ SUPER! button keep everyone hooked.",
    esDesc: "Hasta 10 niños se conectan por Wi-Fi sin escribir nada. Proyectiles elementales neón, chispas de impacto, vibración y un botón dorado pulsante ⚡ ¡SÚPER!"
  },
  boss: {
    gif: "media/hook_2_boss_evolution.gif",
    tag: "EVOLVING BOSS 4X",
    enTitle: "4x Giant Mushroom Boss + Evolution",
    esTitle: "Boss Gigante 4x + Evolución",
    enDesc: "A random unique Boss scales HP for 4+ players, evolves at its exclusive purple mound, and grows 4x giant when eating the Red Mushroom!",
    esDesc: "Un Boss único aleatorio escala su vida para 4+ niños, evoluciona en su montículo morado exclusivo y crece 4x con el Hongo Rojo."
  },
  minicasa: {
    gif: "media/demo_minicasa_mounds.gif",
    tag: "INTERACTIVE HOME",
    enTitle: "Don't Wake the Minicasa Guardian!",
    esTitle: "¡No Despiertes al Guardián!",
    enDesc: "The Boss naps inside its wPokemon-Kids Minicasa. Make noise to wake it up in-place (no teleporting!), and it returns to sleep once the match ends.",
    esDesc: "El Boss duerme en su casita wPokemon-Kids. Si haces ruido sale a pelear en el sitio (sin teletransportes) y vuelve a dormir al acabar."
  },
  mobile: {
    gif: "media/demo_android_controller.gif",
    tag: "ANDROID CONTROLLER",
    enTitle: "Kid-Proof Controller + Mobile Arena",
    esTitle: "Mando Infantil + Arena Móvil",
    enDesc: "Animated arcade splash, emoji cards, 🎲 random name, contextual ⛏ dig button, and 3-Phone Hotspot Arena mode when outdoors.",
    esDesc: "Splash arcade animado, cartas con emojis, nombre 🎲 aleatorio, botón ⛏ dinámico y modo Arena Móvil por Hotspot fuera de casa."
  }
};

function renderShowcaseTab() {
  const d = SHOWCASE_DATA[currentTab];
  const img = document.getElementById("showcaseGif");
  const tag = document.getElementById("showcaseTag");
  const title = document.getElementById("showcaseTitle");
  const desc = document.getElementById("showcaseDesc");
  if (img) img.src = d.gif;
  if (tag) tag.textContent = d.tag;
  if (title) title.textContent = currentLang === "en" ? d.enTitle : d.esTitle;
  if (desc) desc.textContent = currentLang === "en" ? d.enDesc : d.esDesc;
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentTab = btn.getAttribute("data-tab") || "brawl";
    renderShowcaseTab();
  });
});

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
    if (card.getAttribute("data-os") === os) card.classList.add("recommended");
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
  } catch {}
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
    renderShowcaseTab();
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

// Scroll reveal animations
const io = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) e.target.classList.add("in");
    });
  },
  { threshold: 0.1 }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

// Elemental spark background canvas
(function initParticles() {
  const c = document.getElementById("bgParticles");
  if (!c) return;
  const ctx = c.getContext("2d");
  const colors = ["#facc15", "#ff6b35", "#38bdf8", "#a855f7", "#22c55e"];
  let w = 0, h = 0;
  function resize() {
    w = c.width = window.innerWidth;
    h = c.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);
  const sparks = Array.from({ length: 42 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 1.5 + Math.random() * 2.5,
    vx: (Math.random() - 0.5) * 0.4,
    vy: -0.25 - Math.random() * 0.45,
    col: colors[i % colors.length]
  }));
  function tick() {
    ctx.clearRect(0, 0, w, h);
    for (const s of sparks) {
      s.x += s.vx;
      s.y += s.vy;
      if (s.y < -10) { s.y = h + 10; s.x = Math.random() * w; }
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = s.col;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }
  tick();
})();

const contactForm = document.getElementById("contactForm");
if (contactForm) {
  contactForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("cName")?.value?.trim() || "";
    const subj = document.getElementById("cSubject")?.value?.trim() || "wPokemon Kids Arena";
    const msg = document.getElementById("cMessage")?.value?.trim() || "";
    const body = encodeURIComponent(`From: ${name}\n\n${msg}`);
    window.location.href = `mailto:wpokemon-kids@wisrovi.dev?subject=${encodeURIComponent(subj)}&body=${body}`;
  });
}

const copyEmailBtn = document.getElementById("copyEmailBtn");
if (copyEmailBtn) {
  copyEmailBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText("wpokemon-kids@wisrovi.dev");
    const prev = copyEmailBtn.textContent;
    copyEmailBtn.textContent = currentLang === "en" ? "✅ Copied: wpokemon-kids@wisrovi.dev" : "✅ Copiado: wpokemon-kids@wisrovi.dev";
    setTimeout(() => (copyEmailBtn.textContent = prev), 1800);
  });
}

highlightOS();
loadVersion();
renderShowcaseTab();
