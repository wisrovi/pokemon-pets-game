const CDN_BASE = "https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev";

let currentLang = "en";
let currentTheme = "dark";
let currentStarter = "pikachu";
let currentVideo = "01_controller";

// 1. Starter Evolution Explorer
const STARTER_CHAINS = {
  pikachu: ["pikachu", "raichu"],
  charmander: ["charmander", "charmeleon", "charizard"],
  squirtle: ["squirtle", "wartortle", "blastoise"],
  bulbasaur: ["bulbasaur", "ivysaur", "venusaur"],
  eevee: ["eevee", "sylveon"],
  riolu: ["riolu", "lucario"]
};

function renderEvolutionExplorer() {
  const stage = document.getElementById("evoStage");
  if (!stage) return;
  const chain = STARTER_CHAINS[currentStarter] || ["pikachu", "raichu"];
  stage.innerHTML = chain
    .map(
      (sp, idx) =>
        `${idx > 0 ? '<div class="evo-arrow">➜</div>' : ""}` +
        `<div class="evo-node"><img src="assets/sprites/${sp}.png" alt="${sp}" /><span>${sp.toUpperCase()}</span></div>`
    )
    .join("");
}

document.querySelectorAll("#starterPicker .tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#starterPicker .tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentStarter = btn.getAttribute("data-starter") || "pikachu";
    renderEvolutionExplorer();
  });
});

// 2. Bilingual Video Player
function updateVideoPlayer() {
  const vid = document.getElementById("promoVideoPlayer");
  if (!vid) return;
  const nextSrc = `${CDN_BASE}/download/promo_${currentVideo}_${currentLang}.mp4`;
  if (vid.src !== nextSrc) {
    vid.src = nextSrc;
  }
}

document.querySelectorAll("#videoTabs .tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#videoTabs .tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentVideo = btn.getAttribute("data-video") || "01_controller";
    updateVideoPlayer();
  });
});

