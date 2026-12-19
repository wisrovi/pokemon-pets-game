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

// 4. Playable HTML5 Mini-Arena v3 (Allies, 2P Keyboard, Boss Click/Wake, Draggable Minicasa, Web Audio SFX)
(function initMiniArena() {
  const canvas = document.getElementById("miniArenaCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("miniStatus");
  const superBtn = document.getElementById("miniSuperBtn");
  const soundBtn = document.getElementById("miniSoundBtn");
  const modeBtn = document.getElementById("miniModeBtn");
  const p2Btn = document.getElementById("mini2PBtn");
  const addAllyBtn = document.getElementById("miniAddAllyBtn");
  const wakeBossBtn = document.getElementById("miniBossBtn");

  const spriteImgs = {};
  ["pikachu", "raichu", "charmander", "charmeleon", "charizard", "squirtle", "blastoise", "bulbasaur", "venusaur", "eevee", "sylveon", "riolu", "lucario", "gastly", "gengar"].forEach((n) => {
    const im = new Image();
    im.src = `assets/sprites/${n}.png`;
    spriteImgs[n] = im;
  });

  const house = { x: 760, y: 340, sleeping: true };
  const moundOffsets = [
    { ox: -110, oy: -15, col: "#a16207", lbl: "FURY", kind: "brown" },
    { ox: -65, oy: -75, col: "#22c55e", lbl: "HEAL", kind: "green" },
    { ox: -145, oy: 40, col: "#ef4444", lbl: "EVOL", kind: "red" },
    { ox: -50, oy: 55, col: "#a855f7", lbl: "BOSS", kind: "boss_evo" }
  ];
  function getMounds() {
    return moundOffsets.map((m) => ({ ...m, x: house.x + m.ox, y: house.y + m.oy }));
  }

  let selectedStarterHero = "pikachu";
  let twoPlayer = false;
  let player = { x: 180, y: 220, fx: 1, fy: 0, hp: 100, rage: 20, specie: "pikachu" };
  let player2 = { x: 180, y: 320, fx: 1, fy: 0, hp: 100, rage: 20, specie: "charmander" };
  let allies = [];
  let bot = { x: 340, y: 120, hp: 100, specie: "squirtle", cd: 0, t: 0 };
  let boss = { active: false, x: 710, y: 300, hp: 600, maxHp: 600, scale: 1, specie: "charmeleon", base: "charmander", jumpY: 0 };
  let projs = [];
  const keys = {};
  let arenaActive = false;
  let draggingHouse = false;
  let dragMoved = false;
  let bossStartMs = 0;
  let tourStep = 1; // 1: Dig Red Mound, 2: Wake Minicasa, 3: Defeat Boss, 0: Done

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
    boss = { active: true, x: house.x - 70, y: house.y - 30, hp, maxHp: hp, scale: 1, specie: pick.mid, evo: pick.evo, jumpY: 0 };
    playSfx("evolve");
    setStatus(`👹 ${pick.mid.toUpperCase()} Boss woke up!`, `👹 ¡Despertó el Boss ${pick.mid.toUpperCase()}!`);
  }

  function resetArena() {
    house.x = 760;
    house.y = 340;
    house.sleeping = true;
    player = { x: 180, y: 220, fx: 1, fy: 0, hp: 100, rage: 20, specie: selectedStarterHero };
    player2 = { x: 180, y: 320, fx: 1, fy: 0, hp: 100, rage: 20, specie: selectedStarterHero === "charmander" ? "squirtle" : "charmander" };
    allies = [];
    bot = { x: 340, y: 120, hp: 100, specie: selectedStarterHero === "squirtle" ? "charmander" : "squirtle", cd: 0, t: 0 };
    boss = { active: false, x: 710, y: 300, hp: 600, maxHp: 600, scale: 1, specie: "charmeleon", evo: "charizard", jumpY: 0 };
    projs = [];
    if (superBtn) superBtn.disabled = true;
    setStatus("Tip: Add allies, wake the Boss, or use Arrow keys!", "Tip: ¡Añade aliados, invoca al Boss o usa las Flechas!");
  }

  document.querySelectorAll("#miniHeroPicker .tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#miniHeroPicker .tab-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      selectedStarterHero = b.getAttribute("data-hero") || "pikachu";
      player.specie = selectedStarterHero;
    });
  });

  addAllyBtn?.addEventListener("click", () => {
    if (allies.length >= 5) {
      setStatus("Max 5 allies active!", "¡Máximo 5 aliados activos!");
      return;
    }
    allies.push({
      x: 140 + Math.random() * 140,
      y: 90 + Math.random() * 250,
      specie: selectedStarterHero,
      t: Math.random() * 6,
      cd: 20
    });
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

  function doActionFor(actor, isSuper = false, isMainP1 = true) {
    if (isSuper && actor.rage < 100) return;
    if (!isSuper) {
      for (const m of getMounds()) {
        if (m.kind !== "boss_evo" && Math.hypot(actor.x - m.x, actor.y - m.y) < 40) {
          if (m.kind === "red") {
            const chain = STARTER_CHAINS[actor.specie] || STARTER_CHAINS[selectedStarterHero] || ["pikachu", "raichu"];
            actor.specie = chain[chain.length - 1];
            if (tourStep === 1) tourStep = 2;
            playSfx("evolve");
            setStatus(`💎 EVOLVED into ${actor.specie.toUpperCase()}!`, `💎 ¡EVOLUCIONÓ a ${actor.specie.toUpperCase()}!`);
          } else if (m.kind === "green") {
            actor.hp = Math.min(100, actor.hp + 40);
            playSfx("dig");
            setStatus("💊 +40 HP Healed!", "💊 ¡+40 HP Curados!");
          } else {
            actor.rage = Math.min(100, actor.rage + 55);
            playSfx("dig");
            setStatus("⚡ +55% Fury Charged!", "⚡ ¡+55% de Furia!");
          }
          if (isMainP1 && superBtn) superBtn.disabled = actor.rage < 100;
          return;
        }
      }
    } else {
      actor.rage = 0;
      if (isMainP1 && superBtn) superBtn.disabled = true;
    }
    playSfx(isSuper ? "super" : "shoot");
    projs.push({
      owner: isMainP1 ? "p" : "p2",
      x: actor.x + actor.fx * 24,
      y: actor.y + actor.fy * 24,
      vx: actor.fx * (isSuper ? 9 : 7),
      vy: actor.fy * (isSuper ? 9 : 7),
      r: isSuper ? 16 : 8,
      dmg: isSuper ? 85 : 30,
      col: isSuper ? "#facc15" : isMainP1 ? "#38bdf8" : "#22c55e"
    });
  }

  // Canvas mouse interactions: focus, drag Minicasa, click Minicasa/Boss
  function canvasCoords(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height
    };
  }
  canvas.addEventListener("mousedown", (e) => {
    arenaActive = true;
    canvas.focus();
    const pos = canvasCoords(e);
    if (Math.hypot(pos.x - house.x, pos.y - house.y) < 46) {
      draggingHouse = true;
      dragMoved = false;
    } else if (boss.active && Math.hypot(pos.x - boss.x, pos.y - boss.y) < 48 * boss.scale) {
      boss.jumpY = 38;
      playSfx("super");
    }
  });
  window.addEventListener("mousemove", (e) => {
    if (!draggingHouse) return;
    const pos = canvasCoords(e);
    house.x = Math.max(170, Math.min(820, pos.x));
    house.y = Math.max(95, Math.min(365, pos.y));
    dragMoved = true;
  });
  window.addEventListener("mouseup", () => {
    if (draggingHouse && !dragMoved && house.sleeping) {
      wakeBossNow();
    }
    draggingHouse = false;
  });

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

  document.querySelectorAll(".pad-btn").forEach((b) => {
    const dir = b.getAttribute("data-dir");
    const on = () => { arenaActive = true; keys["pad_" + dir] = true; };
    const off = () => { keys["pad_" + dir] = false; };
    b.addEventListener("mousedown", on);
    b.addEventListener("mouseup", off);
    b.addEventListener("mouseleave", off);
    b.addEventListener("touchstart", (e) => { e.preventDefault(); on(); });
    b.addEventListener("touchend", off);
  });

  document.getElementById("miniAttackBtn")?.addEventListener("click", () => { arenaActive = true; doActionFor(player, false, true); });
  superBtn?.addEventListener("click", () => doActionFor(player, true, true));
  document.getElementById("miniResetBtn")?.addEventListener("click", resetArena);

  function loop() {
    let dx = 0, dy = 0;
    if (keys["a"] || keys["pad_left"] || (!twoPlayer && keys["arrowleft"])) dx -= 1;
    if (keys["d"] || keys["pad_right"] || (!twoPlayer && keys["arrowright"])) dx += 1;
    if (keys["w"] || keys["pad_up"] || (!twoPlayer && keys["arrowup"])) dy -= 1;
    if (keys["s"] || keys["pad_down"] || (!twoPlayer && keys["arrowdown"])) dy += 1;
    if (dx !== 0 || dy !== 0) {
      const m = Math.hypot(dx, dy);
      player.fx = dx / m;
      player.fy = dy / m;
      player.x = Math.max(30, Math.min(850, player.x + player.fx * 4.2));
      player.y = Math.max(30, Math.min(400, player.y + player.fy * 4.2));
    }

    if (twoPlayer) {
      let dx2 = 0, dy2 = 0;
      if (keys["arrowleft"]) dx2 -= 1;
      if (keys["arrowright"]) dx2 += 1;
      if (keys["arrowup"]) dy2 -= 1;
      if (keys["arrowdown"]) dy2 += 1;
      if (dx2 !== 0 || dy2 !== 0) {
        const m2 = Math.hypot(dx2, dy2);
        player2.fx = dx2 / m2;
        player2.fy = dy2 / m2;
        player2.x = Math.max(30, Math.min(850, player2.x + player2.fx * 4.2));
        player2.y = Math.max(30, Math.min(400, player2.y + player2.fy * 4.2));
      }
    }

    // Allies AI attacking Boss or Bot
    for (const al of allies) {
      al.t += 0.04;
      const tx = boss.active ? boss.x : bot.x;
      const ty = boss.active ? boss.y : bot.y;
      al.x = Math.max(36, Math.min(840, al.x + Math.cos(al.t) * 1.8));
      al.y = Math.max(36, Math.min(395, al.y + Math.sin(al.t * 1.2) * 1.5));
      al.cd--;
      if (al.cd <= 0 && (boss.active || botEnabled)) {
        al.cd = 45;
        const ax = tx - al.x, ay = ty - al.y, ad = Math.hypot(ax, ay) || 1;
        projs.push({ owner: "p", x: al.x, y: al.y, vx: (ax / ad) * 6.5, vy: (ay / ad) * 6.5, r: 7, dmg: 18, col: "#22c55e" });
      }
    }

    // Rival Bot update
    if (botEnabled && bot.hp > 0) {
      bot.t += 0.03;
      const targetX = boss.active ? boss.x : player.x;
      const targetY = boss.active ? boss.y : player.y;
      bot.x = Math.max(40, Math.min(820, bot.x + Math.cos(bot.t) * 1.4));
      bot.y = Math.max(40, Math.min(390, bot.y + Math.sin(bot.t * 1.3) * 1.2));
      bot.cd--;
      if (bot.cd <= 0) {
        bot.cd = 65;
        const bx = targetX - bot.x, by = targetY - bot.y, bd = Math.hypot(bx, by) || 1;
        projs.push({ owner: "bot", x: bot.x, y: bot.y, vx: (bx / bd) * 5.5, vy: (by / bd) * 5.5, r: 7, dmg: 12, col: "#f97316" });
      }
    }

    ctx.fillStyle = "#080e1d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(30, 41, 59, 0.45)";
    ctx.fillRect(28, 28, 300, 200);
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.fillRect(290, 396, 300, 26);

    for (const m of getMounds()) {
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

    projs = projs.filter((p) => {
      p.x += p.vx;
      p.y += p.vy;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.col;
      ctx.fill();
      if ((p.owner === "p" || p.owner === "p2") && house.sleeping && Math.hypot(p.x - house.x, p.y - house.y) < 42) {
        wakeBossNow();
        return false;
      }
      if ((p.owner === "p" || p.owner === "p2") && botEnabled && !boss.active && bot.hp > 0 && Math.hypot(p.x - bot.x, p.y - bot.y) < 28) {
        bot.hp = Math.max(0, bot.hp - p.dmg);
        player.rage = Math.min(100, player.rage + 25);
        if (superBtn) superBtn.disabled = player.rage < 100;
        if (bot.hp <= 0) {
          setStatus("⭐⭐⭐ Bot KO! Respawning...", "⭐⭐⭐ ¡Bot derrotado! Reapareciendo...");
          setTimeout(() => { bot.hp = 100; }, 1800);
        }
        return false;
      }
      if (boss.active && Math.hypot(p.x - boss.x, p.y - boss.y) < 36 * boss.scale) {
        boss.hp = Math.max(0, boss.hp - p.dmg);
        if (p.owner === "p") {
          player.rage = Math.min(100, player.rage + 28);
          if (superBtn) superBtn.disabled = player.rage < 100;
        }
        if (boss.hp < boss.maxHp * 0.7 && boss.scale === 1) {
          boss.scale = 2.6;
          boss.specie = boss.evo || "charizard";
          playSfx("evolve");
          setStatus(`🍄 Boss evolved into ${boss.specie.toUpperCase()} & grew 4x!`, `🍄 ¡El Boss evolucionó a ${boss.specie.toUpperCase()} y creció 4x!`);
        }
        if (boss.hp <= 0) {
          boss.active = false;
          house.sleeping = true;
          tourStep = 0;
          playSfx("evolve");
          const elapsedSec = Math.max(1, Math.round((Date.now() - (bossStartMs || Date.now())) / 1000));
          setStatus(`⭐⭐⭐ YOU WIN in ${elapsedSec}s! Boss returned to Minicasa!`, `⭐⭐⭐ ¡GANASTE en ${elapsedSec}s! ¡El Boss volvió a dormir!`);
          submitBossScore(player.specie, boss.specie, elapsedSec);
        }
        return false;
      }
      return p.x > 0 && p.x < canvas.width && p.y > 0 && p.y < canvas.height;
    });

    for (const al of allies) {
      const aImg = spriteImgs[al.specie];
      if (aImg?.complete) ctx.drawImage(aImg, al.x - 22, al.y - 22, 44, 44);
    }

    if (botEnabled && bot.hp > 0) {
      const bImg = spriteImgs[bot.specie];
      if (bImg?.complete) ctx.drawImage(bImg, bot.x - 24, bot.y - 24, 48, 48);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(bot.x - 20, bot.y - 32, (40 * bot.hp) / 100, 4);
    }

    if (boss.active) {
      if (boss.jumpY > 0) boss.jumpY = Math.max(0, boss.jumpY - 2.2);
      const dxB = player.x - boss.x, dyB = player.y - boss.y, dB = Math.hypot(dxB, dyB) || 1;
      if (dB > 90) {
        boss.x += (dxB / dB) * 1.1;
        boss.y += (dyB / dB) * 1.1;
      }
      const bSz = 56 * boss.scale;
      const bImg = spriteImgs[boss.specie];
      if (bImg?.complete) ctx.drawImage(bImg, boss.x - bSz / 2, boss.y - bSz / 2 - boss.jumpY, bSz, bSz);
      ctx.fillStyle = "#a855f7";
      ctx.fillRect(boss.x - 40, boss.y - bSz / 2 - 12 - boss.jumpY, (80 * boss.hp) / boss.maxHp, 6);
    }

    const drawP = (pl, col) => {
      const pImg = spriteImgs[pl.specie];
      if (pImg?.complete) ctx.drawImage(pImg, pl.x - 28, pl.y - 28, 56, 56);
      ctx.fillStyle = col;
      ctx.fillRect(pl.x - 24, pl.y - 36, (48 * pl.hp) / 100, 5);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(pl.x - 24, pl.y - 30, (48 * pl.rage) / 100, 4);
    };
    drawP(player, "#22c55e");
    if (twoPlayer) drawP(player2, "#38bdf8");

    // 3-Step Kid-Friendly Guided Tour Arrow
    if (tourStep > 0) {
      const mList = getMounds();
      const target = tourStep === 1 ? mList[2] : tourStep === 2 ? house : boss.active ? boss : house;
      const bounce = Math.sin(Date.now() / 220) * 6;
      const txt = tourStep === 1
        ? (currentLang === "en" ? "1. Dig Red Mound!" : "1. ¡Excava Rojo!")
        : tourStep === 2
          ? (currentLang === "en" ? "2. Shoot Minicasa!" : "2. ¡Toca la Casa!")
          : (currentLang === "en" ? "3. Beat the Boss!" : "3. ¡Vence al Boss!");
      ctx.fillStyle = "#facc15";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(`⬇ ${txt}`, target.x - 52, target.y - 52 + bounce);
    }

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
    box.innerHTML = rows
      .map(
        (r, i) =>
          `<div class="hof-row"><span>#${i + 1} ${r.player_name} (${r.specie.toUpperCase()} vs ${r.boss_specie.toUpperCase()})</span><span>⏱ ${r.time_sec}s</span></div>`
      )
      .join("");
  } catch {}
}

async function submitBossScore(specie, bossSpecie, timeSec) {
  try {
    await fetch(`${CDN_BASE}/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ playerName: "Hero", specie, bossSpecie, timeSec })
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
})();

loadLeaderboard();
