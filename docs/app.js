const CDN_BASE = "https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev";

let currentLang = "en";
let currentTheme = "dark";
let currentStarter = "pikachu";
let currentVideo = "01_controller";
let currentElemFilter = "all";
let currentSetupMode = "home";
let sfxEnabled = false;
let botEnabled = true;

// Web Audio API Retro SFX
let audioCtx = null;
function playSfx(type) {
  if (!sfxEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    if (type === "shoot") {
      osc.type = "square";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.1);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.start(now);
      osc.stop(now + 0.12);
    } else if (type === "evolve") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.08);
      osc.frequency.setValueAtTime(659, now + 0.16);
      osc.frequency.setValueAtTime(880, now + 0.24);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (type === "super") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.25);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.28);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.12);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  } catch {}
}

// 1. 24-Pokémon Pokedex + Starter Evolution Explorer
const STARTER_CHAINS = {
  pikachu: ["pikachu", "raichu"],
  charmander: ["charmander", "charmeleon", "charizard"],
  squirtle: ["squirtle", "wartortle", "blastoise"],
  bulbasaur: ["bulbasaur", "ivysaur", "venusaur"],
  eevee: ["eevee", "sylveon"],
  riolu: ["riolu", "lucario"]
};

const POKEDEX_24 = [
  { s: "pikachu", n: "Pikachu", e: "electric", st: true },
  { s: "charmander", n: "Charmander", e: "fire", st: true },
  { s: "squirtle", n: "Squirtle", e: "water", st: true },
  { s: "bulbasaur", n: "Bulbasaur", e: "grass", st: true },
  { s: "eevee", n: "Eevee", e: "normal", st: true },
  { s: "riolu", n: "Riolu", e: "fighting", st: true },
  { s: "charizard", n: "Charizard", e: "fire", st: false },
  { s: "blastoise", n: "Blastoise", e: "water", st: false },
  { s: "venusaur", n: "Venusaur", e: "grass", st: false },
  { s: "raichu", n: "Raichu", e: "electric", st: false },
  { s: "torchic", n: "Torchic", e: "fire", st: false },
  { s: "mudkip", n: "Mudkip", e: "water", st: false },
  { s: "treecko", n: "Treecko", e: "grass", st: false },
  { s: "shinx", n: "Shinx", e: "electric", st: false },
  { s: "glaceon", n: "Glaceon", e: "ice", st: false },
  { s: "zoroark_hisui", n: "Zoroark", e: "dark", st: false },
  { s: "sylveon", n: "Sylveon", e: "psychic", st: false },
  { s: "blaziken", n: "Blaziken", e: "fire", st: false },
  { s: "empoleon", n: "Empoleon", e: "water", st: false },
  { s: "sceptile", n: "Sceptile", e: "grass", st: false },
  { s: "luxray", n: "Luxray", e: "electric", st: false },
  { s: "typhlosion", n: "Typhlosion", e: "fire", st: false },
  { s: "gastly", n: "Gastly", e: "dark", st: false },
  { s: "togepi", n: "Togepi", e: "psychic", st: false }
];

const ELEM_EMOJI = {
  electric: "⚡", fire: "🔥", water: "💧", grass: "🌿",
  ice: "❄️", psychic: "🔮", dark: "🌑", fighting: "🥊", normal: "⭐"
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

function renderPokedex() {
  const grid = document.getElementById("pokedexGrid");
  if (!grid) return;
  const list = currentElemFilter === "all" ? POKEDEX_24 : POKEDEX_24.filter((p) => p.e === currentElemFilter);
  grid.innerHTML = list
    .map((p) => {
      const badge = p.st
        ? currentLang === "en" ? "STARTER" : "INICIAL"
        : currentLang === "en" ? "UNLOCKABLE" : "DESBLOQUEABLE";
      return `<div class="poke-card spotlight"><img src="assets/sprites/${p.s}.png" alt="${p.n}" /><strong>${ELEM_EMOJI[p.e] || "⭐"} ${p.n}</strong><span class="poke-badge ${p.st ? "starter" : ""}">${badge}</span></div>`;
    })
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

document.querySelectorAll("#pokedexFilters .tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#pokedexFilters .tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentElemFilter = btn.getAttribute("data-elem") || "all";
    renderPokedex();
  });
});

// 2. Home vs Travel Setup Diagram
function renderSetupDiagram() {
  const el = document.getElementById("setupDiagram");
  if (!el) return;
  const data = currentSetupMode === "home"
    ? [
        { e: "📱", enT: "Kids' Phones", esT: "Móviles de los Niños", enD: "Open app & tap 1 giant button to join over home Wi-Fi.", esD: "Abren la app y pulsan 1 botón para entrar por el Wi-Fi de casa." },
        { e: "📡", enT: "Zero-Config Discovery", esT: "Detección Automática", enD: "UDP Beacon (:47850) + WebSocket (:47851) connects 2–10 kids.", esD: "UDP + WebSocket conecta de 2 a 10 niños al instante." },
        { e: "🖥️", enT: "Living Room PC Overlay", esT: "Overlay en tu Ordenador", enD: "60 FPS transparent arena floating freely over your desktop.", esD: "Arena transparente 60 FPS libre sobre toda tu pantalla." }
      ]
    : [
        { e: "📶", enT: "Parent Phone Hotspot", esT: "Móvil del Padre (Hotspot)", enD: "Turn on Wi-Fi Hotspot anywhere—no internet needed.", esD: "Activa Compartir Wi-Fi en la calle o coche, sin internet." },
        { e: "📱", enT: "Tap 'Use as Arena'", esT: "Pulsa 'Usar como Arena'", enD: "Phone #3 becomes the portable Arena (PvP/Boss toggle).", esD: "El 3.er móvil se vuelve la Arena portátil (toggle PvP/Boss)." },
        { e: "🎮", enT: "Kids Play Instantly", esT: "Los Niños Juegan Ya", enD: "Kids' phones auto-probe the hotspot gateway & fight!", esD: "Sus móviles detectan el hotspot automáticamente y pelean." }
      ];
  el.innerHTML = data
    .map(
      (n) =>
        `<div class="setup-node spotlight"><div class="node-emoji">${n.e}</div><h4>${currentLang === "en" ? n.enT : n.esT}</h4><p>${currentLang === "en" ? n.enD : n.esD}</p></div>`
    )
    .join("");
}

document.querySelectorAll("#setupModeTabs .tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#setupModeTabs .tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentSetupMode = btn.getAttribute("data-setup") || "home";
    renderSetupDiagram();
  });
});

// 3. Bilingual Video Player
function updateVideoPlayer() {
  const vid = document.getElementById("promoVideoPlayer");
  if (!vid) return;
  const nextSrc = `${CDN_BASE}/download/promo_${currentVideo}_${currentLang}.mp4`;
  if (vid.src !== nextSrc) vid.src = nextSrc;
}

document.querySelectorAll("#videoTabs .tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#videoTabs .tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentVideo = btn.getAttribute("data-video") || "01_controller";
    updateVideoPlayer();
  });
});