// 3. Playable HTML5 Mini-Arena
(function initMiniArena() {
  const canvas = document.getElementById("miniArenaCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("miniStatus");
  const superBtn = document.getElementById("miniSuperBtn");

  const spriteImgs = {};
  ["pikachu", "raichu", "charmeleon", "charizard"].forEach((n) => {
    const im = new Image();
    im.src = `assets/sprites/${n}.png`;
    spriteImgs[n] = im;
  });

  const house = { x: 760, y: 340, sleeping: true };
  const mounds = [
    { x: 650, y: 325, col: "#a16207", lbl: "FURY", kind: "brown" },
    { x: 695, y: 265, col: "#22c55e", lbl: "HEAL", kind: "green" },
    { x: 615, y: 380, col: "#ef4444", lbl: "EVOL", kind: "red" },
    { x: 710, y: 395, col: "#a855f7", lbl: "BOSS", kind: "boss_evo" }
  ];

  let player = { x: 180, y: 220, vx: 0, vy: 0, fx: 1, fy: 0, hp: 100, rage: 20, specie: "pikachu" };
  let boss = { active: false, x: 710, y: 300, hp: 400, maxHp: 400, scale: 1, specie: "charmeleon" };
  let projs = [];
  const keys = {};

  function setStatus(en, es) {
    if (statusEl) statusEl.textContent = currentLang === "en" ? en : es;
  }

  function resetArena() {
    house.sleeping = true;
    player = { x: 180, y: 220, vx: 0, vy: 0, fx: 1, fy: 0, hp: 100, rage: 20, specie: "pikachu" };
    boss = { active: false, x: 710, y: 300, hp: 400, maxHp: 400, scale: 1, specie: "charmeleon" };
    projs = [];
    if (superBtn) superBtn.disabled = true;
    setStatus("Tip: Walk to the Red Mound & press Dig, or shoot the Minicasa!", "Tip: ¡Ve al Montículo Rojo y pulsa Excavar, o dispara a la Minicasa!");
  }

  function doAction(isSuper = false) {
    if (isSuper && player.rage < 100) return;
    if (!isSuper) {
      for (const m of mounds) {
        if (m.kind !== "boss_evo" && Math.hypot(player.x - m.x, player.y - m.y) < 38) {
          if (m.kind === "red") {
            player.specie = "raichu";
            setStatus("💎 EVOLVED into RAICHU!", "💎 ¡EVOLUCIONÓ a RAICHU!");
          } else if (m.kind === "green") {
            player.hp = Math.min(100, player.hp + 40);
            setStatus("💊 +40 HP Healed!", "💊 ¡+40 HP Curados!");
          } else {
            player.rage = Math.min(100, player.rage + 55);
            setStatus("⚡ +55% Fury Charged!", "⚡ ¡+55% de Furia!");
          }
          if (superBtn) superBtn.disabled = player.rage < 100;
          return;
        }
      }
    } else {
      player.rage = 0;
      if (superBtn) superBtn.disabled = true;
    }
    projs.push({
      x: player.x + player.fx * 24,
      y: player.y + player.fy * 24,
      vx: player.fx * (isSuper ? 9 : 7),
      vy: player.fy * (isSuper ? 9 : 7),
      r: isSuper ? 16 : 8,
      dmg: isSuper ? 85 : 30,
      col: isSuper ? "#facc15" : "#38bdf8"
    });
  }

  window.addEventListener("keydown", (e) => {
    keys[e.key.toLowerCase()] = true;
    if (e.code === "Space" && document.activeElement === document.body) {
      e.preventDefault();
      doAction(false);
    }
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });

  document.querySelectorAll(".pad-btn").forEach((b) => {
    const dir = b.getAttribute("data-dir");
    const on = () => { keys["pad_" + dir] = true; };
    const off = () => { keys["pad_" + dir] = false; };
    b.addEventListener("mousedown", on);
    b.addEventListener("mouseup", off);
    b.addEventListener("mouseleave", off);
    b.addEventListener("touchstart", (e) => { e.preventDefault(); on(); });
    b.addEventListener("touchend", off);
  });

  document.getElementById("miniAttackBtn")?.addEventListener("click", () => doAction(false));
  superBtn?.addEventListener("click", () => doAction(true));
  document.getElementById("miniResetBtn")?.addEventListener("click", resetArena);

  function loop() {
    let dx = 0, dy = 0;
    if (keys["a"] || keys["arrowleft"] || keys["pad_left"]) dx -= 1;
    if (keys["d"] || keys["arrowright"] || keys["pad_right"]) dx += 1;
    if (keys["w"] || keys["arrowup"] || keys["pad_up"]) dy -= 1;
    if (keys["s"] || keys["arrowdown"] || keys["pad_down"]) dy += 1;
    if (dx !== 0 || dy !== 0) {
      const m = Math.hypot(dx, dy);
      player.fx = dx / m;
      player.fy = dy / m;
      player.x = Math.max(30, Math.min(850, player.x + player.fx * 4.2));
      player.y = Math.max(30, Math.min(400, player.y + player.fy * 4.2));
    }

    // Draw simulated desktop overlay backdrop
    ctx.fillStyle = "#080e1d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(30, 41, 59, 0.45)";
    ctx.fillRect(28, 28, 300, 200);
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.fillRect(290, 396, 300, 26);

    // Mounds
    for (const m of mounds) {
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, 13, 8, 0, 0, Math.PI * 2);
      ctx.fillStyle = m.col;
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 10px sans-serif";
      ctx.fillText(m.lbl, m.x - 14, m.y + 18);
    }

    // Minicasa
    ctx.fillStyle = "#fef3c7";
    ctx.fillRect(house.x - 36, house.y - 20, 72, 42);
    ctx.beginPath();
    ctx.moveTo(house.x - 44, house.y - 20);
    ctx.lineTo(house.x, house.y - 52);
    ctx.lineTo(house.x + 44, house.y - 20);
    ctx.fillStyle = "#dc2626";
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("W", house.x - 6, house.y - 26);
    if (house.sleeping) {
      ctx.fillStyle = "#93c5fd";
      ctx.fillText("Zzz", house.x - 10, house.y - 58);
    }

    // Projectiles
    projs = projs.filter((p) => {
      p.x += p.vx;
      p.y += p.vy;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.col;
      ctx.fill();
      if (house.sleeping && Math.hypot(p.x - house.x, p.y - house.y) < 42) {
        house.sleeping = false;
        boss.active = true;
        setStatus("🏠 Boss woke up IN-PLACE! Shoot it!", "🏠 ¡El Boss despertó EN EL SITIO! ¡Atácale!");
        return false;
      }
      if (boss.active && Math.hypot(p.x - boss.x, p.y - boss.y) < 36 * boss.scale) {
        boss.hp = Math.max(0, boss.hp - p.dmg);
        player.rage = Math.min(100, player.rage + 28);
        if (superBtn) superBtn.disabled = player.rage < 100;
        if (boss.hp < 280 && boss.scale === 1) {
          boss.scale = 2.6;
          boss.specie = "charizard";
          setStatus("🍄 Boss evolved & grew GIANT!", "🍄 ¡El Boss evolucionó y creció GIGANTE!");
        }
        if (boss.hp <= 0) {
          boss.active = false;
          house.sleeping = true;
          boss.hp = 400;
          boss.scale = 1;
          boss.specie = "charmeleon";
          setStatus("⭐⭐⭐ YOU WIN! Boss returned to Minicasa to sleep!", "⭐⭐⭐ ¡GANASTE! ¡El Boss volvió a dormir a su Minicasa!");
        }
        return false;
      }
      return p.x > 0 && p.x < canvas.width && p.y > 0 && p.y < canvas.height;
    });

    // Boss
    if (boss.active) {
      const dxB = player.x - boss.x;
      const dyB = player.y - boss.y;
      const dB = Math.hypot(dxB, dyB) || 1;
      if (dB > 90) {
        boss.x += (dxB / dB) * 1.1;
        boss.y += (dyB / dB) * 1.1;
      }
      const bSz = 56 * boss.scale;
      const bImg = spriteImgs[boss.specie];
      if (bImg?.complete) ctx.drawImage(bImg, boss.x - bSz / 2, boss.y - bSz / 2, bSz, bSz);
      ctx.fillStyle = "#a855f7";
      ctx.fillRect(boss.x - 40, boss.y - bSz / 2 - 12, (80 * boss.hp) / boss.maxHp, 6);
    }

    // Player
    const pImg = spriteImgs[player.specie];
    if (pImg?.complete) ctx.drawImage(pImg, player.x - 28, player.y - 28, 56, 56);
    ctx.fillStyle = "#22c55e";
    ctx.fillRect(player.x - 24, player.y - 36, (48 * player.hp) / 100, 5);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(player.x - 24, player.y - 30, (48 * player.rage) / 100, 4);

    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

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
    updateVideoPlayer();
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

// Scroll reveal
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

highlightOS();
loadVersion();
renderEvolutionExplorer();
updateVideoPlayer();