// 4. Playable HTML5 Mini-Arena v3 (Modern 2D Engine: Lighting, Particles, Shockwaves, Living Minicasa, Touch & HUD)
(function initMiniArena() {
  const canvas = document.getElementById("miniArenaCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("miniStatus");
  const attackBtn = document.getElementById("miniAttackBtn");
  const superBtn = document.getElementById("miniSuperBtn");
  const soundBtn = document.getElementById("miniSoundBtn");
  const modeBtn = document.getElementById("miniModeBtn");
  const wallpaperBtn = document.getElementById("miniWallpaperBtn");
  const p2Btn = document.getElementById("mini2PBtn");
  const addAllyBtn = document.getElementById("miniAddAllyBtn");
  const wakeBossBtn = document.getElementById("miniBossBtn");
  const trainerInput = document.getElementById("miniTrainerName");
  const shareBtn = document.getElementById("miniShareBtn");

  if (trainerInput) {
    const savedName = localStorage.getItem("wpk_trainer_name");
    if (savedName) trainerInput.value = savedName;
    trainerInput.addEventListener("input", () => {
      localStorage.setItem("wpk_trainer_name", trainerInput.value.trim().slice(0, 16));
    });
  }

  const spriteImgs = {};
  ["pikachu", "raichu", "charmander", "charmeleon", "charizard", "squirtle", "blastoise", "bulbasaur", "venusaur", "eevee", "sylveon", "riolu", "lucario", "gastly", "gengar"].forEach((n) => {
    const im = new Image();
    im.src = `assets/sprites/${n}.png`;
    spriteImgs[n] = im;
  });

  const HERO_COLORS = {
    pikachu: "#facc15", raichu: "#f59e0b",
    charmander: "#fb923c", charmeleon: "#f97316", charizard: "#ef4444",
    squirtle: "#38bdf8", blastoise: "#0ea5e9",
    bulbasaur: "#4ade80", venusaur: "#22c55e",
    eevee: "#f472b6", sylveon: "#ec4899",
    riolu: "#60a5fa", lucario: "#818cf8",
    gastly: "#c084fc", gengar: "#a855f7"
  };

  // Deterministic meadow details (pebbles & grass tufts)
  const groundDetails = Array.from({ length: 48 }, (_, i) => ({
    x: ((i * 197 + 43) % (canvas.width - 60)) + 30,
    y: ((i * 131 + 59) % (canvas.height - 60)) + 30,
    r: 1.5 + (i % 3),
    type: i % 3 === 0 ? "tuft" : "pebble"
  }));

  const house = { x: 750, y: 325, sleeping: true };
  const moundOffsets = [
    { ox: -120, oy: -18, col: "#d97706", glow: "rgba(217,119,6,0.45)", kind: "brown", cd: 0 },
    { ox: -72, oy: -82, col: "#22c55e", glow: "rgba(34,197,94,0.45)", kind: "green", cd: 0 },
    { ox: -158, oy: 42, col: "#ef4444", glow: "rgba(239,68,68,0.5)", kind: "red", cd: 0 },
    { ox: -52, oy: 60, col: "#a855f7", glow: "rgba(168,85,247,0.45)", kind: "boss_evo", cd: 0 }
  ];
  function getMounds() {
    return moundOffsets.map((m) => ({ ...m, x: house.x + m.ox, y: house.y + m.oy }));
  }

  let selectedStarterHero = "pikachu";
  let twoPlayer = false;
  let player = { x: 180, y: 220, fx: 1, fy: 0, hp: 100, rage: 20, specie: "pikachu", moving: false, walkPhase: 0, digTimer: 0, digCharge: 0 };
  let player2 = { x: 180, y: 320, fx: 1, fy: 0, hp: 100, rage: 20, specie: "charmander", moving: false, walkPhase: 0, digTimer: 0, digCharge: 0 };
  let allies = [];
  let bot = { x: 340, y: 120, fx: -1, hp: 100, specie: "squirtle", cd: 0, t: 0, walkPhase: 0 };
  let boss = { active: false, x: 710, y: 300, fx: -1, hp: 600, maxHp: 600, scale: 1, specie: "charmeleon", evo: "charizard", jumpY: 0, moving: false, walkPhase: 0, digTimer: 0, seekingMushroom: false };
  let projs = [];
  let particles = [];
  let shockwaves = [];
  let floatingTexts = [];
  let smokePuffs = [];
  const keys = {};
  let arenaActive = false;
  let draggingHouse = false;
  let dragMoved = false;
  let bossStartMs = 0;
  let lastWinText = "";
  let tourStep = 1; // 1: Dig Red Mound, 2: Wake Minicasa, 3: Defeat Boss, 0: Done
  let frame = 0;
  let shake = 0;
  let desktopOS = "ubuntu";
  let autoSwapOS = true;

  wallpaperBtn?.addEventListener("click", () => {
    autoSwapOS = false;
    desktopOS = desktopOS === "ubuntu" ? "windows" : "ubuntu";
    wallpaperBtn.textContent = desktopOS === "ubuntu" ? "🐧 Ubuntu" : "🪟 Windows";
  });

  function drawDesktopWallpaper() {
    const w = canvas.width, h = canvas.height;
    if (desktopOS === "ubuntu") {
      // Ubuntu 24.04 Noble / Jammy purple-orange wallpaper
      const ug = ctx.createLinearGradient(0, 0, w, h);
      ug.addColorStop(0, "#2c001e");
      ug.addColorStop(0.48, "#5e2750");
      ug.addColorStop(0.85, "#b83b24");
      ug.addColorStop(1, "#e95420");
      ctx.fillStyle = ug;
      ctx.fillRect(0, 0, w, h);

      // Subtle Ubuntu geometric waves
      ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
      ctx.beginPath();
      ctx.moveTo(w * 0.25, h);
      ctx.bezierCurveTo(w * 0.45, h * 0.55, w * 0.72, h * 0.45, w, h * 0.18);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(233, 84, 32, 0.16)";
      ctx.beginPath();
      ctx.arc(w * 0.68, h * 0.48, 175, 0, Math.PI * 2);
      ctx.fill();

      // Top GNOME bar
      ctx.fillStyle = "rgba(15, 10, 18, 0.78)";
      ctx.fillRect(0, 0, w, 22);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Ubuntu Desktop • wPokemon Kids Overlay", w / 2, 14);
      ctx.textAlign = "left";

      // Left Ubuntu Dock
      ctx.fillStyle = "rgba(18, 10, 22, 0.72)";
      drawRoundRect(6, 30, 38, h - 42, 12);
      ctx.fill();
      const dockCols = ["#e95420", "#38bdf8", "#22c55e", "#facc15", "#a855f7"];
      dockCols.forEach((c, idx) => {
        ctx.fillStyle = c;
        drawRoundRect(13, 44 + idx * 42, 24, 24, 6);
        ctx.fill();
      });
    } else {
      // Windows 11 Bloom wallpaper
      const wg = ctx.createRadialGradient(w * 0.5, h * 0.46, 30, w * 0.5, h * 0.5, 560);
      wg.addColorStop(0, "#1d6fd8");
      wg.addColorStop(0.55, "#0b3570");
      wg.addColorStop(1, "#031126");
      ctx.fillStyle = wg;
      ctx.fillRect(0, 0, w, h);

      // Bloom translucent silk petals
      const petals = [
        { rx: w * 0.48, ry: h * 0.48, radX: 170, radY: 95, rot: -0.35, col: "rgba(56, 189, 248, 0.24)" },
        { rx: w * 0.54, ry: h * 0.44, radX: 155, radY: 85, rot: 0.45, col: "rgba(96, 165, 250, 0.26)" },
        { rx: w * 0.49, ry: h * 0.52, radX: 130, radY: 75, rot: 0.1, col: "rgba(147, 197, 253, 0.2)" }
      ];
      for (const pt of petals) {
        ctx.save();
        ctx.translate(pt.rx, pt.ry);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.col;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.radX, pt.radY, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Desktop shortcut icons on top-left
      const shortcuts = ["This PC", "wPokemon", "Games"];
      shortcuts.forEach((lbl, idx) => {
        ctx.fillStyle = idx === 1 ? "#facc15" : "#60a5fa";
        drawRoundRect(18, 42 + idx * 54, 24, 22, 5);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.font = "9px sans-serif";
        ctx.fillText(lbl, 14, 74 + idx * 54);
      });

      // Bottom Windows 11 centered Taskbar
      ctx.fillStyle = "rgba(10, 18, 34, 0.78)";
      ctx.fillRect(0, h - 30, w, 30);
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      ctx.moveTo(0, h - 30);
      ctx.lineTo(w, h - 30);
      ctx.stroke();
      const winIcons = ["#38bdf8", "#94a3b8", "#facc15", "#22c55e", "#a855f7"];
      winIcons.forEach((c, idx) => {
        ctx.fillStyle = c;
        drawRoundRect(w / 2 - 66 + idx * 28, h - 23, 16, 16, 4);
        ctx.fill();
      });
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("Windows 11 • wPokemon Overlay", w - 14, h - 11);
      ctx.textAlign = "left";
    }
  }

  function drawRoundRect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.rect(x, y, w, h);
    }
  }

  function spawnParticles(x, y, col, count = 12, speed = 3.2) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      particles.push({
        x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        r: 2 + Math.random() * 3, col, life: 22 + Math.random() * 14, maxLife: 36
      });
    }
  }

  function spawnShockwave(x, y, col, maxR = 64) {
    shockwaves.push({ x, y, r: 8, maxR, col, alpha: 0.9 });
  }

  function spawnText(x, y, text, col = "#facc15") {
    floatingTexts.push({ x, y, text, col, life: 42, maxLife: 42 });
  }

  function setStatus(en, es) {
    if (statusEl) statusEl.textContent = currentLang === "en" ? en : es;
  }

  function wakeBossNow() {
    if (boss.active) return;
    house.sleeping = false;
    bossStartMs = Date.now();
    if (tourStep < 3 && tourStep !== 0) tourStep = 3;
    const used = new Set([player.specie, ...(twoPlayer ? [player2.specie] : []), ...allies.map((a) => a.specie)]);
    const pool = [
      { base: "charmander", mid: "charmeleon", evo: "charizard" },
      { base: "gastly", mid: "gastly", evo: "gengar" },
      { base: "riolu", mid: "riolu", evo: "lucario" },
      { base: "squirtle", mid: "squirtle", evo: "blastoise" }
    ].filter((c) => !used.has(c.base) && !used.has(c.evo));
    const pick = pool[Math.floor(Math.random() * Math.max(1, pool.length))] || { base: "gastly", mid: "gastly", evo: "gengar" };
    const hp = 450 + allies.length * 180 + (twoPlayer ? 180 : 0);
    boss = { active: true, x: house.x - 75, y: house.y - 30, fx: -1, hp, maxHp: hp, scale: 1, specie: pick.mid, evo: pick.evo, jumpY: 26, moving: false, walkPhase: 0, digTimer: 0, seekingMushroom: false };
    shake = 8;
    spawnShockwave(house.x, house.y, "#ef4444", 88);
    spawnParticles(house.x, house.y, "#facc15", 20, 4);
    spawnText(house.x, house.y - 55, `👹 ${pick.mid.toUpperCase()}!`, "#f87171");
    playSfx("evolve");
    setStatus(`👹 ${pick.mid.toUpperCase()} Boss woke up!`, `👹 ¡Despertó el Boss ${pick.mid.toUpperCase()}!`);
  }

  function resetArena() {
    house.x = 750;
    house.y = 325;
    house.sleeping = true;
    moundOffsets.forEach((m) => { m.cd = 0; });
    player = { x: 180, y: 220, fx: 1, fy: 0, hp: 100, rage: 20, specie: selectedStarterHero, moving: false, walkPhase: 0, digTimer: 0, digCharge: 0 };
    player2 = { x: 180, y: 320, fx: 1, fy: 0, hp: 100, rage: 20, specie: selectedStarterHero === "charmander" ? "squirtle" : "charmander", moving: false, walkPhase: 0, digTimer: 0, digCharge: 0 };
    allies = [];
    bot = { x: 340, y: 120, fx: -1, hp: 100, specie: selectedStarterHero === "squirtle" ? "charmander" : "squirtle", cd: 0, t: 0, walkPhase: 0 };
    boss = { active: false, x: 710, y: 300, fx: -1, hp: 600, maxHp: 600, scale: 1, specie: "charmeleon", evo: "charizard", jumpY: 0, moving: false, walkPhase: 0, digTimer: 0, seekingMushroom: false };
    projs = [];
    particles = [];
    shockwaves = [];
    floatingTexts = [];
    if (superBtn) superBtn.disabled = true;
    if (shareBtn) shareBtn.hidden = true;
    setStatus("Tip: Walk to the Red Mound & Dig, or shoot the Minicasa!", "Tip: ¡Ve al Montículo Rojo y Excava, o dispara a la Minicasa!");
  }

  document.querySelectorAll("#miniHeroPicker .tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#miniHeroPicker .tab-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      selectedStarterHero = b.getAttribute("data-hero") || "pikachu";
      player.specie = selectedStarterHero;
      spawnParticles(player.x, player.y, HERO_COLORS[selectedStarterHero] || "#facc15", 10, 2.5);
    });
  });

  addAllyBtn?.addEventListener("click", () => {
    if (allies.length >= 5) {
      setStatus("Max 5 allies active!", "¡Máximo 5 aliados activos!");
      return;
    }
    const ax = 130 + Math.random() * 140;
    const ay = 95 + Math.random() * 240;
    allies.push({ x: ax, y: ay, fx: 1, specie: selectedStarterHero, t: Math.random() * 6, cd: 20 });
    spawnShockwave(ax, ay, "#22c55e", 42);
    spawnParticles(ax, ay, "#4ade80", 12, 2.6);
    playSfx("dig");
    setStatus(`➕ Added ${selectedStarterHero.toUpperCase()} ally (${allies.length}/5)!`, `➕ ¡Aliado ${selectedStarterHero.toUpperCase()} añadido (${allies.length}/5)!`);
  });

  wakeBossBtn?.addEventListener("click", () => {
    arenaActive = true;
    wakeBossNow();
  });

  p2Btn?.addEventListener("click", () => {
    twoPlayer = !twoPlayer;
    p2Btn.textContent = twoPlayer ? "👥 2P: ON (Arrows)" : "👥 2P: OFF";
    setStatus(twoPlayer ? "P1: WASD+Space | P2: Arrows+Enter" : "P1: WASD or Arrows + Space", twoPlayer ? "J1: WASD+Espacio | J2: Flechas+Enter" : "J1: WASD o Flechas + Espacio");
  });

  soundBtn?.addEventListener("click", () => {
    sfxEnabled = !sfxEnabled;
    soundBtn.textContent = sfxEnabled ? "🔊 SFX: ON" : "🔇 SFX: OFF";
    if (sfxEnabled) playSfx("dig");
  });

  modeBtn?.addEventListener("click", () => {
    botEnabled = !botEnabled;
    modeBtn.textContent = botEnabled ? "🤖 Bot: ON" : "🤖 Bot: OFF";
  });

  shareBtn?.addEventListener("click", async () => {
    const shareMsg = lastWinText || (currentLang === "en"
      ? "🏆 Try beating the Boss in wPokemon Kids Arena! https://wpokemon-kids.wisrovi.dev/#playable-arena"
      : "🏆 ¡Intenta vencer al Boss en wPokemon Kids Arena! https://wpokemon-kids.wisrovi.dev/#playable-arena");
    if (navigator.share) {
      try {
        await navigator.share({ title: "wPokemon Kids Arena", text: shareMsg, url: "https://wpokemon-kids.wisrovi.dev/#playable-arena" });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(shareMsg);
      setStatus("📋 Challenge copied! Send it to your friends!", "📋 ¡Reto copiado! ¡Envíaselo a tus amigos!");
    } catch {}
  });

  function nearestMound(actor) {
    for (const m of getMounds()) {
      if (m.kind !== "boss_evo" && Math.hypot(actor.x - m.x, actor.y - m.y) < 42) return m;
    }
    return null;
  }

  function nearestMound(actor) {
    for (const m of getMounds()) {
      if (m.kind !== "boss_evo" && m.cd <= 0 && Math.hypot(actor.x - m.x, actor.y - m.y) < 42) return m;
    }
    return null;
  }

  function digMound(actor, m, isMainP1 = true) {
    const rawM = moundOffsets.find((o) => o.kind === m.kind);
    if (rawM) rawM.cd = 160;
    actor.digTimer = 22;
    actor.digCharge = 0;
    // Dirt clods flying up from digging
    spawnParticles(m.x, m.y, "#92400e", 10, 3.6);
    spawnParticles(m.x, m.y, "#b45309", 8, 2.8);
    if (m.kind === "red") {
      const chain = STARTER_CHAINS[actor.specie] || STARTER_CHAINS[selectedStarterHero] || ["pikachu", "raichu"];
      actor.specie = chain[chain.length - 1];
      if (tourStep === 1) tourStep = 2;
      shake = 6;
      spawnShockwave(actor.x, actor.y, "#ef4444", 72);
      spawnParticles(actor.x, actor.y, "#facc15", 20, 4);
      spawnText(actor.x, actor.y - 44, `💎 ${actor.specie.toUpperCase()}!`, "#f87171");
      playSfx("evolve");
      setStatus(`💎 Dug & EVOLVED into ${actor.specie.toUpperCase()}!`, `💎 ¡Excavó y EVOLUCIONÓ a ${actor.specie.toUpperCase()}!`);
    } else if (m.kind === "green") {
      actor.hp = Math.min(100, actor.hp + 40);
      spawnParticles(actor.x, actor.y, "#22c55e", 14, 3);
      spawnText(actor.x, actor.y - 42, "⛏ +40 HP", "#4ade80");
      playSfx("dig");
      setStatus("⛏ Dug Heal Herb: +40 HP!", "⛏ ¡Hierba Curativa: +40 HP!");
    } else {
      actor.rage = Math.min(100, actor.rage + 55);
      spawnParticles(actor.x, actor.y, "#f59e0b", 14, 3);
      spawnText(actor.x, actor.y - 42, "⛏ +55% FURY", "#fbbf24");
      playSfx("dig");
      setStatus("⛏ Dug Fury Shard: +55% Fury!", "⛏ ¡Cristal de Furia: +55%!");
    }
    if (isMainP1 && superBtn) superBtn.disabled = actor.rage < 100;
  }

  function doActionFor(actor, isSuper = false, isMainP1 = true) {
    if (isSuper && actor.rage < 100) return;
    if (!isSuper) {
      const m = nearestMound(actor);
      if (m) {
        digMound(actor, m, isMainP1);
        return;
      }
    } else {
      actor.rage = 0;
      if (isMainP1 && superBtn) superBtn.disabled = true;
      shake = 7;
      spawnShockwave(actor.x, actor.y, "#facc15", 78);
    }
    playSfx(isSuper ? "super" : "shoot");
    const col = isSuper ? "#facc15" : (HERO_COLORS[actor.specie] || (isMainP1 ? "#38bdf8" : "#22c55e"));
    projs.push({
      owner: isMainP1 ? "p" : "p2",
      x: actor.x + actor.fx * 24,
      y: actor.y + actor.fy * 24,
      vx: actor.fx * (isSuper ? 9.5 : 7.5),
      vy: actor.fy * (isSuper ? 9.5 : 7.5),
      r: isSuper ? 14 : 7,
      dmg: isSuper ? 85 : 30,
      col,
      isSuper
    });
  }

  function canvasCoords(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * canvas.width,
      y: ((clientY - r.top) / r.height) * canvas.height
    };
  }
  function onPointerDown(clientX, clientY) {
    arenaActive = true;
    canvas.focus();
    const pos = canvasCoords(clientX, clientY);
    if (Math.hypot(pos.x - house.x, pos.y - house.y) < 52) {
      draggingHouse = true;
      dragMoved = false;
    } else if (boss.active && Math.hypot(pos.x - boss.x, pos.y - boss.y) < 52 * boss.scale) {
      boss.jumpY = 44;
      shake = 5;
      spawnShockwave(boss.x, boss.y, "#a855f7", 68);
      playSfx("super");
    }
  }
  function onPointerMove(clientX, clientY) {
    if (!draggingHouse) return;
    const pos = canvasCoords(clientX, clientY);
    house.x = Math.max(195, Math.min(815, pos.x));
    house.y = Math.max(105, Math.min(355, pos.y));
    dragMoved = true;
  }
  function onPointerUp() {
    if (draggingHouse && !dragMoved && house.sleeping) {
      wakeBossNow();
    }
    draggingHouse = false;
  }

  canvas.addEventListener("mousedown", (e) => onPointerDown(e.clientX, e.clientY));
  window.addEventListener("mousemove", (e) => onPointerMove(e.clientX, e.clientY));
  window.addEventListener("mouseup", onPointerUp);
  canvas.addEventListener("touchstart", (e) => {
    if (e.touches[0]) { e.preventDefault(); onPointerDown(e.touches[0].clientX, e.touches[0].clientY); }
  }, { passive: false });
  canvas.addEventListener("touchmove", (e) => {
    if (draggingHouse && e.touches[0]) { e.preventDefault(); onPointerMove(e.touches[0].clientX, e.touches[0].clientY); }
  }, { passive: false });
  window.addEventListener("touchend", onPointerUp);

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    const isArrow = ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k);
    if ((arenaActive || document.activeElement === canvas) && (isArrow || e.code === "Space")) {
      e.preventDefault();
    }
    if (e.code === "Space" && (arenaActive || document.activeElement === canvas)) {
      doActionFor(player, false, true);
    }
    if (k === "q" && (arenaActive || document.activeElement === canvas)) {
      doActionFor(player, true, true);
    }
    if (twoPlayer && e.code === "Enter") {
      e.preventDefault();
      doActionFor(player2, false, false);
    }
    if (twoPlayer && e.key === "Shift") {
      doActionFor(player2, true, false);
    }
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });

  document.querySelectorAll(".pad-btn[data-dir]").forEach((b) => {
    const dir = b.getAttribute("data-dir");
    const on = () => { arenaActive = true; keys["pad_" + dir] = true; };
    const off = () => { keys["pad_" + dir] = false; };
    b.addEventListener("mousedown", on);
    b.addEventListener("mouseup", off);
    b.addEventListener("mouseleave", off);
    b.addEventListener("touchstart", (e) => { e.preventDefault(); on(); });
    b.addEventListener("touchend", off);
  });

  attackBtn?.addEventListener("click", () => { arenaActive = true; doActionFor(player, false, true); });
  superBtn?.addEventListener("click", () => doActionFor(player, true, true));
  document.getElementById("miniResetBtn")?.addEventListener("click", resetArena);

  function drawMinicasa() {
    const hx = house.x, hy = house.y;
    // Soft ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(hx, hy + 26, 48, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chimney + smoke when sleeping
    ctx.fillStyle = "#991b1b";
    drawRoundRect(hx + 16, hy - 54, 12, 24, 3);
    ctx.fill();
    if (house.sleeping && frame % 16 === 0) {
      smokePuffs.push({ x: hx + 22, y: hy - 58, r: 4, alpha: 0.75 });
    }
    smokePuffs = smokePuffs.filter((s) => {
      s.y -= 0.7;
      s.x += Math.sin(frame * 0.05 + s.y * 0.1) * 0.25;
      s.r += 0.12;
      s.alpha -= 0.012;
      if (s.alpha <= 0) return false;
      ctx.fillStyle = `rgba(203, 213, 225, ${s.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      return true;
    });

    // House body
    const wallGrad = ctx.createLinearGradient(hx - 38, hy - 20, hx + 38, hy + 24);
    wallGrad.addColorStop(0, "#fef3c7");
    wallGrad.addColorStop(1, "#fde68a");
    ctx.fillStyle = wallGrad;
    drawRoundRect(hx - 38, hy - 20, 76, 44, 6);
    ctx.fill();
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Door
    ctx.fillStyle = "#78350f";
    drawRoundRect(hx - 9, hy - 1, 18, 25, 4);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(hx + 4, hy + 12, 2, 0, Math.PI * 2);
    ctx.fill();

    // Windows (warm glow when awake, cool night blue when sleeping)
    ctx.fillStyle = house.sleeping ? "#1e3a8a" : "#fde047";
    drawRoundRect(hx - 30, hy - 6, 14, 14, 3);
    ctx.fill();
    drawRoundRect(hx + 16, hy - 6, 14, 14, 3);
    ctx.fill();

    // Roof with eaves
    ctx.beginPath();
    ctx.moveTo(hx - 48, hy - 18);
    ctx.lineTo(hx, hy - 56);
    ctx.lineTo(hx + 48, hy - 18);
    ctx.closePath();
    const roofGrad = ctx.createLinearGradient(hx, hy - 56, hx, hy - 18);
    roofGrad.addColorStop(0, "#ef4444");
    roofGrad.addColorStop(1, "#991b1b");
    ctx.fillStyle = roofGrad;
    ctx.fill();
    ctx.strokeStyle = "#fca5a5";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Golden W emblem
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(hx, hy - 31, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#facc15";
    ctx.font = "900 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("W", hx, hy - 27);

    // Mailbox plaque
    ctx.fillStyle = "#475569";
    ctx.fillRect(hx + 46, hy + 10, 3, 15);
    ctx.fillStyle = "#0f172a";
    drawRoundRect(hx + 34, hy + 1, 28, 12, 3);
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 7px sans-serif";
    ctx.fillText("wKids", hx + 48, hy + 9.5);
    ctx.textAlign = "left";

    if (house.sleeping) {
      const floatZ = Math.sin(frame * 0.08) * 4;
      ctx.fillStyle = "#93c5fd";
      ctx.font = "bold 12px sans-serif";
      ctx.fillText("Zzz", hx + 28, hy - 58 + floatZ);
    }
  }

  function drawMound(m, isNear, digPct = 0) {
    // Elemental glow aura (dimmed while on cooldown)
    const ready = m.cd <= 0;
    const aura = ctx.createRadialGradient(m.x, m.y, 2, m.x, m.y, 24);
    aura.addColorStop(0, ready ? m.glow : "rgba(100,116,139,0.2)");
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 24, 0, Math.PI * 2);
    ctx.fill();

    // Dirt mound 3D base
    ctx.fillStyle = "#3f2212";
    ctx.beginPath();
    ctx.ellipse(m.x, m.y + 4, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6b3e26";
    ctx.beginPath();
    ctx.ellipse(m.x, m.y + 1, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (ready) {
      // Elemental gem crystal in center
      ctx.fillStyle = m.col;
      ctx.beginPath();
      ctx.arc(m.x, m.y - 2 + Math.sin(frame * 0.1 + m.x) * 1.5, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = isNear ? 2 : 1;
      ctx.stroke();
    } else {
      // Cooldown recharge arc
      ctx.strokeStyle = "rgba(148, 163, 184, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(m.x, m.y + 1, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - m.cd / 160));
      ctx.stroke();
    }

    if (isNear && ready) {
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y + 2, 22, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (digPct > 0) {
        ctx.strokeStyle = "#4ade80";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(m.x, m.y - 16, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * digPct);
        ctx.stroke();
      }
    }
  }

  function drawSpriteEntity(img, x, y, size, fx, walkPhase = 0, isMoving = false, digTimer = 0) {
    let lift = 0;
    let rot = 0;
    let sx = 1;
    let sy = 1;
    if (digTimer > 0) {
      lift = Math.abs(Math.sin(digTimer * 0.75)) * 6;
      rot = Math.sin(digTimer * 1.1) * 0.28;
      sx = 1.07;
      sy = 0.93;
    } else if (isMoving) {
      lift = Math.abs(Math.sin(walkPhase)) * 7.5;
      rot = Math.sin(walkPhase) * 0.13;
      const stride = Math.cos(walkPhase * 2) * 0.06;
      sx = 1 + stride;
      sy = 1 - stride;
    } else {
      const breathe = Math.sin(walkPhase) * 0.03;
      sy = 1 + breathe;
      sx = 1 - breathe * 0.6;
    }

    const shadowScale = Math.max(0.7, 1 - lift * 0.03);
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.42, size * 0.36 * shadowScale, size * 0.13 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!img?.complete) return;
    ctx.save();
    ctx.translate(x, y - lift);
    if (fx < 0) ctx.scale(-1, 1);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  function drawBar(x, y, w, h, pct, col) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    drawRoundRect(x, y, w, h, h / 2);
    ctx.fill();
    if (pct > 0) {
      ctx.fillStyle = col;
      drawRoundRect(x, y, Math.max(h, w * pct), h, h / 2);
      ctx.fill();
    }
  }

  function loop() {
    frame++;
    for (const o of moundOffsets) {
      if (o.cd > 0) o.cd--;
    }

    let dx = 0, dy = 0;
    if (keys["a"] || keys["pad_left"] || (!twoPlayer && keys["arrowleft"])) dx -= 1;
    if (keys["d"] || keys["pad_right"] || (!twoPlayer && keys["arrowright"])) dx += 1;
    if (keys["w"] || keys["pad_up"] || (!twoPlayer && keys["arrowup"])) dy -= 1;
    if (keys["s"] || keys["pad_down"] || (!twoPlayer && keys["arrowdown"])) dy += 1;
    player.moving = dx !== 0 || dy !== 0;
    if (player.digTimer > 0) player.digTimer--;
    if (player.moving) {
      const m = Math.hypot(dx, dy);
      player.fx = dx / m;
      player.fy = dy / m;
      player.x = Math.max(32, Math.min(848, player.x + player.fx * 4.2));
      player.y = Math.max(46, Math.min(398, player.y + player.fy * 4.2));
      player.walkPhase += 0.34;
      player.digCharge = 0;
      if (frame % 7 === 0) {
        particles.push({ x: player.x - player.fx * 10, y: player.y + 20, vx: -player.fx * 0.6, vy: -0.4, r: 2.6, col: "rgba(203,213,225,0.45)", life: 14, maxLife: 14 });
      }
    } else {
      player.walkPhase += 0.08;
      const nmAuto = nearestMound(player);
      if (nmAuto) {
        player.digCharge++;
        if (player.digCharge % 6 === 0) {
          particles.push({ x: nmAuto.x + (Math.random() - 0.5) * 14, y: nmAuto.y, vx: (Math.random() - 0.5) * 1.4, vy: -1.6, r: 2.2, col: "#92400e", life: 14, maxLife: 14 });
        }
        if (player.digCharge >= 22) {
          digMound(player, nmAuto, true);
        }
      } else {
        player.digCharge = 0;
      }
    }

    if (attackBtn) {
      const nm = nearestMound(player);
      if (nm) {
        attackBtn.textContent = nm.kind === "red"
          ? (currentLang === "en" ? "⛏ Evolve!" : "⛏ ¡Evolucionar!")
          : nm.kind === "green"
            ? (currentLang === "en" ? "⛏ Heal!" : "⛏ ¡Curar!")
            : (currentLang === "en" ? "⛏ Fury!" : "⛏ ¡Furia!");
      } else {
        attackBtn.textContent = currentLang === "en" ? "⚔️ Attack" : "⚔️ Atacar";
      }
    }

    if (twoPlayer) {
      let dx2 = 0, dy2 = 0;
      if (keys["arrowleft"]) dx2 -= 1;
      if (keys["arrowright"]) dx2 += 1;
      if (keys["arrowup"]) dy2 -= 1;
      if (keys["arrowdown"]) dy2 += 1;
      player2.moving = dx2 !== 0 || dy2 !== 0;
      if (player2.digTimer > 0) player2.digTimer--;
      if (player2.moving) {
        const m2 = Math.hypot(dx2, dy2);
        player2.fx = dx2 / m2;
        player2.fy = dy2 / m2;
        player2.x = Math.max(32, Math.min(848, player2.x + player2.fx * 4.2));
        player2.y = Math.max(46, Math.min(398, player2.y + player2.fy * 4.2));
        player2.walkPhase += 0.34;
        player2.digCharge = 0;
        if (frame % 7 === 0) {
          particles.push({ x: player2.x - player2.fx * 10, y: player2.y + 20, vx: -player2.fx * 0.6, vy: -0.4, r: 2.6, col: "rgba(203,213,225,0.45)", life: 14, maxLife: 14 });
        }
      } else {
        player2.walkPhase += 0.08;
        const nm2 = nearestMound(player2);
        if (nm2) {
          player2.digCharge++;
          if (player2.digCharge >= 22) digMound(player2, nm2, false);
        } else {
          player2.digCharge = 0;
        }
      }
    }

    for (const al of allies) {
      al.t += 0.04;
      al.walkPhase = (al.walkPhase || 0) + 0.28;
      const tx = boss.active ? boss.x : bot.x;
      const ty = boss.active ? boss.y : bot.y;
      const vx = Math.cos(al.t) * 1.8;
      al.fx = vx >= 0 ? 1 : -1;
      al.x = Math.max(36, Math.min(840, al.x + vx));
      al.y = Math.max(48, Math.min(395, al.y + Math.sin(al.t * 1.2) * 1.5));
      if (frame % 11 === 0) {
        particles.push({ x: al.x, y: al.y + 16, vx: -vx * 0.3, vy: -0.3, r: 2, col: "rgba(203,213,225,0.35)", life: 12, maxLife: 12 });
      }
      al.cd--;
      if (al.cd <= 0 && (boss.active || botEnabled)) {
        al.cd = 45;
        const ax = tx - al.x, ay = ty - al.y, ad = Math.hypot(ax, ay) || 1;
        projs.push({ owner: "p", x: al.x, y: al.y, vx: (ax / ad) * 6.8, vy: (ay / ad) * 6.8, r: 6.5, dmg: 18, col: "#22c55e" });
      }
    }

    if (botEnabled && bot.hp > 0) {
      bot.t += 0.03;
      bot.walkPhase += 0.26;
      const targetX = boss.active ? boss.x : player.x;
      const targetY = boss.active ? boss.y : player.y;
      const bvx = Math.cos(bot.t) * 1.4;
      bot.fx = bvx >= 0 ? 1 : -1;
      bot.x = Math.max(40, Math.min(820, bot.x + bvx));
      bot.y = Math.max(52, Math.min(390, bot.y + Math.sin(bot.t * 1.3) * 1.2));
      if (frame % 12 === 0) {
        particles.push({ x: bot.x, y: bot.y + 16, vx: -bvx * 0.3, vy: -0.3, r: 2, col: "rgba(203,213,225,0.35)", life: 12, maxLife: 12 });
      }
      bot.cd--;
      if (bot.cd <= 0) {
        bot.cd = 65;
        const bx = targetX - bot.x, by = targetY - bot.y, bd = Math.hypot(bx, by) || 1;
        projs.push({ owner: "bot", x: bot.x, y: bot.y, vx: (bx / bd) * 5.6, vy: (by / bd) * 5.6, r: 6.5, dmg: 12, col: "#f97316" });
      }
    }

    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      shake *= 0.85;
    } else {
      shake = 0;
    }

    if (autoSwapOS && frame % 900 === 0 && frame > 0) {
      desktopOS = desktopOS === "ubuntu" ? "windows" : "ubuntu";
      if (wallpaperBtn) wallpaperBtn.textContent = desktopOS === "ubuntu" ? "🐧 Ubuntu" : "🪟 Windows";
    }

    // Desktop wallpaper background (Ubuntu / Windows 11)
    drawDesktopWallpaper();

    // Draw 4 textured mounds
    const nearM = nearestMound(player);
    for (const m of getMounds()) {
      const pct = nearM?.kind === m.kind ? Math.min(1, player.digCharge / 22) : 0;
      drawMound(m, nearM?.kind === m.kind, pct);
    }

    // Draw living Minicasa
    drawMinicasa();

    // Projectiles with glow & particle trail
    projs = projs.filter((p) => {
      p.x += p.vx;
      p.y += p.vy;
      if (frame % 2 === 0) {
        particles.push({ x: p.x, y: p.y, vx: -p.vx * 0.12, vy: -p.vy * 0.12, r: p.r * 0.55, col: p.col, life: 11, maxLife: 11 });
      }
      ctx.save();
      ctx.shadowColor = p.col;
      ctx.shadowBlur = p.isSuper ? 18 : 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.col;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if ((p.owner === "p" || p.owner === "p2") && house.sleeping && Math.hypot(p.x - house.x, p.y - house.y) < 46) {
        wakeBossNow();
        return false;
      }
      if ((p.owner === "p" || p.owner === "p2") && botEnabled && !boss.active && bot.hp > 0 && Math.hypot(p.x - bot.x, p.y - bot.y) < 28) {
        bot.hp = Math.max(0, bot.hp - p.dmg);
        player.rage = Math.min(100, player.rage + 25);
        if (superBtn) superBtn.disabled = player.rage < 100;
        spawnParticles(bot.x, bot.y, p.col, 10, 3);
        spawnText(bot.x, bot.y - 32, `-${p.dmg}`, p.col);
        if (bot.hp <= 0) {
          spawnShockwave(bot.x, bot.y, "#f97316", 54);
          setStatus("⭐⭐⭐ Bot KO! Respawning...", "⭐⭐⭐ ¡Bot derrotado! Reapareciendo...");
          setTimeout(() => { bot.hp = 100; }, 1800);
        }
        return false;
      }
      if (boss.active && Math.hypot(p.x - boss.x, p.y - boss.y) < 38 * boss.scale) {
        boss.hp = Math.max(0, boss.hp - p.dmg);
        spawnParticles(p.x, p.y, p.col, p.isSuper ? 18 : 9, p.isSuper ? 4.2 : 2.8);
        spawnText(boss.x + (Math.random() - 0.5) * 26, boss.y - 34 * boss.scale, p.isSuper ? `-${p.dmg} ⚡` : `-${p.dmg}`, p.col);
        if (p.isSuper) shake = 7;
        if (p.owner === "p") {
          player.rage = Math.min(100, player.rage + 28);
          if (superBtn) superBtn.disabled = player.rage < 100;
        }
        if (boss.hp < boss.maxHp * 0.7 && boss.scale === 1 && !boss.seekingMushroom) {
          boss.seekingMushroom = true;
          setStatus("🍄 Boss is running to dig the Giant Mushroom!", "🍄 ¡El Boss corre a excavar el Hongo Gigante!");
        }
        if (boss.hp <= 0) {
          const defeatedSpecie = boss.specie;
          boss.active = false;
          house.sleeping = true;
          tourStep = 0;
          shake = 12;
          spawnShockwave(boss.x, boss.y, "#facc15", 130);
          spawnParticles(boss.x, boss.y, "#facc15", 32, 5);
          playSfx("evolve");
          const elapsedSec = Math.max(1, Math.round((Date.now() - (bossStartMs || Date.now())) / 1000));
          lastWinText = currentLang === "en"
            ? `🏆 I defeated ${defeatedSpecie.toUpperCase()} Boss in ${elapsedSec}s in wPokemon Kids Arena! Beat my time: https://wpokemon-kids.wisrovi.dev/#playable-arena`
            : `🏆 ¡Vencí al Boss ${defeatedSpecie.toUpperCase()} en ${elapsedSec}s en wPokemon Kids Arena! Supera mi récord: https://wpokemon-kids.wisrovi.dev/#playable-arena`;
          if (shareBtn) shareBtn.hidden = false;
          setStatus(`⭐⭐⭐ YOU WIN in ${elapsedSec}s! Boss returned to Minicasa!`, `⭐⭐⭐ ¡GANASTE en ${elapsedSec}s! ¡El Boss volvió a dormir!`);
          const trainerName = (trainerInput?.value || localStorage.getItem("wpk_trainer_name") || "Hero").trim() || "Hero";
          submitBossScore(trainerName, player.specie, defeatedSpecie, elapsedSec);
        }
        return false;
      }
      return p.x > 0 && p.x < canvas.width && p.y > 0 && p.y < canvas.height;
    });

    // Allies
    for (const al of allies) {
      drawSpriteEntity(spriteImgs[al.specie], al.x, al.y, 44, al.fx, al.walkPhase || frame * 0.25, true, 0);
    }

    // Rival Bot
    if (botEnabled && bot.hp > 0) {
      drawSpriteEntity(spriteImgs[bot.specie], bot.x, bot.y, 48, bot.fx, bot.walkPhase, true, 0);
      drawBar(bot.x - 20, bot.y - 34, 40, 5, bot.hp / 100, "#f97316");
    }

    // Boss (walks to purple mound and digs to evolve & grow 4x!)
    if (boss.active) {
      if (boss.jumpY > 0) boss.jumpY = Math.max(0, boss.jumpY - 2.2);
      if (boss.digTimer > 0) {
        boss.digTimer--;
        boss.moving = false;
        if (boss.digTimer % 5 === 0) {
          spawnParticles(boss.x, boss.y + 18, "#92400e", 5, 3);
          spawnParticles(boss.x, boss.y + 16, "#a855f7", 4, 2.5);
        }
        if (boss.digTimer === 0 && boss.seekingMushroom) {
          boss.seekingMushroom = false;
          boss.scale = 2.6;
          boss.specie = boss.evo || "charizard";
          shake = 10;
          spawnShockwave(boss.x, boss.y, "#a855f7", 110);
          spawnParticles(boss.x, boss.y, "#facc15", 24, 4.5);
          spawnText(boss.x, boss.y - 95, "🍄 4X GIANT!", "#c084fc");
          playSfx("evolve");
          setStatus(`🍄 Boss dug Mushroom, evolved into ${boss.specie.toUpperCase()} & grew 4x!`, `🍄 ¡El Boss excavó el Hongo, evolucionó a ${boss.specie.toUpperCase()} y creció 4x!`);
        }
      } else if (boss.seekingMushroom) {
        const bMound = getMounds()[3];
        const dxM = bMound.x - boss.x, dyM = bMound.y - boss.y, dM = Math.hypot(dxM, dyM) || 1;
        boss.fx = dxM >= 0 ? 1 : -1;
        if (dM > 26) {
          boss.moving = true;
          boss.walkPhase += 0.3;
          boss.x += (dxM / dM) * 2.2;
          boss.y += (dyM / dM) * 2.2;
          if (frame % 7 === 0) {
            particles.push({ x: boss.x, y: boss.y + 20, vx: -boss.fx * 0.5, vy: -0.4, r: 3, col: "rgba(203,213,225,0.45)", life: 14, maxLife: 14 });
          }
        } else {
          boss.moving = false;
          boss.digTimer = 30;
        }
      } else {
        const dxB = player.x - boss.x, dyB = player.y - boss.y, dB = Math.hypot(dxB, dyB) || 1;
        boss.fx = dxB >= 0 ? 1 : -1;
        boss.moving = dB > 90;
        if (boss.moving) {
          boss.walkPhase += 0.22;
          boss.x += (dxB / dB) * 1.15;
          boss.y += (dyB / dB) * 1.15;
          if (frame % 10 === 0) {
            particles.push({ x: boss.x, y: boss.y + 22 * boss.scale, vx: -boss.fx * 0.4, vy: -0.3, r: 2.5 * boss.scale, col: "rgba(203,213,225,0.35)", life: 14, maxLife: 14 });
          }
        } else {
          boss.walkPhase += 0.08;
        }
      }
      const bSz = 56 * boss.scale;
      drawSpriteEntity(spriteImgs[boss.specie], boss.x, boss.y - boss.jumpY, bSz, boss.fx, boss.walkPhase, boss.moving, boss.digTimer);
      drawBar(boss.x - 42, boss.y - bSz / 2 - 14 - boss.jumpY, 84, 7, boss.hp / boss.maxHp, "#a855f7");
    }

    // Players
    const drawP = (pl, col) => {
      if (pl.rage >= 100) {
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${(0.5 + Math.sin(frame * 0.2) * 0.35).toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(pl.x, pl.y + 18, 28, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawSpriteEntity(spriteImgs[pl.specie], pl.x, pl.y, 56, pl.fx, pl.walkPhase, pl.moving, pl.digTimer);
      drawBar(pl.x - 24, pl.y - 38, 48, 5, pl.hp / 100, col);
      drawBar(pl.x - 24, pl.y - 31, 48, 4, pl.rage / 100, "#facc15");
    };
    drawP(player, "#22c55e");
    if (twoPlayer) drawP(player2, "#38bdf8");

    // Shockwaves & Particles
    shockwaves = shockwaves.filter((s) => {
      s.r += 4.2;
      s.alpha *= 0.88;
      if (s.alpha < 0.05 || s.r > s.maxR) return false;
      ctx.save();
      ctx.strokeStyle = s.col;
      ctx.globalAlpha = s.alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return true;
    });

    particles = particles.filter((pt) => {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.life--;
      if (pt.life <= 0) return false;
      ctx.save();
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.col;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    });

    floatingTexts = floatingTexts.filter((ft) => {
      ft.y -= 0.85;
      ft.life--;
      if (ft.life <= 0) return false;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = "900 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#000000";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.col;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
      return true;
    });

    // In-Canvas Arcade HUD
    ctx.fillStyle = "rgba(2, 6, 23, 0.72)";
    drawRoundRect(14, 10, 220, 26, 13);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 11px sans-serif";
    ctx.fillText(`${player.specie.toUpperCase()} • ${allies.length} ${currentLang === "en" ? "Allies" : "Aliados"}`, 26, 27);

    if (boss.active) {
      const sec = Math.max(0, Math.floor((Date.now() - bossStartMs) / 1000));
      ctx.fillStyle = "rgba(2, 6, 23, 0.78)";
      drawRoundRect(canvas.width - 284, 10, 270, 28, 14);
      ctx.fill();
      ctx.strokeStyle = "rgba(168, 85, 247, 0.65)";
      ctx.stroke();
      ctx.fillStyle = "#e9d5ff";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText(`👹 ${boss.specie.toUpperCase()} • ⏱ ${sec}s`, canvas.width - 272, 27);
      drawBar(canvas.width - 134, 19, 108, 9, boss.hp / boss.maxHp, "#a855f7");
    }

    // Modern Guided Tour Pill
    if (tourStep > 0) {
      const mList = getMounds();
      const target = tourStep === 1 ? mList[2] : tourStep === 2 ? house : boss.active ? boss : house;
      const bounce = Math.sin(frame * 0.12) * 5;
      const txt = tourStep === 1
        ? (currentLang === "en" ? "1. Dig Red Mound!" : "1. ¡Excava Montículo Rojo!")
        : tourStep === 2
          ? (currentLang === "en" ? "2. Hit Minicasa!" : "2. ¡Dispara a la Casa!")
          : (currentLang === "en" ? "3. Beat the Boss!" : "3. ¡Vence al Boss!");
      const tx = Math.max(90, Math.min(canvas.width - 90, target.x));
      const ty = Math.max(46, target.y - 60 + bounce);
      ctx.font = "800 11px sans-serif";
      const tw = ctx.measureText(txt).width + 24;
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      drawRoundRect(tx - tw / 2, ty - 14, tw, 24, 12);
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#facc15";
      ctx.textAlign = "center";
      ctx.fillText(txt, tx, ty + 2);
      ctx.textAlign = "left";
    }

    ctx.restore();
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
  updateBannerText();
  const os = detectOS();
  document.querySelectorAll(".install-card").forEach((card) => {
    if (card.getAttribute("data-os") === os) card.classList.add("recommended");
  });
}

async function loadStatsAndVersion() {
  try {
    const [vRes, sRes] = await Promise.all([
      fetch(`${CDN_BASE}/download/version.json`),
      fetch(`${CDN_BASE}/stats`)
    ]);
    if (vRes.ok) {
      const data = await vRes.json();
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
    }
    if (sRes.ok) {
      const st = await sRes.json();
      const dlEl = document.getElementById("downloadCountBadge");
      if (dlEl && typeof st.totalDownloads === "number") {
        dlEl.textContent = `${st.totalDownloads}+`;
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
    renderPokedex();
    renderSetupDiagram();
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
  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("cName")?.value?.trim() || "";
    const subject = document.getElementById("cSubject")?.value?.trim() || "wPokemon Kids Arena";
    const message = document.getElementById("cMessage")?.value?.trim() || "";
    const fb = document.getElementById("contactFeedback");
    try {
      const res = await fetch(`${CDN_BASE}/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, subject, message })
      });
      if (res.ok) {
        if (fb) fb.textContent = currentLang === "en" ? "✅ Message sent! Thank you." : "✅ ¡Mensaje enviado! Gracias.";
        contactForm.reset();
        return;
      }
    } catch {}
    window.location.href = `mailto:wpokemon-kids@wisrovi.dev?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`From: ${name}\n\n${message}`)}`;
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

const io = new IntersectionObserver(
  (entries) => { entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add("in"); }); },
  { threshold: 0.1 }
);
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

(function initParticles() {
  const c = document.getElementById("bgParticles");
  if (!c) return;
  const ctx = c.getContext("2d");
  const colors = ["#facc15", "#ff6b35", "#38bdf8", "#a855f7", "#22c55e"];
  let w = 0, h = 0;
  function resize() { w = c.width = window.innerWidth; h = c.height = window.innerHeight; }
  resize();
  window.addEventListener("resize", resize);
  const sparks = Array.from({ length: 42 }, (_, i) => ({
    x: Math.random() * w, y: Math.random() * h, r: 1.5 + Math.random() * 2.5,
    vx: (Math.random() - 0.5) * 0.4, vy: -0.25 - Math.random() * 0.45, col: colors[i % colors.length]
  }));
  function tick() {
    ctx.clearRect(0, 0, w, h);
    for (const s of sparks) {
      s.x += s.vx; s.y += s.vy;
      if (s.y < -10) { s.y = h + 10; s.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fillStyle = s.col; ctx.fill();
    }
    requestAnimationFrame(tick);
  }
  tick();
})();

highlightOS();
loadStatsAndVersion();
renderEvolutionExplorer();
renderPokedex();
renderSetupDiagram();
updateVideoPlayer();

async function loadLeaderboard() {
  const box = document.getElementById("leaderboardList");
  if (!box) return;
  try {
    const res = await fetch(`${CDN_BASE}/leaderboard`);
    if (!res.ok) return;
    const data = await res.json();
    const rows = data.entries || [];
    if (!rows.length) {
      box.innerHTML = `<div class="hof-row"><span>${currentLang === "en" ? "Be the first to defeat the Boss in the Mini-Arena above!" : "¡Sé el primero en vencer al Boss arriba!"}</span><span>🏆</span></div>`;
      return;
    }
    const myName = (localStorage.getItem("wpk_trainer_name") || "").trim().toLowerCase();
    box.innerHTML = rows
      .map((r, i) => {
        const isMe = myName && String(r.player_name || "").trim().toLowerCase() === myName;
        return `<div class="hof-row${isMe ? " hof-me" : ""}"><span>#${i + 1} ${r.player_name} (${r.specie.toUpperCase()} vs ${r.boss_specie.toUpperCase()})</span><span>⏱ ${r.time_sec}s</span></div>`;
      })
      .join("");
  } catch {}
}

async function submitBossScore(playerName, specie, bossSpecie, timeSec) {
  try {
    await fetch(`${CDN_BASE}/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerName: playerName || "Hero", specie, bossSpecie, timeSec })
    });
    loadLeaderboard();
  } catch {}
}

(function initWebController() {
  const connBtn = document.getElementById("wcConnectBtn");
  const fsBtn = document.getElementById("wcFullscreenBtn");
  const atkBtn = document.getElementById("wcAttackBtn");
  const supBtn = document.getElementById("wcSuperBtn");
  const statusEl = document.getElementById("wcStatus");
  const padCard = document.querySelector(".wc-card");
  if (!connBtn) return;

  let ws = null;
  const pid = "web_" + Math.random().toString(36).slice(2, 8);

  function setWcStatus(txt) {
    if (statusEl) statusEl.textContent = txt;
  }

  function sendJson(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  }

  connBtn.addEventListener("click", () => {
    if (ws) {
      ws.close();
      ws = null;
      return;
    }
    const ip = (document.getElementById("wcIp")?.value || "127.0.0.1").trim();
    const name = (document.getElementById("wcName")?.value || "WebKid").trim();
    const specie = document.getElementById("wcSpecie")?.value || "pikachu";
    const elemMap = { pikachu: "electric", charmander: "fire", squirtle: "water", bulbasaur: "grass", eevee: "normal", riolu: "fighting" };
    try {
      setWcStatus(`Connecting to ws://${ip}:47851/ws ...`);
      ws = new WebSocket(`ws://${ip}:47851/ws`);
      ws.onopen = () => {
        connBtn.textContent = currentLang === "en" ? "🔌 Disconnect" : "🔌 Desconectar";
        setWcStatus(`✅ Connected to ${ip}!`);
        sendJson({ type: "JOIN_ARENA", playerId: pid, playerName: name, specie, element: elemMap[specie] || "electric" });
      };
      ws.onmessage = (ev) => {
        try {
          const st = JSON.parse(ev.data);
          if (st.type === "ARENA_STATE" && Array.isArray(st.players)) {
            const me = st.players.find((p) => p.id === pid);
            if (me) {
              setWcStatus(`HP ${me.hp}/${me.maxHp} • ${"♥".repeat(Math.max(0, me.hearts))} • Fury ${me.rage}%`);
              if (supBtn) supBtn.disabled = !me.ultReady;
              if (atkBtn) {
                atkBtn.textContent = me.nearMoundKind === "green" ? "⛏ HEAL" : me.nearMoundKind === "red" ? "⛏ EVOLVE" : me.nearMoundKind === "brown" ? "⛏ FURY" : "⚔️ ATTACK";
              }
            }
          }
        } catch {}
      };
      ws.onclose = () => {
        ws = null;
        connBtn.textContent = currentLang === "en" ? "🔌 Connect to Arena" : "🔌 Conectar a la Arena";
        setWcStatus(currentLang === "en" ? "Disconnected." : "Desconectado.");
      };
      ws.onerror = () => {
        setWcStatus(currentLang === "en" ? "⚠️ Could not reach ws://" + ip + ":47851 (use same Wi-Fi)." : "⚠️ No se pudo conectar a ws://" + ip + ":47851 (usa la misma Wi-Fi).");
      };
    } catch (err) {
      setWcStatus("⚠️ " + String(err));
    }
  });

  fsBtn?.addEventListener("click", () => {
    if (padCard?.requestFullscreen) padCard.requestFullscreen().catch(() => {});
  });

  document.querySelectorAll(".wc-dir").forEach((b) => {
    const dx = Number(b.getAttribute("data-dx") || 0);
    const dy = Number(b.getAttribute("data-dy") || 0);
    const go = () => sendJson({ type: "INPUT_MOVE", playerId: pid, dx, dy });
    const stop = () => sendJson({ type: "INPUT_MOVE", playerId: pid, dx: 0, dy: 0 });
    b.addEventListener("mousedown", go);
    b.addEventListener("mouseup", stop);
    b.addEventListener("mouseleave", stop);
    b.addEventListener("touchstart", (e) => { e.preventDefault(); go(); });
    b.addEventListener("touchend", stop);
  });

  atkBtn?.addEventListener("click", () => sendJson({ type: "INPUT_ATTACK", playerId: pid }));
  supBtn?.addEventListener("click", () => sendJson({ type: "INPUT_ULTIMATE", playerId: pid }));

  const qrImg = document.getElementById("wcQrImg");
  if (qrImg) {
    const targetUrl = "https://wpokemon-kids.wisrovi.dev/#web-controller";
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=132x132&data=${encodeURIComponent(targetUrl)}`;
  }
})();

loadLeaderboard();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
