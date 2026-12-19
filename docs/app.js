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

let pokedexSearchQuery = "";
let hofFilterMode = "all";
let hofBossFilter = "all";
let hofTopLimit = 5;
let favSpecies = new Set(JSON.parse(localStorage.getItem("wpk_favs") || "[]"));
let compareList = [];
let familyTeam = JSON.parse(localStorage.getItem("wpk_team4") || "[]");

function getPokeStats(p) {
  const seed = p.s.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const hp = 70 + (seed % 30);
  const spd = 68 + ((seed * 3) % 32);
  const pwr = 72 + ((seed * 7) % 28);
  const role = spd >= 88 ? "role-speed" : hp >= 88 ? "role-tank" : "role-striker";
  return { hp, spd, pwr, role };
}

function renderTeamBuilder() {
  const box = document.getElementById("teamBuilder");
  if (!box) return;
  if (!familyTeam.length) {
    box.innerHTML = `<span>👨‍👩‍👧‍👦 ${currentLang === "en" ? "4P Family Team: Click any Pokémon to add up to 4!" : "Equipo Familiar 4P: ¡Pulsa cualquier Pokémon para añadir hasta 4!"}</span>`;
    return;
  }
  const elems = new Set(familyTeam.map((sp) => (POKEDEX_24.find((x) => x.s === sp) || {}).e).filter(Boolean));
  const synBadge = elems.size >= 3
    ? `<span class="synergy-badge">✨ ${currentLang === "en" ? "Balanced Elements!" : "¡Equipo Equilibrado!"}</span>`
    : "";
  const slots = familyTeam.map((sp) => {
    const p = POKEDEX_24.find((x) => x.s === sp);
    return `<span class="team-slot"><img src="assets/sprites/${sp}.png" alt="${sp}" />${p ? p.n : sp}</span>`;
  }).join("");
  box.innerHTML = `<span>👨‍👩‍👧‍👦 ${currentLang === "en" ? "Team" : "Equipo"} (${familyTeam.length}/4):</span> ${slots} ${synBadge} <button id="testTeamBtn" class="mini-link-btn" type="button">🖥️ Preview Team</button> <button id="shareTeamBtn" class="mini-link-btn" type="button">🔗 Share</button> <button id="clearTeamBtn" class="mini-link-btn" type="button">✕</button>`;
  document.getElementById("shareTeamBtn")?.addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(`https://wpokemon-kids.wisrovi.dev/?team=${familyTeam.join(",")}#pokedex`);
      e.target.textContent = "✅";
    } catch {}
  });
  document.getElementById("testTeamBtn")?.addEventListener("click", () => {
    const sel = document.getElementById("miniAllHeroSelect");
    if (sel && familyTeam[0]) { sel.value = familyTeam[0]; sel.dispatchEvent(new Event("change")); }
    const addBtn = document.getElementById("miniAddAllyBtn");
    for (let i = 1; i < familyTeam.length; i++) addBtn?.click();
    document.getElementById("playable-arena")?.scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("clearTeamBtn")?.addEventListener("click", () => {
    familyTeam = [];
    localStorage.setItem("wpk_team4", "[]");
      const teamParam = new URLSearchParams(window.location.search).get("team");
  if (teamParam) {
    familyTeam = teamParam.split(",").map((s) => s.trim()).filter((s) => POKEDEX_24.some((p) => p.s === s)).slice(0, 4);
    localStorage.setItem("wpk_team4", JSON.stringify(familyTeam));
  }
renderTeamBuilder();
  });
}
  const teamParam = new URLSearchParams(window.location.search).get("team");
  if (teamParam) {
    familyTeam = teamParam.split(",").map((s) => s.trim()).filter((s) => POKEDEX_24.some((p) => p.s === s)).slice(0, 4);
    localStorage.setItem("wpk_team4", JSON.stringify(familyTeam));
  }
renderTeamBuilder();

function renderCompareBar() {
  const bar = document.getElementById("pokeCompareBar");
  if (!bar) return;
  if (compareList.length === 0) { bar.hidden = true; return; }
  bar.hidden = false;
  if (compareList.length === 1) {
    const a = compareList[0];
    bar.innerHTML = `<span>⚖️ <strong>${a.n}</strong> ${currentLang === "en" ? "selected — pick 1 more Pokémon to compare!" : "elegido — ¡elige 1 más para comparar!"}</span> <button class="mini-link-btn" id="clearCmpBtn" type="button">✕</button>`;
  } else {
    const [a, b] = compareList;
    const sa = getPokeStats(a), sb = getPokeStats(b);
    bar.innerHTML = `<strong>⚖️ ${a.n} vs ${b.n}</strong> • HP: ${sa.hp} vs ${sb.hp} • SPD: ${sa.spd} vs ${sb.spd} • PWR: ${sa.pwr} vs ${sb.pwr} <button class="mini-link-btn" id="clearCmpBtn" type="button">✕</button>`;
  }
  document.getElementById("clearCmpBtn")?.addEventListener("click", () => { compareList = []; renderCompareBar(); });
}

function openPokeModal(p) {
  const modal = document.getElementById("pokeModal");
  const body = document.getElementById("pokeModalBody");
  if (!modal || !body) return;
  const st = getPokeStats(p);
  const isFav = favSpecies.has(p.s);
  const chainArr = STARTER_CHAINS[p.s] || [p.s];
  const chainHtml = chainArr.map((sp) => `<span style="display:inline-flex;flex-direction:column;align-items:center;margin:0 6px;"><img src="assets/sprites/${sp}.png" alt="${sp}" style="width:42px;height:42px;image-rendering:pixelated;" /><small>${sp.toUpperCase()}</small></span>`).join(" ➜ ");
  body.innerHTML = `
    <img src="assets/sprites/${p.s}.png" alt="${p.n}" style="width:92px;height:92px;image-rendering:pixelated;" />
    <h3 style="margin:6px 0 4px;">${ELEM_EMOJI[p.e] || "⭐"} ${p.n}</h3>
    <p style="color:var(--muted);margin:0 0 8px;font-size:0.86rem;">${p.st ? (currentLang === "en" ? "Starter Hero (Unlocked Day 1)" : "Héroe Inicial (Desbloqueado Día 1)") : (currentLang === "en" ? `Unlockable Hero (Win ${1 + (st.pwr % 4)} Battles)` : `Héroe Desbloqueable (Gana ${1 + (st.pwr % 4)} Partidas)`)}</p>
    <canvas id="modalElemCanvas" width="220" height="44" style="display:block;margin:0 auto 10px;border-radius:10px;background:var(--bg);border:1px solid var(--border);"></canvas>
    <div style="text-align:left;font-size:0.82rem;font-weight:800;margin-bottom:12px;">
      <div>❤️ HP ${st.hp} <div style="height:6px;background:var(--bg);border-radius:4px;margin:2px 0 6px;"><div style="width:${st.hp}%;height:100%;background:#22c55e;border-radius:4px;"></div></div></div>
      <div>💨 SPD ${st.spd} <div style="height:6px;background:var(--bg);border-radius:4px;margin:2px 0 6px;"><div style="width:${st.spd}%;height:100%;background:#38bdf8;border-radius:4px;"></div></div></div>
      <div>⚡ PWR ${st.pwr} <div style="height:6px;background:var(--bg);border-radius:4px;margin:2px 0 6px;"><div style="width:${st.pwr}%;height:100%;background:#facc15;border-radius:4px;"></div></div></div>
    </div>
    <div style="margin-bottom:14px;">${chainHtml}</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">
      <button id="modalPreviewBtn" class="btn btn-gold" type="button">${currentLang === "en" ? "🖥️ Desktop Preview" : "🖥️ Vista Previa"}</button>
      <button id="modalWcBtn" class="btn btn-blue" type="button">${currentLang === "en" ? "📱 Web Controller" : "📱 Mando Web"}</button>
      <button id="modalFavBtn" class="btn btn-ghost" type="button">${isFav ? "❤️ Favorited" : "🤍 Favorite"}</button>
      <button id="modalCmpBtn" class="btn btn-ghost" type="button">⚖️ Compare</button>
      <button id="modalTeamBtn" class="btn btn-green" type="button">👨‍👩‍👧‍👦 +4P Team</button>
      <button id="modalLinkBtn" class="btn btn-ghost" type="button">🔗 Copy Link</button>
    </div>
  `;
  modal.hidden = false;
  const mc = document.getElementById("modalElemCanvas");
  if (mc) {
    const mctx = mc.getContext("2d");
    const mcol = { electric: "#facc15", fire: "#fb923c", water: "#38bdf8", grass: "#4ade80", ice: "#67e8f9", psychic: "#f472b6", dark: "#c084fc", fighting: "#60a5fa", normal: "#fde047" }[p.e] || "#facc15";
    let mx = 24;
    const step = () => {
      if (modal.hidden) return;
      mctx.clearRect(0, 0, 220, 44);
      mx = (mx + 4.5) % 220;
      mctx.fillStyle = mcol; mctx.beginPath(); mctx.arc(mx, 22, 8, 0, Math.PI * 2); mctx.fill();
      mctx.fillStyle = "#fff"; mctx.beginPath(); mctx.arc(mx, 22, 3.5, 0, Math.PI * 2); mctx.fill();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  document.getElementById("modalLinkBtn")?.addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(`https://wpokemon-kids.wisrovi.dev/?hero=${encodeURIComponent(p.s)}`);
      e.target.textContent = "✅ Copied!";
    } catch {}
  });
  document.getElementById("modalTeamBtn")?.addEventListener("click", () => {
    if (!familyTeam.includes(p.s)) familyTeam = [...familyTeam, p.s].slice(-4);
    localStorage.setItem("wpk_team4", JSON.stringify(familyTeam));
      const teamParam = new URLSearchParams(window.location.search).get("team");
  if (teamParam) {
    familyTeam = teamParam.split(",").map((s) => s.trim()).filter((s) => POKEDEX_24.some((p) => p.s === s)).slice(0, 4);
    localStorage.setItem("wpk_team4", JSON.stringify(familyTeam));
  }
renderTeamBuilder();
    modal.hidden = true;
  });
  document.getElementById("modalPreviewBtn")?.addEventListener("click", () => {
    modal.hidden = true;
    const sel = document.getElementById("miniAllHeroSelect");
    if (sel) { sel.value = p.s; sel.dispatchEvent(new Event("change")); }
    document.getElementById("playable-arena")?.scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("modalWcBtn")?.addEventListener("click", () => {
    modal.hidden = true;
    const wcSel = document.getElementById("wcSpecie");
    if (wcSel) wcSel.value = p.s;
    document.getElementById("web-controller")?.scrollIntoView({ behavior: "smooth" });
  });
  document.getElementById("modalFavBtn")?.addEventListener("click", (e) => {
    if (favSpecies.has(p.s)) favSpecies.delete(p.s); else favSpecies.add(p.s);
    localStorage.setItem("wpk_favs", JSON.stringify([...favSpecies]));
    e.target.textContent = favSpecies.has(p.s) ? "❤️ Favorited" : "🤍 Favorite";
    renderPokedex();
  });
  document.getElementById("modalCmpBtn")?.addEventListener("click", () => {
    compareList = [...compareList.filter((x) => x.s !== p.s), p].slice(-2);
    renderCompareBar();
    modal.hidden = true;
  });
}

function renderPokedex() {
  const grid = document.getElementById("pokedexGrid");
  const cntEl = document.getElementById("pokedexCount");
  if (!grid) return;
  const q = pokedexSearchQuery.trim().toLowerCase();
  const sortMode = document.getElementById("pokedexSort")?.value || "default";
  const list = POKEDEX_24.filter((p) => {
    if (q && !p.n.toLowerCase().includes(q)) return false;
    if (currentElemFilter === "all") return true;
    if (currentElemFilter === "fav") return favSpecies.has(p.s);
    if (currentElemFilter === "starters") return p.st;
    if (currentElemFilter === "unlockables") return !p.st;
    if (currentElemFilter.startsWith("role-")) return getPokeStats(p).role === currentElemFilter;
    return p.e === currentElemFilter;
  });
  if (sortMode === "az") list.sort((a, b) => a.n.localeCompare(b.n));
  else if (sortMode === "spd") list.sort((a, b) => getPokeStats(b).spd - getPokeStats(a).spd);
  else if (sortMode === "pwr") list.sort((a, b) => getPokeStats(b).pwr - getPokeStats(a).pwr);
  const favTab = document.querySelector('#pokedexFilters [data-elem="fav"]');
  if (favTab) {
    favTab.textContent = currentLang === "en" ? `❤️ Favorites (${favSpecies.size})` : `❤️ Favoritos (${favSpecies.size})`;
  }
  if (cntEl) cntEl.textContent = `${list.length}/${POKEDEX_24.length}`;
  if (!list.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:20px;"><p style="color:var(--muted);">${currentLang === "en" ? "No Pokémon matched your search." : "Ningún Pokémon coincide con la búsqueda."}</p><button id="clearPokeSearchBtn" class="btn btn-ghost" type="button">${currentLang === "en" ? "Clear Search" : "Limpiar Búsqueda"}</button></div>`;
    document.getElementById("clearPokeSearchBtn")?.addEventListener("click", () => {
      pokedexSearchQuery = "";
      const inp = document.getElementById("pokedexSearch"); if (inp) inp.value = "";
      currentElemFilter = "all";
      renderPokedex();
    });
    return;
  }
  grid.innerHTML = list
    .map((p) => {
      const badge = p.st
        ? currentLang === "en" ? "STARTER" : "INICIAL"
        : currentLang === "en" ? "UNLOCKABLE" : "DESBLOQUEABLE";
      const heart = favSpecies.has(p.s) ? " ❤️" : "";
      const st = getPokeStats(p);
      const topTag = st.spd >= 90 ? "⚡ Fast" : st.hp >= 90 ? "🛡️ Tank" : st.pwr >= 92 ? "💥 Power" : "";
      return `<div class="poke-card spotlight" data-specie="${p.s}"><img loading="lazy" decoding="async" src="assets/sprites/${p.s}.png" alt="${p.n}" /><strong>${ELEM_EMOJI[p.e] || "⭐"} ${p.n}${heart}</strong>${topTag ? `<div class="top-stat-tag">${topTag}</div>` : ""}<span class="poke-badge ${p.st ? "starter" : ""}">${badge}</span></div>`;
    })
    .join("");
  grid.querySelectorAll(".poke-card").forEach((card) => {
    card.addEventListener("click", () => {
      playSfx("dig");
      const p = POKEDEX_24.find((x) => x.s === card.getAttribute("data-specie"));
      if (p) openPokeModal(p);
    });
  });
}

document.getElementById("pokedexSearch")?.addEventListener("input", (e) => {
  pokedexSearchQuery = e.target.value || "";
  renderPokedex();
});
document.getElementById("pokeModalClose")?.addEventListener("click", () => {
  const m = document.getElementById("pokeModal");
  if (m) m.hidden = true;
});
document.getElementById("pokeModal")?.addEventListener("click", (e) => {
  if (e.target.id === "pokeModal") e.target.hidden = true;
});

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
const VIDEO_DESCS = {
  "01_controller": { en: "Tap 1 giant button on Android & summon your Pokémon straight onto the PC desktop!", es: "¡Pulsa 1 botón gigante en Android e invoca tu Pokémon directo al escritorio del PC!" },
  "02_minicasa": { en: "Hit the living Minicasa to wake the Boss, or dig the 4 mounds for items & evolutions.", es: "Golpea la Minicasa viva para despertar al Boss o excava los 4 montículos." },
  "03_boss_powerups": { en: "Watch the Boss dig up the 4x Giant Mushroom & 30s Power Flower mid-fight!", es: "¡Mira al Boss excavar el Hongo Gigante 4x y la Flor de Poder de 30s!" },
  "04_showcase": { en: "Full multi-player chaos on Windows, Ubuntu, and 3-Phone Hotspot mode.", es: "Resumen completo multijugador en Windows, Ubuntu y Modo Hotspot de 3 móviles." }
};

function updateVideoPlayer() {
  const vid = document.getElementById("promoVideoPlayer");
  if (!vid) return;
  const lang = currentLang === "es" ? "es" : "en";
  const nextSrc = `${CDN_BASE}/download/promo_${currentVideo}_${lang}.mp4`;
  if (vid.src !== nextSrc) vid.src = nextSrc;
  const vd = document.getElementById("videoDescText");
  if (vd && VIDEO_DESCS[currentVideo]) vd.textContent = VIDEO_DESCS[currentVideo][lang];
}

document.querySelectorAll("#videoTabs .tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#videoTabs .tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentVideo = btn.getAttribute("data-video") || "01_controller";
    updateVideoPlayer();
  });
});

// 4. Playable HTML5 Desktop Preview (52-Feature Arcade Engine: Ubuntu/Win11/macOS, 24 Heroes, Pet, Items, 3-Phase Boss, Joystick, Gamepad, Chiptune & Achievements)
(function initMiniArena() {
  const canvas = document.getElementById("miniArenaCanvas");
  const wrapEl = document.getElementById("miniArenaWrap");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = 880, H = 430;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const statusEl = document.getElementById("miniStatus");
  const attackBtn = document.getElementById("miniAttackBtn");
  const dashBtn = document.getElementById("miniDashBtn");
  const superBtn = document.getElementById("miniSuperBtn");
  const soundBtn = document.getElementById("miniSoundBtn");
  const modeBtn = document.getElementById("miniModeBtn");
  const wallpaperBtn = document.getElementById("miniWallpaperBtn");
  const p2Btn = document.getElementById("mini2PBtn");
  const addAllyBtn = document.getElementById("miniAddAllyBtn");
  const wakeBossBtn = document.getElementById("miniBossBtn");
  const diffBtn = document.getElementById("miniDiffBtn");
  const waveBtn = document.getElementById("miniWaveBtn");
  const pauseBtn = document.getElementById("miniPauseBtn");
  const fsBtn = document.getElementById("miniFsBtn");
  const tourBtn = document.getElementById("miniTourBtn");
  const tapMoveBtn = document.getElementById("miniTapMoveBtn");
  const allHeroSelect = document.getElementById("miniAllHeroSelect");
  const trainerInput = document.getElementById("miniTrainerName");
  const shareBtn = document.getElementById("miniShareBtn");
  const achBox = document.getElementById("miniAchievements");
  const joyEl = document.getElementById("miniJoystick");
  const joyKnob = document.getElementById("miniJoyKnob");

  if (trainerInput) {
    const savedName = localStorage.getItem("wpk_trainer_name");
    if (savedName) trainerInput.value = savedName;
    trainerInput.addEventListener("input", () => {
      localStorage.setItem("wpk_trainer_name", trainerInput.value.trim().slice(0, 16));
    });
  }

  // Audio Mode: 0=OFF, 1=SFX, 2=SFX+Music
  let audioMode = Number(localStorage.getItem("wpk_audio_mode") || "0");
  sfxEnabled = audioMode > 0;
  function syncAudioBtn() {
    if (!soundBtn) return;
    soundBtn.textContent = audioMode === 0 ? "🔇 Audio: OFF" : audioMode === 1 ? "🔊 SFX: ON" : "🎵 Music+SFX";
  }
  syncAudioBtn();

  // Populate 24-Pokemon selector & preload sprites
  const spriteImgs = {};
  const allSpecies = new Set([
    ...POKEDEX_24.map((p) => p.s),
    "raichu", "charmeleon", "charizard", "wartortle", "blastoise", "ivysaur", "venusaur", "sylveon", "lucario", "gastly", "gengar"
  ]);
  allSpecies.forEach((n) => {
    const im = new Image();
    im.src = `assets/sprites/${n}.png`;
    spriteImgs[n] = im;
  });
  if (allHeroSelect) {
    allHeroSelect.innerHTML = POKEDEX_24.map((p) => `<option value="${p.s}">${ELEM_EMOJI[p.e] || "⭐"} ${p.n}</option>`).join("");
  }

  const HERO_ELEM = Object.fromEntries(POKEDEX_24.map((p) => [p.s, p.e]));
  Object.assign(HERO_ELEM, {
    raichu: "electric", charmeleon: "fire", charizard: "fire", wartortle: "water",
    blastoise: "water", ivysaur: "grass", venusaur: "grass", sylveon: "psychic", lucario: "fighting", gengar: "dark"
  });
  const ELEM_COL = {
    electric: "#facc15", fire: "#fb923c", water: "#38bdf8", grass: "#4ade80",
    ice: "#67e8f9", psychic: "#f472b6", dark: "#c084fc", fighting: "#60a5fa", normal: "#fde047"
  };

  // Achievements persisted in localStorage
  const ACH_LIST = [
    { id: "evo", en: "💎 First Evolution", es: "💎 1ª Evolución" },
    { id: "boss4x", en: "👹 4x Boss Tamer", es: "👹 Domador Boss 4x" },
    { id: "squad5", en: "📱 5 Phone Allies", es: "📱 5 Aliados Móvil" },
    { id: "nodmg", en: "🛡️ Untouchable", es: "🛡️ Sin Daño" },
    { id: "horde", en: "🌊 Horde Winner", es: "🌊 Maestro Horda" }
  ];
  let unlockedAch = new Set(JSON.parse(localStorage.getItem("wpk_ach") || "[]"));
  function renderAchievements() {
    if (!achBox) return;
    achBox.innerHTML = ACH_LIST.map((a) =>
      `<span class="ach-pill${unlockedAch.has(a.id) ? " unlocked" : ""}">${currentLang === "en" ? a.en : a.es}</span>`
    ).join("");
  }
  function unlockAch(id) {
    if (unlockedAch.has(id)) return;
    unlockedAch.add(id);
    localStorage.setItem("wpk_ach", JSON.stringify([...unlockedAch]));
    renderAchievements();
    const item = ACH_LIST.find((a) => a.id === id);
    if (item) spawnText(W / 2, 74, `🏅 ${currentLang === "en" ? item.en : item.es}!`, "#facc15");
  }
  renderAchievements();

  const house = { x: 750, y: 315, sleeping: true, hover: false };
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
  let difficulty = "normal";
  let hordeMode = false;
  let hordeWave = 1;
  let paused = false;
  let tapToMove = false;
  let tapTarget = null;
  let joyVec = { x: 0, y: 0 };

  let player = { x: 180, y: 220, fx: 1, fy: 0, hp: 100, hearts: 3, invuln: 0, rage: 20, specie: "pikachu", moving: false, walkPhase: 0, digTimer: 0, digCharge: 0, dashCd: 0, dashTime: 0, hitFlash: 0, koTimer: 0, emote: "", emoteTimer: 0 };
  let player2 = { x: 180, y: 320, fx: 1, fy: 0, hp: 100, hearts: 3, invuln: 0, rage: 20, specie: "charmander", moving: false, walkPhase: 0, digTimer: 0, digCharge: 0, dashCd: 0, dashTime: 0, hitFlash: 0, koTimer: 0, emote: "", emoteTimer: 0 };
  let allies = [];
  let bot = { x: 340, y: 120, fx: -1, hp: 100, maxHp: 100, specie: "squirtle", cd: 0, t: 0, walkPhase: 0, hitFlash: 0, koTimer: 0 };
  let boss = { active: false, peaceful: false, x: 710, y: 290, fx: -1, hp: 600, maxHp: 600, scale: 1, specie: "charmander", mid: "charmeleon", evo: "charizard", jumpY: 0, moving: false, walkPhase: 0, digTimer: 0, seekingMushroom: false, seekingFlower: false, powerTimer: 0, hitFlash: 0, atkCd: 90, phase: 1, emote: "", emoteTimer: 0 };
  let pet = { active: false, x: 730, y: 330, fx: -1, runningHome: false, walkPhase: 0 };

  let projs = [];
  let particles = [];
  let shockwaves = [];
  let floatingTexts = [];
  let smokePuffs = [];
  let groundItems = [];
  let telegraphs = [];
  let footprints = [];
  let afterimages = [];
  let confetti = [];
  let evoPillar = null;
  let winSummary = null;

  const keys = {};
  let arenaActive = false;
  let draggingHouse = false;
  let dragMoved = false;
  let bossStartMs = 0;
  let lastWinText = "";
  let tourStep = 1;
  let frame = 0;
  let shake = 0;
  let hitstop = 0;
  let combo = 0;
  let comboTimer = 0;
  let totalDmgDealt = 0;
  let maxCombo = 0;
  let evoCount = 0;
  let tookDamage = false;

  const OS_LIST = ["ubuntu", "windows", "macos"];
  let osIdx = 0;
  let prevOS = "ubuntu";
  let osFade = 1;
  let autoSwapOS = true;
  let editorFlash = 0;
  let dockBounce = -1;
  let dockBounceTimer = 0;

  function drawRoundRect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  }
  function spawnParticles(x, y, col, count = 12, speed = 3.2) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      particles.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: 2 + Math.random() * 3, col, life: 22 + Math.random() * 14, maxLife: 36 });
    }
  }
  function spawnShockwave(x, y, col, maxR = 64) {
    shockwaves.push({ x, y, r: 8, maxR, col, alpha: 0.9 });
  }
  function spawnText(x, y, text, col = "#facc15") {
    floatingTexts.push({ x, y, text, col, life: 44, maxLife: 44 });
  }
  function setEmote(actor, em, dur = 45) {
    actor.emote = em;
    actor.emoteTimer = dur;
  }
  function setStatus(en, es) {
    if (statusEl) statusEl.textContent = currentLang === "en" ? en : es;
  }

  let musicStep = 0;
  const CALM_NOTES = [261.6, 329.6, 392.0, 523.3, 392.0, 329.6, 293.7, 349.2];
  const BOSS_NOTES = [220, 261.6, 329.6, 293.7, 220, 349.2, 329.6, 440];
  function tickChiptune() {
    if (audioMode < 2 || paused) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const notes = boss.active ? BOSS_NOTES : CALM_NOTES;
      const freq = notes[musicStep % notes.length];
      musicStep++;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = boss.active ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.19);
    } catch {}
  }

  function diffMult() {
    return difficulty === "easy" ? 0.7 : difficulty === "legend" ? 1.5 : 1.0;
  }

  function wakeBossNow(peaceful = false) {
    if (boss.active) return;
    house.sleeping = false;
    winSummary = null;
    if (peaceful) {
      boss = { active: true, peaceful: true, x: house.x - 65, y: house.y + 8, fx: -1, hp: 500, maxHp: 500, scale: 1, specie: "charmander", mid: "charmeleon", evo: "charizard", jumpY: 16, moving: true, walkPhase: 0, digTimer: 0, seekingMushroom: false, seekingFlower: false, powerTimer: 0, hitFlash: 0, atkCd: 90, phase: 1, emote: "❤️", emoteTimer: 60 };
      pet = { active: true, x: house.x - 32, y: house.y + 22, fx: -1, runningHome: false, walkPhase: 0 };
      setStatus("🐾 Boss & Pet came out for a peaceful walk! (Hit to battle)", "🐾 ¡El Boss y su mascota salieron a pasear! (Ataca para pelear)");
      return;
    }
    bossStartMs = Date.now();
    tookDamage = false;
    totalDmgDealt = 0;
    maxCombo = 0;
    evoCount = 0;
    if (tourStep < 3 && tourStep !== 0) tourStep = 3;
    const used = new Set([player.specie, ...(twoPlayer ? [player2.specie] : []), ...allies.map((a) => a.specie)]);
    const pool = [
      { base: "charmander", mid: "charmeleon", evo: "charizard" },
      { base: "gastly", mid: "gastly", evo: "gengar" },
      { base: "riolu", mid: "riolu", evo: "lucario" },
      { base: "squirtle", mid: "wartortle", evo: "blastoise" }
    ].filter((c) => !used.has(c.base) && !used.has(c.evo));
    const pick = pool[Math.floor(Math.random() * Math.max(1, pool.length))] || { base: "gastly", mid: "gastly", evo: "gengar" };
    const hp = Math.round((480 + allies.length * 170 + (twoPlayer ? 170 : 0)) * diffMult());
    boss = { active: true, peaceful: false, x: house.x - 75, y: house.y - 30, fx: -1, hp, maxHp: hp, scale: 1, specie: pick.base, mid: pick.mid, evo: pick.evo, jumpY: 26, moving: false, walkPhase: 0, digTimer: 0, seekingMushroom: false, seekingFlower: false, powerTimer: 0, hitFlash: 0, atkCd: 80, phase: 1, emote: "💢", emoteTimer: 60 };
    pet.runningHome = true;
    shake = 8;
    spawnShockwave(house.x, house.y, "#ef4444", 88);
    spawnParticles(house.x, house.y, "#facc15", 20, 4);
    spawnText(house.x, house.y - 55, `👹 ${pick.base.toUpperCase()}!`, "#f87171");
    playSfx("evolve");
    setStatus(`👹 ${pick.base.toUpperCase()} Boss woke up!`, `👹 ¡Despertó el Boss ${pick.base.toUpperCase()}!`);
  }

  function resetArena() {
    house.x = 750;
    house.y = 315;
    house.sleeping = true;
    moundOffsets.forEach((m) => { m.cd = 0; });
    player = { x: 180, y: 220, fx: 1, fy: 0, hp: 100, hearts: 3, invuln: 0, rage: 20, specie: selectedStarterHero, moving: false, walkPhase: 0, digTimer: 0, digCharge: 0, dashCd: 0, dashTime: 0, hitFlash: 0, koTimer: 0, emote: "", emoteTimer: 0 };
    player2 = { x: 180, y: 320, fx: 1, fy: 0, hp: 100, hearts: 3, invuln: 0, rage: 20, specie: selectedStarterHero === "charmander" ? "squirtle" : "charmander", moving: false, walkPhase: 0, digTimer: 0, digCharge: 0, dashCd: 0, dashTime: 0, hitFlash: 0, koTimer: 0, emote: "", emoteTimer: 0 };
    allies = [];
    hordeWave = 1;
    bot = { x: 340, y: 120, fx: -1, hp: 100, maxHp: 100, specie: selectedStarterHero === "squirtle" ? "charmander" : "squirtle", cd: 0, t: 0, walkPhase: 0, hitFlash: 0, koTimer: 0 };
    boss = { active: false, peaceful: false, x: 710, y: 290, fx: -1, hp: 600, maxHp: 600, scale: 1, specie: "charmander", mid: "charmeleon", evo: "charizard", jumpY: 0, moving: false, walkPhase: 0, digTimer: 0, seekingMushroom: false, seekingFlower: false, powerTimer: 0, hitFlash: 0, atkCd: 90, phase: 1, emote: "", emoteTimer: 0 };
    pet = { active: false, x: 730, y: 330, fx: -1, runningHome: false, walkPhase: 0 };
    projs = []; particles = []; shockwaves = []; floatingTexts = []; groundItems = []; telegraphs = []; footprints = []; afterimages = []; confetti = [];
    evoPillar = null; winSummary = null; combo = 0; comboTimer = 0; paused = false;
    if (pauseBtn) pauseBtn.textContent = "⏸";
    if (superBtn) superBtn.disabled = true;
    if (shareBtn) shareBtn.hidden = true;
    setStatus("Tip: Walk to the Red Mound & Dig, or shoot the Minicasa!", "Tip: ¡Ve al Montículo Rojo y Excava, o dispara a la Minicasa!");
  }

  function selectHero(sp) {
    selectedStarterHero = sp;
    player.specie = sp;
    document.querySelectorAll("#miniHeroPicker .tab-btn").forEach((x) => x.classList.toggle("active", x.getAttribute("data-hero") === sp));
    if (allHeroSelect && [...allHeroSelect.options].some((o) => o.value === sp)) allHeroSelect.value = sp;
    spawnParticles(player.x, player.y, ELEM_COL[HERO_ELEM[sp]] || "#facc15", 10, 2.5);
  }
  document.querySelectorAll("#miniHeroPicker .tab-btn").forEach((b) => {
    b.addEventListener("click", () => selectHero(b.getAttribute("data-hero") || "pikachu"));
  });
  allHeroSelect?.addEventListener("change", () => selectHero(allHeroSelect.value));

  addAllyBtn?.addEventListener("click", () => {
    if (allies.length >= 5) {
      setStatus("Max 5 phone allies active!", "¡Máximo 5 aliados móviles activos!");
      return;
    }
    const ax = 120 + Math.random() * 140;
    const ay = 85 + Math.random() * 240;
    allies.push({ x: ax, y: ay, fx: 1, hp: 100, specie: selectedStarterHero, t: Math.random() * 6, cd: 20, walkPhase: 0, digTimer: 0 });
    spawnShockwave(ax, ay, "#38bdf8", 48);
    spawnParticles(ax, ay, "#38bdf8", 14, 2.8);
    spawnText(ax, ay - 32, "📱 SUMMON!", "#7dd3fc");
    playSfx("dig");
    if (allies.length >= 5) unlockAch("squad5");
    setStatus(`📱 Summoned ${selectedStarterHero.toUpperCase()} ally (${allies.length}/5)!`, `📱 ¡Invocado ${selectedStarterHero.toUpperCase()} desde móvil (${allies.length}/5)!`);
  });

  wakeBossBtn?.addEventListener("click", () => { arenaActive = true; wakeBossNow(false); });
  diffBtn?.addEventListener("click", () => {
    const order = ["easy", "normal", "legend"];
    difficulty = order[(order.indexOf(difficulty) + 1) % order.length];
    diffBtn.textContent = difficulty === "easy" ? "🌱 Easy" : difficulty === "normal" ? "⭐ Normal" : "🔥 Legend";
  });
  waveBtn?.addEventListener("click", () => {
    hordeMode = !hordeMode;
    waveBtn.textContent = hordeMode ? `🌊 Horde W${hordeWave}` : "👹 Boss";
    if (hordeMode) { botEnabled = true; if (modeBtn) modeBtn.textContent = "🤖 Bot: ON"; }
  });
  p2Btn?.addEventListener("click", () => {
    twoPlayer = !twoPlayer;
    p2Btn.textContent = twoPlayer ? "👥 2P: ON (Arrows)" : "👥 2P: OFF";
    setStatus(twoPlayer ? "P1: WASD+Space | P2: Arrows+Enter" : "P1: WASD or Arrows + Space", twoPlayer ? "J1: WASD+Espacio | J2: Flechas+Enter" : "J1: WASD o Flechas + Espacio");
  });
  soundBtn?.addEventListener("click", () => {
    audioMode = (audioMode + 1) % 3;
    localStorage.setItem("wpk_audio_mode", String(audioMode));
    sfxEnabled = audioMode > 0;
    syncAudioBtn();
    if (sfxEnabled) playSfx("dig");
  });
  modeBtn?.addEventListener("click", () => {
    botEnabled = !botEnabled;
    modeBtn.textContent = botEnabled ? "🤖 Bot: ON" : "🤖 Bot: OFF";
  });
  wallpaperBtn?.addEventListener("click", () => {
    autoSwapOS = false;
    prevOS = OS_LIST[osIdx];
    osIdx = (osIdx + 1) % OS_LIST.length;
    osFade = 0;
    const os = OS_LIST[osIdx];
    wallpaperBtn.textContent = os === "ubuntu" ? "🐧 Ubuntu" : os === "windows" ? "🪟 Windows" : "🍎 macOS";
  });
  pauseBtn?.addEventListener("click", () => {
    paused = !paused;
    pauseBtn.textContent = paused ? "▶" : "⏸";
  });
  fsBtn?.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else wrapEl?.requestFullscreen?.().catch(() => {});
  });
  tourBtn?.addEventListener("click", () => {
    if (tourStep > 0) {
      tourStep = 0;
      tourBtn.textContent = currentLang === "en" ? "🎯 Show Guide" : "🎯 Ver Guía";
    } else {
      tourStep = 1;
      tourBtn.textContent = currentLang === "en" ? "🎯 Skip Guide" : "🎯 Saltar Guía";
    }
  });
  tapMoveBtn?.addEventListener("click", () => {
    tapToMove = !tapToMove;
    tapTarget = null;
    tapMoveBtn.textContent = tapToMove
      ? (currentLang === "en" ? "🖱️ Tap-Move: ON" : "🖱️ Clic-Mover: ON")
      : (currentLang === "en" ? "🖱️ Tap-Move: OFF" : "🖱️ Clic-Mover: OFF");
  });
  shareBtn?.addEventListener("click", async () => {
    const shareMsg = lastWinText || "🏆 wPokemon Kids Arena: https://wpokemon-kids.wisrovi.dev/#playable-arena";
    if (navigator.share) {
      try { await navigator.share({ title: "wPokemon Kids Arena", text: shareMsg, url: "https://wpokemon-kids.wisrovi.dev/#playable-arena" }); return; } catch {}
    }
    try { await navigator.clipboard.writeText(shareMsg); setStatus("📋 Challenge copied!", "📋 ¡Reto copiado!"); } catch {}
  });

  function nearestMound(actor) {
    for (const m of getMounds()) {
      if (m.kind !== "boss_evo" && m.cd <= 0 && Math.hypot(actor.x - m.x, actor.y - m.y) < 42) return m;
    }
    return null;
  }

  function applyGroundItem(actor, item, isMainP1 = true) {
    if (item.kind === "red") {
      const chain = STARTER_CHAINS[actor.specie] || STARTER_CHAINS[selectedStarterHero] || ["pikachu", "raichu"];
      actor.specie = chain[chain.length - 1];
      evoCount++;
      if (tourStep === 1) tourStep = 2;
      evoPillar = { x: actor.x, y: actor.y, life: 36, maxLife: 36, col: "#facc15" };
      shake = 6;
      spawnShockwave(actor.x, actor.y, "#ef4444", 76);
      spawnParticles(actor.x, actor.y, "#facc15", 22, 4.2);
      spawnText(actor.x, actor.y - 46, `💎 ${actor.specie.toUpperCase()}!`, "#f87171");
      setEmote(actor, "⚡", 50);
      playSfx("evolve");
      unlockAch("evo");
      setStatus(`💎 EVOLVED into ${actor.specie.toUpperCase()}!`, `💎 ¡EVOLUCIONÓ a ${actor.specie.toUpperCase()}!`);
    } else if (item.kind === "green") {
      actor.hp = Math.min(100, actor.hp + 45);
      actor.hearts = Math.min(3, (actor.hearts || 3) + 1);
      spawnParticles(actor.x, actor.y, "#22c55e", 14, 3);
      spawnText(actor.x, actor.y - 42, "❤️ +45 HP", "#4ade80");
      setEmote(actor, "❤️", 45);
      playSfx("dig");
      setStatus("❤️ Collected Heal Herb!", "❤️ ¡Hierba Curativa recogida!");
    } else {
      actor.rage = Math.min(100, actor.rage + 60);
      spawnParticles(actor.x, actor.y, "#f59e0b", 14, 3);
      spawnText(actor.x, actor.y - 42, "⚡ +60% FURY", "#fbbf24");
      setEmote(actor, "⚡", 45);
      playSfx("dig");
      setStatus("⚡ Collected Fury Shard!", "⚡ ¡Cristal de Furia recogido!");
    }
    if (isMainP1 && superBtn) superBtn.disabled = actor.rage < 100;
  }

  function digMound(actor, m, isMainP1 = true) {
    const rawM = moundOffsets.find((o) => o.kind === m.kind);
    if (rawM) rawM.cd = 160;
    actor.digTimer = 22;
    actor.digCharge = 0;
    spawnParticles(m.x, m.y, "#92400e", 10, 3.6);
    spawnParticles(m.x, m.y, "#b45309", 8, 2.8);
    playSfx("dig");
    groundItems.push({
      x: m.x, y: m.y - 4,
      vx: (actor.x - m.x) * 0.04, vy: -3.2, z: 0, vz: 4.5,
      kind: m.kind, col: m.col, life: 360, ownerP1: isMainP1
    });
  }

  function triggerDash(actor) {
    if (actor.dashCd > 0 || actor.koTimer > 0) return;
    actor.dashCd = 45;
    actor.dashTime = 10;
    actor.invuln = Math.max(actor.invuln, 14);
    playSfx("shoot");
    spawnParticles(actor.x, actor.y + 12, "#7dd3fc", 8, 2.4);
  }

  function doActionFor(actor, isSuper = false, isMainP1 = true) {
    if (paused || actor.koTimer > 0) return;
    if (isSuper && actor.rage < 100) return;
    const elem = HERO_ELEM[actor.specie] || "electric";
    const col = isSuper ? "#facc15" : (ELEM_COL[elem] || "#38bdf8");
    if (!isSuper) {
      const m = nearestMound(actor);
      if (m) { digMound(actor, m, isMainP1); return; }
      playSfx("shoot");
      projs.push({
        owner: isMainP1 ? "p" : "p2", elem,
        x: actor.x + actor.fx * 24, y: actor.y + actor.fy * 24,
        vx: actor.fx * 7.8, vy: actor.fy * 7.8,
        r: 7, dmg: 30, col, isSuper: false, t: 0
      });
    } else {
      actor.rage = 0;
      if (isMainP1 && superBtn) superBtn.disabled = true;
      shake = 8;
      hitstop = 3;
      spawnShockwave(actor.x, actor.y, col, 86);
      playSfx("super");
      const angles = elem === "fire" || elem === "water" ? [-0.28, 0, 0.28] : elem === "grass" ? [-0.4, -0.15, 0.15, 0.4] : [0];
      const baseAng = Math.atan2(actor.fy, actor.fx);
      for (const off of angles) {
        const a = baseAng + off;
        projs.push({
          owner: isMainP1 ? "p" : "p2", elem,
          x: actor.x + Math.cos(a) * 24, y: actor.y + Math.sin(a) * 24,
          vx: Math.cos(a) * 10, vy: Math.sin(a) * 10,
          r: angles.length > 1 ? 10 : 15, dmg: angles.length > 1 ? 45 : 95, col, isSuper: true, t: 0
        });
      }
    }
  }

  function hurtPlayer(pl, dmg, kx = 0, ky = 0) {
    if (pl.invuln > 0 || pl.koTimer > 0) return;
    pl.hp = Math.max(0, pl.hp - dmg);
    pl.hitFlash = 7;
    pl.invuln = 28;
    pl.x = Math.max(32, Math.min(W - 32, pl.x + kx));
    pl.y = Math.max(46, Math.min(H - 32, pl.y + ky));
    tookDamage = true;
    setEmote(pl, "❗", 35);
    spawnText(pl.x, pl.y - 34, `-${dmg}`, "#ef4444");
    if (pl.hp <= 0) {
      pl.hearts = Math.max(0, pl.hearts - 1);
      if (pl.hearts > 0) {
        pl.hp = 100;
        spawnText(pl.x, pl.y - 52, `💔 ${pl.hearts}♥`, "#fca5a5");
      } else {
        pl.koTimer = 90;
        setEmote(pl, "😴", 85);
        spawnText(pl.x, pl.y - 52, "💫 KO!", "#f87171");
      }
    }
  }

  function canvasCoords(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H };
  }
  function onPointerDown(clientX, clientY) {
    arenaActive = true;
    canvas.focus();
    const pos = canvasCoords(clientX, clientY);
    const os = OS_LIST[osIdx];
    if (os === "ubuntu" && pos.x < 46 && pos.y > 30) {
      dockBounce = Math.floor((pos.y - 44) / 42);
      dockBounceTimer = 24;
      playSfx("dig");
      return;
    }
    if (Math.hypot(pos.x - house.x, pos.y - house.y) < 52) {
      draggingHouse = true;
      dragMoved = false;
      canvas.style.cursor = "grabbing";
    } else if (boss.active && Math.hypot(pos.x - boss.x, pos.y - boss.y) < 52 * boss.scale) {
      boss.jumpY = 46;
      shake = 6;
      spawnShockwave(boss.x, boss.y, "#a855f7", 72);
      playSfx("super");
    } else if (tapToMove) {
      tapTarget = pos;
    }
  }
  function onPointerMove(clientX, clientY) {
    const pos = canvasCoords(clientX, clientY);
    house.hover = Math.hypot(pos.x - house.x, pos.y - house.y) < 52;
    if (!draggingHouse) {
      canvas.style.cursor = house.hover ? "grab" : "default";
      return;
    }
    house.x = Math.max(195, Math.min(815, pos.x));
    house.y = Math.max(105, Math.min(355, pos.y));
    dragMoved = true;
  }
  function onPointerUp() {
    if (draggingHouse && !dragMoved && house.sleeping) {
      wakeBossNow(true);
    }
    draggingHouse = false;
    canvas.style.cursor = house.hover ? "grab" : "default";
  }

  canvas.addEventListener("mousedown", (e) => onPointerDown(e.clientX, e.clientY));
  window.addEventListener("mousemove", (e) => onPointerMove(e.clientX, e.clientY));
  window.addEventListener("mouseup", onPointerUp);
  canvas.addEventListener("touchstart", (e) => { if (e.touches[0]) { e.preventDefault(); onPointerDown(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
  canvas.addEventListener("touchmove", (e) => { if (draggingHouse && e.touches[0]) { e.preventDefault(); onPointerMove(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
  window.addEventListener("touchend", onPointerUp);

  if (joyEl && joyKnob) {
    let joyActive = false;
    const updateJoy = (cx, cy) => {
      const r = joyEl.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2);
      const dy = cy - (r.top + r.height / 2);
      const maxR = 22;
      const d = Math.hypot(dx, dy) || 1;
      const cl = Math.min(maxR, d);
      const nx = (dx / d) * (cl / maxR);
      const ny = (dy / d) * (cl / maxR);
      joyVec = { x: nx, y: ny };
      joyKnob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
    };
    const endJoy = () => { joyActive = false; joyVec = { x: 0, y: 0 }; joyKnob.style.transform = "translate(0px, 0px)"; };
    joyEl.addEventListener("pointerdown", (e) => { arenaActive = true; joyActive = true; joyEl.setPointerCapture?.(e.pointerId); updateJoy(e.clientX, e.clientY); });
    joyEl.addEventListener("pointermove", (e) => { if (joyActive) updateJoy(e.clientX, e.clientY); });
    joyEl.addEventListener("pointerup", endJoy);
    joyEl.addEventListener("pointercancel", endJoy);
  }

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    const isNav = ["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k) || e.code === "Space";
    if ((arenaActive || document.activeElement === canvas) && isNav) e.preventDefault();
    if ((k === "p" || e.key === "Escape") && arenaActive) { paused = !paused; if (pauseBtn) pauseBtn.textContent = paused ? "▶" : "⏸"; }
    if (!arenaActive && document.activeElement !== canvas) return;
    if (e.code === "Space") doActionFor(player, false, true);
    if (k === "e") { const m = nearestMound(player); if (m) digMound(player, m, true); }
    if (k === "q") doActionFor(player, true, true);
    if (k === "c" || (e.key === "Shift" && !twoPlayer)) triggerDash(player);
    if (twoPlayer && e.code === "Enter") { e.preventDefault(); doActionFor(player2, false, false); }
    if (twoPlayer && e.key === "Shift") doActionFor(player2, true, false);
  });
  window.addEventListener("keyup", (e) => { keys[e.key.toLowerCase()] = false; });

  document.querySelectorAll(".pad-btn[data-dir]").forEach((b) => {
    const dir = b.getAttribute("data-dir");
    const on = () => { arenaActive = true; keys["pad_" + dir] = true; };
    const off = () => { keys["pad_" + dir] = false; };
    b.addEventListener("mousedown", on); b.addEventListener("mouseup", off); b.addEventListener("mouseleave", off);
    b.addEventListener("touchstart", (e) => { e.preventDefault(); on(); }); b.addEventListener("touchend", off);
  });

  attackBtn?.addEventListener("click", () => { arenaActive = true; doActionFor(player, false, true); });
  dashBtn?.addEventListener("click", () => { arenaActive = true; triggerDash(player); });
  superBtn?.addEventListener("click", () => doActionFor(player, true, true));
  document.getElementById("miniResetBtn")?.addEventListener("click", resetArena);

  function drawSingleOS(osName, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (osName === "ubuntu") {
      const ug = ctx.createLinearGradient(0, 0, W, H);
      ug.addColorStop(0, "#2c001e"); ug.addColorStop(0.48, "#5e2750"); ug.addColorStop(0.85, "#b83b24"); ug.addColorStop(1, "#e95420");
      ctx.fillStyle = ug; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.045)";
      ctx.beginPath(); ctx.moveTo(W * 0.25, H); ctx.bezierCurveTo(W * 0.45, H * 0.55, W * 0.72, H * 0.45, W, H * 0.18); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(233, 84, 32, 0.16)"; ctx.beginPath(); ctx.arc(W * 0.68, H * 0.48, 175, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = editorFlash > 0 ? "rgba(56, 189, 248, 0.18)" : "rgba(15, 10, 22, 0.42)";
      drawRoundRect(74, 48, 260, 150, 10); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.stroke();
      ctx.fillStyle = "rgba(148, 163, 184, 0.45)"; ctx.font = "10px monospace";
      ctx.fillText("$ wpokemon-kids-arena --overlay", 88, 72);
      ctx.fillText("[LAN] UDP :47850 • WS :47851 READY", 88, 90);
      ctx.fillStyle = "rgba(15, 10, 18, 0.82)"; ctx.fillRect(0, 0, W, 22);
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`Ubuntu Desktop • ${nowTime} • wPokemon Overlay`, W / 2, 14); ctx.textAlign = "left";
      ctx.fillStyle = "rgba(18, 10, 22, 0.75)"; drawRoundRect(6, 30, 38, H - 42, 12); ctx.fill();
      ["#e95420", "#38bdf8", "#22c55e", "#facc15", "#a855f7"].forEach((c, idx) => {
        const bounceX = dockBounce === idx && dockBounceTimer > 0 ? Math.sin(dockBounceTimer * 0.5) * 6 : 0;
        ctx.fillStyle = c; drawRoundRect(13 + bounceX, 44 + idx * 42, 24, 24, 6); ctx.fill();
      });
    } else if (osName === "windows") {
      const wg = ctx.createRadialGradient(W * 0.5, H * 0.46, 30, W * 0.5, H * 0.5, 560);
      wg.addColorStop(0, "#1d6fd8"); wg.addColorStop(0.55, "#0b3570"); wg.addColorStop(1, "#031126");
      ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
      [{ rx: W * 0.48, ry: H * 0.48, radX: 170, radY: 95, rot: -0.35, col: "rgba(56, 189, 248, 0.24)" },
       { rx: W * 0.54, ry: H * 0.44, radX: 155, radY: 85, rot: 0.45, col: "rgba(96, 165, 250, 0.26)" },
       { rx: W * 0.49, ry: H * 0.52, radX: 130, radY: 75, rot: 0.1, col: "rgba(147, 197, 253, 0.2)" }].forEach((pt) => {
        ctx.save(); ctx.translate(pt.rx, pt.ry); ctx.rotate(pt.rot); ctx.fillStyle = pt.col;
        ctx.beginPath(); ctx.ellipse(0, 0, pt.radX, pt.radY, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      });
      ["This PC", "wPokemon", "Games"].forEach((lbl, idx) => {
        ctx.fillStyle = idx === 1 ? "#facc15" : "#60a5fa"; drawRoundRect(18, 42 + idx * 54, 24, 22, 5); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "9px sans-serif"; ctx.fillText(lbl, 14, 74 + idx * 54);
      });
      ctx.fillStyle = "rgba(10, 18, 34, 0.8)"; ctx.fillRect(0, H - 30, W, 30);
      ["#38bdf8", "#94a3b8", "#facc15", "#22c55e", "#a855f7"].forEach((c, idx) => {
        ctx.fillStyle = c; drawRoundRect(W / 2 - 66 + idx * 28, H - 23, 16, 16, 4); ctx.fill();
      });
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "right";
      ctx.fillText(`Windows 11 • ${nowTime}`, W - 14, H - 11); ctx.textAlign = "left";
    } else {
      const mg = ctx.createLinearGradient(0, 0, W, H);
      mg.addColorStop(0, "#dbeafe"); mg.addColorStop(0.5, "#fce7f3"); mg.addColorStop(1, "#fef3c7");
      ctx.fillStyle = mg; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(255,255,255,0.68)"; ctx.fillRect(0, 0, W, 22);
      ctx.fillStyle = "#0f172a"; ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`macOS Light Desktop • ${nowTime}`, W / 2, 14); ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255,255,255,0.65)"; drawRoundRect(W / 2 - 110, H - 34, 220, 28, 12); ctx.fill();
      ["#3b82f6", "#22c55e", "#facc15", "#ef4444", "#a855f7"].forEach((c, idx) => {
        ctx.fillStyle = c; drawRoundRect(W / 2 - 86 + idx * 38, H - 29, 18, 18, 5); ctx.fill();
      });
    }
    ctx.restore();
  }

  function drawDesktopWallpaper() {
    if (osFade < 1) {
      drawSingleOS(prevOS, 1);
      osFade = Math.min(1, osFade + 0.04);
      drawSingleOS(OS_LIST[osIdx], osFade);
    } else {
      drawSingleOS(OS_LIST[osIdx], 1);
    }
  }

  function drawMinicasa() {
    const hx = house.x, hy = house.y;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath(); ctx.ellipse(hx, hy + 26, 48, 13, 0, 0, Math.PI * 2); ctx.fill();

    if (house.hover || draggingHouse) {
      ctx.strokeStyle = "rgba(250, 204, 21, 0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(hx, hy + 26, 54, 16, 0, 0, Math.PI * 2); ctx.stroke();
    }

    ctx.fillStyle = "#991b1b"; drawRoundRect(hx + 16, hy - 54, 12, 24, 3); ctx.fill();
    if ((house.sleeping || boss.active) && frame % 16 === 0) {
      smokePuffs.push({ x: hx + 22, y: hy - 58, r: 4, alpha: 0.75, enraged: boss.active && !boss.peaceful });
    }
    smokePuffs = smokePuffs.filter((s) => {
      s.y -= 0.75; s.x += Math.sin(frame * 0.05 + s.y * 0.1) * 0.25; s.r += 0.12; s.alpha -= 0.012;
      if (s.alpha <= 0) return false;
      ctx.fillStyle = s.enraged ? `rgba(248, 113, 113, ${s.alpha.toFixed(2)})` : `rgba(203, 213, 225, ${s.alpha.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      return true;
    });

    const wallGrad = ctx.createLinearGradient(hx - 38, hy - 20, hx + 38, hy + 24);
    wallGrad.addColorStop(0, "#fef3c7"); wallGrad.addColorStop(1, "#fde68a");
    ctx.fillStyle = wallGrad; drawRoundRect(hx - 38, hy - 20, 76, 44, 6); ctx.fill();
    ctx.strokeStyle = "#b45309"; ctx.lineWidth = 2; ctx.stroke();

    ctx.fillStyle = "#78350f"; drawRoundRect(hx - 9, hy - 1, 18, 25, 4); ctx.fill();
    ctx.fillStyle = "#facc15"; ctx.beginPath(); ctx.arc(hx + 4, hy + 12, 2, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = house.sleeping ? "#1e3a8a" : "#fde047";
    drawRoundRect(hx - 30, hy - 6, 14, 14, 3); ctx.fill();
    drawRoundRect(hx + 16, hy - 6, 14, 14, 3); ctx.fill();

    ctx.beginPath(); ctx.moveTo(hx - 48, hy - 18); ctx.lineTo(hx, hy - 56); ctx.lineTo(hx + 48, hy - 18); ctx.closePath();
    const roofGrad = ctx.createLinearGradient(hx, hy - 56, hx, hy - 18);
    roofGrad.addColorStop(0, "#ef4444"); roofGrad.addColorStop(1, "#991b1b");
    ctx.fillStyle = roofGrad; ctx.fill();
    ctx.strokeStyle = "#fca5a5"; ctx.lineWidth = 1.5; ctx.stroke();

    ctx.fillStyle = "#1e293b"; ctx.beginPath(); ctx.arc(hx, hy - 31, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#facc15"; ctx.font = "900 11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("W", hx, hy - 27);

    ctx.fillStyle = "#475569"; ctx.fillRect(hx + 46, hy + 10, 3, 15);
    ctx.fillStyle = "#0f172a"; drawRoundRect(hx + 34, hy + 1, 28, 12, 3); ctx.fill();
    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#38bdf8"; ctx.font = "bold 7px sans-serif"; ctx.fillText("wKids", hx + 48, hy + 9.5); ctx.textAlign = "left";

    if (house.sleeping) {
      ctx.fillStyle = "#93c5fd"; ctx.font = "bold 12px sans-serif";
      ctx.fillText("Zzz", hx + 28, hy - 58 + Math.sin(frame * 0.08) * 4);
    }
  }

  function drawMound(m, isNear, digPct = 0) {
    const ready = m.cd <= 0;
    const aura = ctx.createRadialGradient(m.x, m.y, 2, m.x, m.y, 24);
    aura.addColorStop(0, ready ? m.glow : "rgba(100,116,139,0.2)");
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(m.x, m.y, 24, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "#3f2212"; ctx.beginPath(); ctx.ellipse(m.x, m.y + 4, 17, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#6b3e26"; ctx.beginPath(); ctx.ellipse(m.x, m.y + 1, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();

    if (ready) {
      ctx.fillStyle = m.col;
      ctx.beginPath(); ctx.arc(m.x, m.y - 2 + Math.sin(frame * 0.1 + m.x) * 1.5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = isNear ? 2 : 1; ctx.stroke();
    } else {
      ctx.strokeStyle = "rgba(148, 163, 184, 0.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(m.x, m.y + 1, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - m.cd / 160)); ctx.stroke();
    }

    if (isNear && ready) {
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(m.x, m.y + 2, 22, 13, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText("⛏ [E]", m.x, m.y - 26); ctx.textAlign = "left";
      if (digPct > 0) {
        ctx.strokeStyle = "#4ade80"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(m.x, m.y - 16, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * digPct); ctx.stroke();
      }
    }
  }

  function drawSpriteEntity(img, x, y, size, fx, walkPhase = 0, isMoving = false, digTimer = 0, hitFlash = 0, ringCol = null, emote = "") {
    let lift = 0, rot = 0, sx = 1, sy = 1;
    if (digTimer > 0) {
      lift = Math.abs(Math.sin(digTimer * 0.75)) * 6;
      rot = Math.sin(digTimer * 1.1) * 0.28; sx = 1.07; sy = 0.93;
    } else if (isMoving) {
      lift = Math.abs(Math.sin(walkPhase)) * 7.5;
      rot = Math.sin(walkPhase) * 0.13;
      const stride = Math.cos(walkPhase * 2) * 0.06;
      sx = 1 + stride; sy = 1 - stride;
    } else {
      const breathe = Math.sin(walkPhase) * 0.03;
      sy = 1 + breathe; sx = 1 - breathe * 0.6;
    }
    const shadowScale = Math.max(0.7, 1 - lift * 0.03);
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    ctx.beginPath(); ctx.ellipse(x, y + size * 0.42, size * 0.36 * shadowScale, size * 0.13 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();
    if (ringCol) {
      ctx.strokeStyle = ringCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, y + size * 0.38, size * 0.42, size * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (!img?.complete) return;
    ctx.save();
    ctx.translate(x, y - lift);
    if (fx < 0) ctx.scale(-1, 1);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
    if (hitFlash > 0) ctx.filter = "brightness(3) contrast(1.5)";
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
    if (emote) {
      ctx.font = "14px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(emote, x, y - size * 0.68 - lift);
      ctx.textAlign = "left";
    }
  }

  function drawBar(x, y, w, h, pct, col) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    drawRoundRect(x, y, w, h, h / 2); ctx.fill();
    if (pct > 0) {
      ctx.fillStyle = col;
      drawRoundRect(x, y, Math.max(h, w * pct), h, h / 2); ctx.fill();
    }
  }

  function pollGamepad() {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = gps && gps[0];
    if (!gp) return null;
    const ax = Math.abs(gp.axes[0] || 0) > 0.25 ? gp.axes[0] : 0;
    const ay = Math.abs(gp.axes[1] || 0) > 0.25 ? gp.axes[1] : 0;
    if (gp.buttons[0]?.pressed && frame % 12 === 0) doActionFor(player, false, true);
    if (gp.buttons[1]?.pressed && frame % 15 === 0) triggerDash(player);
    if (gp.buttons[3]?.pressed) doActionFor(player, true, true);
    return { ax, ay };
  }

  function loop() {
    frame++;
    if (frame % 14 === 0) tickChiptune();

    if (hitstop > 0) { hitstop--; requestAnimationFrame(loop); return; }
    if (paused) {
      drawDesktopWallpaper();
      drawMinicasa();
      ctx.fillStyle = "rgba(2, 6, 23, 0.65)"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#facc15"; ctx.font = "900 28px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(currentLang === "en" ? "⏸ PAUSED — Press P or Esc" : "⏸ PAUSA — Pulsa P o Esc", W / 2, H / 2);
      ctx.textAlign = "left";
      requestAnimationFrame(loop);
      return;
    }

    if (dockBounceTimer > 0) dockBounceTimer--;
    if (editorFlash > 0) editorFlash--;
    if (comboTimer > 0) { comboTimer--; if (comboTimer === 0) combo = 0; }
    for (const o of moundOffsets) { if (o.cd > 0) o.cd--; }

    const updateActor = (pl, dx, dy, isMainP1) => {
      if (pl.invuln > 0) pl.invuln--;
      if (pl.dashCd > 0) pl.dashCd--;
      if (pl.hitFlash > 0) pl.hitFlash--;
      if (pl.emoteTimer > 0) { pl.emoteTimer--; if (pl.emoteTimer === 0) pl.emote = ""; }
      if (pl.digTimer > 0) pl.digTimer--;
      if (pl.koTimer > 0) {
        pl.koTimer--;
        if (pl.koTimer === 0) { pl.hearts = 3; pl.hp = 100; pl.invuln = 40; }
        return;
      }
      if (pl.dashTime > 0) {
        pl.dashTime--;
        afterimages.push({ img: spriteImgs[pl.specie], x: pl.x, y: pl.y, fx: pl.fx, life: 10 });
        pl.x = Math.max(32, Math.min(W - 32, pl.x + pl.fx * 9));
        pl.y = Math.max(46, Math.min(H - 32, pl.y + pl.fy * 9));
        return;
      }
      pl.moving = Math.abs(dx) > 0.05 || Math.abs(dy) > 0.05;
      if (pl.moving) {
        const m = Math.hypot(dx, dy) || 1;
        pl.fx = dx / m; pl.fy = dy / m;
        pl.x = Math.max(32, Math.min(W - 32, pl.x + pl.fx * 4.2));
        pl.y = Math.max(46, Math.min(H - 32, pl.y + pl.fy * 4.2));
        pl.walkPhase += 0.34; pl.digCharge = 0;
        if (frame % 7 === 0) {
          footprints.push({ x: pl.x, y: pl.y + 20, life: 40 });
          particles.push({ x: pl.x - pl.fx * 10, y: pl.y + 20, vx: -pl.fx * 0.6, vy: -0.4, r: 2.6, col: "rgba(203,213,225,0.45)", life: 14, maxLife: 14 });
        }
      } else {
        pl.walkPhase += 0.08;
        const nmAuto = nearestMound(pl);
        if (nmAuto) {
          pl.digCharge++;
          if (pl.digCharge % 6 === 0) particles.push({ x: nmAuto.x + (Math.random() - 0.5) * 14, y: nmAuto.y, vx: (Math.random() - 0.5) * 1.4, vy: -1.6, r: 2.2, col: "#92400e", life: 14, maxLife: 14 });
          if (pl.digCharge >= 22) digMound(pl, nmAuto, isMainP1);
        } else { pl.digCharge = 0; }
      }
    };

    let dx = joyVec.x, dy = joyVec.y;
    if (keys["a"] || keys["pad_left"] || (!twoPlayer && keys["arrowleft"])) dx -= 1;
    if (keys["d"] || keys["pad_right"] || (!twoPlayer && keys["arrowright"])) dx += 1;
    if (keys["w"] || keys["pad_up"] || (!twoPlayer && keys["arrowup"])) dy -= 1;
    if (keys["s"] || keys["pad_down"] || (!twoPlayer && keys["arrowdown"])) dy += 1;
    const gp = pollGamepad();
    if (gp) { dx += gp.ax; dy += gp.ay; }
    if (tapToMove && tapTarget && Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
      const tdx = tapTarget.x - player.x, tdy = tapTarget.y - player.y;
      if (Math.hypot(tdx, tdy) > 10) { dx = tdx; dy = tdy; } else tapTarget = null;
    } else if (Math.abs(dx) > 0.1 || Math.abs(dy) > 0.1) tapTarget = null;
    updateActor(player, dx, dy, true);

    if (attackBtn) {
      const nm = nearestMound(player);
      attackBtn.textContent = nm
        ? (nm.kind === "red" ? (currentLang === "en" ? "⛏ Evolve!" : "⛏ ¡Evolucionar!") : nm.kind === "green" ? (currentLang === "en" ? "⛏ Heal!" : "⛏ ¡Curar!") : (currentLang === "en" ? "⛏ Fury!" : "⛏ ¡Furia!"))
        : (currentLang === "en" ? "⚔️ Attack" : "⚔️ Atacar");
    }

    if (twoPlayer) {
      let dx2 = 0, dy2 = 0;
      if (keys["arrowleft"]) dx2 -= 1; if (keys["arrowright"]) dx2 += 1;
      if (keys["arrowup"]) dy2 -= 1; if (keys["arrowdown"]) dy2 += 1;
      updateActor(player2, dx2, dy2, false);
    }

    for (const al of allies) {
      al.t += 0.04; al.walkPhase = (al.walkPhase || 0) + 0.28;
      if (al.digTimer > 0) al.digTimer--;
      let tx = boss.active ? boss.x : bot.x, ty = boss.active ? boss.y : bot.y;
      const danger = telegraphs.find((tg) => Math.hypot(al.x - tg.x, al.y - tg.y) < tg.r + 16);
      if (danger) {
        const ax = al.x - danger.x, ay = al.y - danger.y, ad = Math.hypot(ax, ay) || 1;
        al.x += (ax / ad) * 3.1; al.y += (ay / ad) * 3.1; al.fx = ax >= 0 ? 1 : -1;
      } else if (al.hp < 50 && getMounds()[1].cd <= 0) {
        const gm = getMounds()[1]; const gx = gm.x - al.x, gy = gm.y - al.y, gd = Math.hypot(gx, gy) || 1;
        if (gd > 24) { al.x += (gx / gd) * 2.2; al.y += (gy / gd) * 2.2; al.fx = gx >= 0 ? 1 : -1; }
        else { al.hp = 100; al.digTimer = 18; moundOffsets[1].cd = 160; spawnParticles(gm.x, gm.y, "#22c55e", 10, 2.5); }
      } else {
        const vx = Math.cos(al.t) * 1.8; al.fx = vx >= 0 ? 1 : -1;
        al.x = Math.max(36, Math.min(W - 36, al.x + vx));
        al.y = Math.max(48, Math.min(H - 35, al.y + Math.sin(al.t * 1.2) * 1.5));
      }
      al.cd--;
      if (al.cd <= 0 && (boss.active && !boss.peaceful || botEnabled)) {
        al.cd = 45;
        const ax = tx - al.x, ay = ty - al.y, ad = Math.hypot(ax, ay) || 1;
        const el = HERO_ELEM[al.specie] || "electric";
        projs.push({ owner: "p", elem: el, x: al.x, y: al.y, vx: (ax / ad) * 6.8, vy: (ay / ad) * 6.8, r: 6.5, dmg: 18, col: ELEM_COL[el] || "#22c55e", t: 0 });
      }
    }

    if (botEnabled && bot.hp > 0) {
      bot.t += 0.03; bot.walkPhase += 0.26;
      if (bot.hitFlash > 0) bot.hitFlash--;
      const targetX = boss.active && !boss.peaceful ? boss.x : player.x;
      const targetY = boss.active && !boss.peaceful ? boss.y : player.y;
      const bvx = Math.cos(bot.t) * 1.5; bot.fx = bvx >= 0 ? 1 : -1;
      bot.x = Math.max(40, Math.min(W - 50, bot.x + bvx));
      bot.y = Math.max(52, Math.min(H - 38, bot.y + Math.sin(bot.t * 1.3) * 1.3));
      bot.cd--;
      if (bot.cd <= 0) {
        bot.cd = Math.max(35, 68 - hordeWave * 5);
        const bx = targetX - bot.x, by = targetY - bot.y, bd = Math.hypot(bx, by) || 1;
        projs.push({ owner: "bot", elem: "water", x: bot.x, y: bot.y, vx: (bx / bd) * 5.6, vy: (by / bd) * 5.6, r: 6.5, dmg: 12, col: "#f97316", t: 0 });
      }
    }

    ctx.save();
    if (shake > 0.2) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake *= 0.85; } else shake = 0;

    if (autoSwapOS && frame % 900 === 0 && frame > 0) {
      prevOS = OS_LIST[osIdx];
      osIdx = (osIdx + 1) % OS_LIST.length;
      osFade = 0;
      const os = OS_LIST[osIdx];
      if (wallpaperBtn) wallpaperBtn.textContent = os === "ubuntu" ? "🐧 Ubuntu" : os === "windows" ? "🪟 Windows" : "🍎 macOS";
    }
    drawDesktopWallpaper();

    footprints = footprints.filter((fp) => {
      fp.life--; if (fp.life <= 0) return false;
      ctx.fillStyle = `rgba(15, 23, 42, ${(fp.life / 80).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(fp.x, fp.y, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
      return true;
    });
    afterimages = afterimages.filter((af) => {
      af.life--; if (af.life <= 0 || !af.img?.complete) return false;
      ctx.save(); ctx.globalAlpha = af.life / 22; ctx.translate(af.x, af.y);
      if (af.fx < 0) ctx.scale(-1, 1); ctx.drawImage(af.img, -28, -28, 56, 56); ctx.restore();
      return true;
    });

    const nearM = nearestMound(player);
    for (const m of getMounds()) {
      drawMound(m, nearM?.kind === m.kind, nearM?.kind === m.kind ? Math.min(1, player.digCharge / 22) : 0);
    }
    drawMinicasa();

    groundItems = groundItems.filter((it) => {
      it.life--; if (it.life <= 0) return false;
      it.x += it.vx; it.y += it.vy; it.vx *= 0.92; it.vy *= 0.92;
      it.z += it.vz; it.vz -= 0.45; if (it.z < 0) { it.z = 0; it.vz = Math.abs(it.vz) * 0.45; }
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.beginPath(); ctx.ellipse(it.x, it.y + 8, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = "16px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(it.kind === "red" ? "💎" : it.kind === "green" ? "❤️" : "⚡", it.x, it.y + 4 - it.z);
      ctx.textAlign = "left";
      if (Math.hypot(player.x - it.x, player.y - it.y) < 32) { applyGroundItem(player, it, true); return false; }
      if (twoPlayer && Math.hypot(player2.x - it.x, player2.y - it.y) < 32) { applyGroundItem(player2, it, false); return false; }
      return true;
    });

    telegraphs = telegraphs.filter((tg) => {
      tg.life--;
      const pct = 1 - tg.life / tg.maxLife;
      ctx.strokeStyle = "rgba(239, 68, 68, 0.9)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(239, 68, 68, ${(0.12 + pct * 0.28).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(tg.x, tg.y, tg.r * pct, 0, Math.PI * 2); ctx.fill();
      if (tg.life <= 0) {
        shake = 8; spawnShockwave(tg.x, tg.y, "#ef4444", tg.r + 20);
        spawnParticles(tg.x, tg.y, "#92400e", 14, 4);
        if (Math.hypot(player.x - tg.x, player.y - tg.y) < tg.r) hurtPlayer(player, 24, (player.x - tg.x) * 0.4, (player.y - tg.y) * 0.4);
        if (twoPlayer && Math.hypot(player2.x - tg.x, player2.y - tg.y) < tg.r) hurtPlayer(player2, 24, 0, 0);
        return false;
      }
      return true;
    });

    projs = projs.filter((p) => {
      p.x += p.vx; p.y += p.vy; p.t++;
      if (p.x < 340 && p.y < 200 && p.owner !== "bot") editorFlash = 4;
      if (frame % 2 === 0) particles.push({ x: p.x, y: p.y, vx: -p.vx * 0.12, vy: -p.vy * 0.12, r: p.r * 0.55, col: p.col, life: 11, maxLife: 11 });
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.shadowColor = p.col; ctx.shadowBlur = p.isSuper ? 18 : 10;
      ctx.fillStyle = p.col;
      if (p.elem === "electric") {
        ctx.strokeStyle = p.col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x - p.vx, p.y - p.vy); ctx.lineTo(p.x + (Math.random() - 0.5) * 6, p.y + (Math.random() - 0.5) * 6); ctx.stroke();
      } else if (p.elem === "grass") {
        ctx.translate(p.x, p.y); ctx.rotate(p.t * 0.35);
        ctx.beginPath(); ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      if ((p.owner === "p" || p.owner === "p2") && house.sleeping && Math.hypot(p.x - house.x, p.y - house.y) < 46) {
        wakeBossNow(false); return false;
      }
      if (p.owner === "boss" || p.owner === "bot") {
        if (Math.hypot(p.x - player.x, p.y - player.y) < 26) { hurtPlayer(player, p.dmg, p.vx * 2, p.vy * 2); return false; }
        if (twoPlayer && Math.hypot(p.x - player2.x, p.y - player2.y) < 26) { hurtPlayer(player2, p.dmg, p.vx * 2, p.vy * 2); return false; }
      }
      if ((p.owner === "p" || p.owner === "p2") && botEnabled && !boss.active && bot.hp > 0 && Math.hypot(p.x - bot.x, p.y - bot.y) < 28) {
        bot.hp = Math.max(0, bot.hp - p.dmg); bot.hitFlash = 6;
        player.rage = Math.min(100, player.rage + 25);
        if (superBtn) superBtn.disabled = player.rage < 100;
        spawnParticles(bot.x, bot.y, p.col, 10, 3); spawnText(bot.x, bot.y - 32, `-${p.dmg}`, p.col);
        if (bot.hp <= 0) {
          spawnShockwave(bot.x, bot.y, "#f97316", 54);
          if (hordeMode) {
            hordeWave++;
            if (waveBtn) waveBtn.textContent = `🌊 Horde W${hordeWave}`;
            if (hordeWave >= 4) unlockAch("horde");
            setStatus(`🌊 Horde Wave ${hordeWave - 1} Cleared!`, `🌊 ¡Oleada ${hordeWave - 1} Superada!`);
          } else {
            setStatus("⭐⭐⭐ Bot KO! Respawning...", "⭐⭐⭐ ¡Bot derrotado! Reapareciendo...");
          }
          setTimeout(() => { bot.maxHp = 100 + (hordeWave - 1) * 40; bot.hp = bot.maxHp; }, 1600);
        }
        return false;
      }
      if ((p.owner === "p" || p.owner === "p2") && boss.active && Math.hypot(p.x - boss.x, p.y - boss.y) < 38 * boss.scale) {
        if (boss.peaceful) {
          boss.peaceful = false; pet.runningHome = true; bossStartMs = Date.now();
          setEmote(boss, "💢", 60); setStatus("💢 Boss got angry! Pet ran home!", "💢 ¡El Boss se enfadó! ¡Su mascota corrió a casa!");
        }
        const isCrit = Math.random() < 0.15;
        const dmg = Math.round(p.dmg * (isCrit ? 1.7 : 1));
        boss.hp = Math.max(0, boss.hp - dmg); boss.hitFlash = 6;
        totalDmgDealt += dmg; combo++; comboTimer = 95; maxCombo = Math.max(maxCombo, combo);
        spawnParticles(p.x, p.y, p.col, p.isSuper ? 18 : 9, p.isSuper ? 4.2 : 2.8);
        spawnText(boss.x + (Math.random() - 0.5) * 26, boss.y - 34 * boss.scale, isCrit ? `-${dmg} CRIT!` : `-${dmg}`, isCrit ? "#facc15" : p.col);
        if (p.isSuper || isCrit) { shake = 7; if (p.isSuper) hitstop = 2; }
        if (p.owner === "p") { player.rage = Math.min(100, player.rage + 24 + Math.min(15, combo * 2)); if (superBtn) superBtn.disabled = player.rage < 100; }
        if (boss.hp < boss.maxHp * 0.7 && boss.scale === 1 && !boss.seekingMushroom) {
          boss.seekingMushroom = true; boss.phase = 2;
          setStatus("🍄 Boss is running to dig the Giant Mushroom!", "🍄 ¡El Boss corre a excavar el Hongo Gigante!");
        }
        if (boss.hp < boss.maxHp * 0.35 && boss.phase === 2 && !boss.seekingFlower) {
          boss.seekingFlower = true; boss.phase = 3;
          setStatus("🌺 Boss is digging the Power Flower (30s)!", "🌺 ¡El Boss va a excavar la Flor de Poder (30s)!");
        }
        if (boss.hp <= 0) {
          const defeatedSpecie = boss.specie;
          boss.active = false; house.sleeping = true; tourStep = 0; shake = 12; hitstop = 4;
          spawnShockwave(boss.x, boss.y, "#facc15", 130); spawnParticles(boss.x, boss.y, "#facc15", 32, 5);
          for (let ci = 0; ci < 50; ci++) confetti.push({ x: boss.x, y: boss.y, vx: (Math.random() - 0.5) * 9, vy: -3 - Math.random() * 6, col: ["#facc15", "#38bdf8", "#22c55e", "#ef4444", "#a855f7"][ci % 5], life: 95 });
          playSfx("evolve");
          unlockAch("boss4x");
          if (!tookDamage) unlockAch("nodmg");
          const elapsedSec = Math.max(1, Math.round((Date.now() - (bossStartMs || Date.now())) / 1000));
          winSummary = { time: elapsedSec, dmg: totalDmgDealt, maxCombo, evoCount, boss: defeatedSpecie };
          lastWinText = currentLang === "en"
            ? `🏆 I defeated ${defeatedSpecie.toUpperCase()} Boss in ${elapsedSec}s in wPokemon Kids Arena! https://wpokemon-kids.wisrovi.dev/#playable-arena`
            : `🏆 ¡Vencí al Boss ${defeatedSpecie.toUpperCase()} en ${elapsedSec}s en wPokemon Kids Arena! https://wpokemon-kids.wisrovi.dev/#playable-arena`;
          if (shareBtn) shareBtn.hidden = false;
          setStatus(`⭐⭐⭐ YOU WIN in ${elapsedSec}s! Boss returned to Minicasa!`, `⭐⭐⭐ ¡GANASTE en ${elapsedSec}s! ¡El Boss volvió a dormir!`);
          const trainerName = (trainerInput?.value || localStorage.getItem("wpk_trainer_name") || "Hero").trim() || "Hero";
          submitBossScore(trainerName, player.specie, defeatedSpecie, elapsedSec);
        }
        return false;
      }
      return p.x > 0 && p.x < W && p.y > 0 && p.y < H;
    });

    if (pet.active) {
      pet.walkPhase += 0.3;
      const tx = pet.runningHome ? house.x : boss.x + 34;
      const ty = pet.runningHome ? house.y : boss.y + 22;
      const px = tx - pet.x, py = ty - pet.y, pd = Math.hypot(px, py) || 1;
      pet.fx = px >= 0 ? 1 : -1;
      if (pd > 12) { pet.x += (px / pd) * (pet.runningHome ? 4.2 : 1.5); pet.y += (py / pd) * (pet.runningHome ? 4.2 : 1.5); }
      else if (pet.runningHome) pet.active = false;
      drawSpriteEntity(spriteImgs["eevee"], pet.x, pet.y, 32, pet.fx, pet.walkPhase, pd > 12, 0, 0, null, pet.runningHome ? "❗" : "");
    }

    for (const al of allies) {
      drawSpriteEntity(spriteImgs[al.specie], al.x, al.y, 44, al.fx, al.walkPhase || frame * 0.25, true, al.digTimer, 0, "rgba(56,189,248,0.6)");
    }

    if (botEnabled && bot.hp > 0) {
      drawSpriteEntity(spriteImgs[bot.specie], bot.x, bot.y, 48, bot.fx, bot.walkPhase, true, 0, bot.hitFlash);
      drawBar(bot.x - 20, bot.y - 34, 40, 5, bot.hp / bot.maxHp, "#f97316");
    }

    if (boss.active) {
      if (boss.hitFlash > 0) boss.hitFlash--;
      if (boss.emoteTimer > 0) { boss.emoteTimer--; if (boss.emoteTimer === 0) boss.emote = ""; }
      if (boss.powerTimer > 0) boss.powerTimer--;
      if (boss.jumpY > 0) boss.jumpY = Math.max(0, boss.jumpY - 2.2);
      if (boss.digTimer > 0) {
        boss.digTimer--; boss.moving = false;
        if (boss.digTimer % 5 === 0) { spawnParticles(boss.x, boss.y + 18, "#92400e", 5, 3); spawnParticles(boss.x, boss.y + 16, "#a855f7", 4, 2.5); }
        if (boss.digTimer === 0 && boss.seekingMushroom) {
          boss.seekingMushroom = false; boss.scale = 2.6; boss.specie = boss.mid || boss.evo;
          shake = 10; spawnShockwave(boss.x, boss.y, "#a855f7", 110); spawnParticles(boss.x, boss.y, "#facc15", 24, 4.5);
          spawnText(boss.x, boss.y - 95, "🍄 4X GIANT!", "#c084fc"); playSfx("evolve");
        }
        if (boss.digTimer === 0 && boss.seekingFlower) {
          boss.seekingFlower = false; boss.specie = boss.evo || "charizard"; boss.powerTimer = 1800;
          shake = 10; spawnShockwave(boss.x, boss.y, "#ef4444", 120); spawnText(boss.x, boss.y - 95, "🌺 POWER FLOWER 30s!", "#f87171"); playSfx("evolve");
        }
      } else if (boss.seekingMushroom || boss.seekingFlower) {
        const bMound = getMounds()[3];
        const dxM = bMound.x - boss.x, dyM = bMound.y - boss.y, dM = Math.hypot(dxM, dyM) || 1;
        boss.fx = dxM >= 0 ? 1 : -1;
        if (dM > 26) { boss.moving = true; boss.walkPhase += 0.3; boss.x += (dxM / dM) * 2.3; boss.y += (dyM / dM) * 2.3; }
        else { boss.moving = false; boss.digTimer = 30; }
      } else if (boss.peaceful) {
        boss.walkPhase += 0.16; boss.moving = true;
        boss.x += Math.cos(frame * 0.015) * 0.9; boss.y += Math.sin(frame * 0.02) * 0.6;
        boss.fx = Math.cos(frame * 0.015) >= 0 ? 1 : -1;
      } else {
        const dxB = player.x - boss.x, dyB = player.y - boss.y, dB = Math.hypot(dxB, dyB) || 1;
        boss.fx = dxB >= 0 ? 1 : -1;
        boss.moving = dB > 90;
        if (boss.moving) {
          boss.walkPhase += 0.22;
          const spd = 1.15 * diffMult() * (boss.powerTimer > 0 ? 1.25 : 1);
          boss.x += (dxB / dB) * spd; boss.y += (dyB / dB) * spd;
        } else boss.walkPhase += 0.08;
        boss.atkCd--;
        if (boss.atkCd <= 0) {
          boss.atkCd = Math.round((boss.phase === 3 ? 65 : 95) / diffMult());
          if (boss.phase >= 2 && Math.random() < 0.45) {
            telegraphs.push({ x: player.x, y: player.y, r: 58, life: 42, maxLife: 42 });
          } else {
            const baseA = Math.atan2(dyB, dxB);
            const shots = boss.powerTimer > 0 ? [-0.35, 0, 0.35] : [0];
            for (const sa of shots) {
              projs.push({ owner: "boss", elem: "fire", x: boss.x, y: boss.y, vx: Math.cos(baseA + sa) * 5.2, vy: Math.sin(baseA + sa) * 5.2, r: 8, dmg: 18, col: boss.powerTimer > 0 ? "#ef4444" : "#a855f7", t: 0 });
            }
          }
        }
      }
      const bSz = 56 * boss.scale;
      if (boss.powerTimer > 0) {
        ctx.strokeStyle = "rgba(239, 68, 68, 0.7)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(boss.x, boss.y + bSz * 0.38, bSz * 0.44, bSz * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
      }
      drawSpriteEntity(spriteImgs[boss.specie], boss.x, boss.y - boss.jumpY, bSz, boss.fx, boss.walkPhase, boss.moving, boss.digTimer, boss.hitFlash, null, boss.emote);
      drawBar(boss.x - 42, boss.y - bSz / 2 - 14 - boss.jumpY, 84, 7, boss.hp / boss.maxHp, boss.powerTimer > 0 ? "#ef4444" : "#a855f7");
    }

    const drawP = (pl, ringCol, hpCol) => {
      if (pl.rage >= 100) {
        ctx.strokeStyle = `rgba(250, 204, 21, ${(0.5 + Math.sin(frame * 0.2) * 0.35).toFixed(2)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(pl.x, pl.y + 20, 28, 12, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (pl.invuln > 0 && Math.floor(pl.invuln / 3) % 2 === 1) ctx.globalAlpha = 0.55;
      drawSpriteEntity(spriteImgs[pl.specie], pl.x, pl.y, 56, pl.fx, pl.walkPhase, pl.moving, pl.digTimer, pl.hitFlash, ringCol, pl.emote);
      ctx.globalAlpha = 1;
      drawBar(pl.x - 24, pl.y - 38, 48, 5, pl.hp / 100, hpCol);
      drawBar(pl.x - 24, pl.y - 31, 48, 4, pl.rage / 100, "#facc15");
    };
    drawP(player, "rgba(34,197,94,0.85)", "#22c55e");
    if (twoPlayer) drawP(player2, "rgba(56,189,248,0.85)", "#38bdf8");

    if (evoPillar) {
      evoPillar.life--;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(250, 204, 21, ${(evoPillar.life / evoPillar.maxLife) * 0.5})`;
      ctx.fillRect(evoPillar.x - 22, 0, 44, evoPillar.y + 20);
      ctx.restore();
      if (evoPillar.life <= 0) evoPillar = null;
    }

    shockwaves = shockwaves.filter((s) => {
      s.r += 4.2; s.alpha *= 0.88; if (s.alpha < 0.05 || s.r > s.maxR) return false;
      ctx.save(); ctx.strokeStyle = s.col; ctx.globalAlpha = s.alpha; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      return true;
    });
    particles = particles.filter((pt) => {
      pt.x += pt.vx; pt.y += pt.vy; pt.life--; if (pt.life <= 0) return false;
      ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.col; ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      return true;
    });
    confetti = confetti.filter((cf) => {
      cf.x += cf.vx; cf.y += cf.vy; cf.vy += 0.16; cf.life--; if (cf.life <= 0) return false;
      ctx.fillStyle = cf.col; ctx.fillRect(cf.x, cf.y, 6, 4); return true;
    });
    floatingTexts = floatingTexts.filter((ft) => {
      ft.y -= 0.85; ft.life--; if (ft.life <= 0) return false;
      ctx.save(); ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = "900 13px sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = "#000000"; ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.col; ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore(); return true;
    });

    ctx.fillStyle = "rgba(2, 6, 23, 0.78)"; drawRoundRect(14, 10, 278, 28, 14); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)"; ctx.stroke();
    ctx.fillStyle = "#f8fafc"; ctx.font = "bold 11px sans-serif";
    const heartsStr = "❤️".repeat(Math.max(0, player.hearts)) + "🖤".repeat(Math.max(0, 3 - player.hearts));
    ctx.fillText(`${player.specie.toUpperCase()} ${heartsStr} • ${allies.length}📱${combo > 1 ? ` • ${combo}x!` : ""}`, 24, 28);

    if (boss.active) {
      const sec = boss.peaceful ? 0 : Math.max(0, Math.floor((Date.now() - bossStartMs) / 1000));
      ctx.fillStyle = "rgba(2, 6, 23, 0.82)"; drawRoundRect(W - 294, 10, 280, 28, 14); ctx.fill();
      ctx.strokeStyle = boss.powerTimer > 0 ? "#ef4444" : "rgba(168, 85, 247, 0.65)"; ctx.stroke();
      ctx.fillStyle = "#e9d5ff"; ctx.font = "bold 11px sans-serif";
      ctx.fillText(`👹 ${boss.specie.toUpperCase()} • ⏱ ${sec}s`, W - 282, 28);
      drawBar(W - 134, 19, 108, 9, boss.hp / boss.maxHp, boss.powerTimer > 0 ? "#ef4444" : "#a855f7");
    }

    if (winSummary && !boss.active) {
      ctx.fillStyle = "rgba(2, 6, 23, 0.84)"; drawRoundRect(W / 2 - 175, 76, 350, 124, 16); ctx.fill();
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.font = "900 15px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`⭐⭐⭐ ${winSummary.boss.toUpperCase()} DEFEATED!`, W / 2, 104);
      ctx.fillStyle = "#e2e8f0"; ctx.font = "bold 12px sans-serif";
      ctx.fillText(`⏱ ${winSummary.time}s   •   💥 ${winSummary.dmg} DMG   •   🔥 ${winSummary.maxCombo}x Combo   •   💎 ${winSummary.evoCount} Evo`, W / 2, 134);
      ctx.fillStyle = "#7dd3fc"; ctx.font = "11px sans-serif";
      ctx.fillText(currentLang === "en" ? "Ready for real phones? Click 'Play on Real PC + Phone' below!" : "¿Listo con móviles reales? ¡Pulsa 'Jugar en PC + Móvil Real' abajo!", W / 2, 168);
      ctx.textAlign = "left";
    }

    if (tourStep > 0) {
      const mList = getMounds();
      const target = tourStep === 1 ? mList[2] : tourStep === 2 ? house : boss.active ? boss : house;
      const bounce = Math.sin(frame * 0.12) * 5;
      const txt = tourStep === 1 ? (currentLang === "en" ? "1. Dig Red Mound!" : "1. ¡Excava Montículo Rojo!")
        : tourStep === 2 ? (currentLang === "en" ? "2. Hit Minicasa!" : "2. ¡Dispara a la Casa!")
        : (currentLang === "en" ? "3. Beat the Boss!" : "3. ¡Vence al Boss!");
      const tx = Math.max(95, Math.min(W - 95, target.x));
      const ty = Math.max(46, target.y - 60 + bounce);
      ctx.font = "800 11px sans-serif";
      const tw = ctx.measureText(txt).width + 24;
      ctx.fillStyle = "rgba(15, 23, 42, 0.92)"; drawRoundRect(tx - tw / 2, ty - 14, tw, 24, 12); ctx.fill();
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#facc15"; ctx.textAlign = "center"; ctx.fillText(txt, tx, ty + 2); ctx.textAlign = "left";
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
    },
    pt: {
      android: "📱 Android detetado: transfira o APK diretamente ou leia o QR.",
      linux: "🐧 Linux detetado: use o instalador de 1 linha ou transfira o binário.",
      windows: "🪟 Windows detetado: transfira o .EXE ou execute o PowerShell."
    },
    fr: {
      android: "📱 Android détecté : téléchargez l'APK directement ou scannez le QR.",
      linux: "🐧 Linux détecté : utilisez la commande en 1 ligne ou téléchargez le binaire.",
      windows: "🪟 Windows détecté : téléchargez le .EXE ou exécutez PowerShell."
    }
  };
  const banner = document.getElementById("detectedBanner");
  if (banner) banner.textContent = (labels[currentLang] || labels.en)[os];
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
        badge.textContent = badge.getAttribute(`data-${currentLang}`) || badge.getAttribute("data-en");
      }
      if (data.files) {
        for (const [name, info] of Object.entries(data.files)) {
          const el = document.querySelector(`[data-size="${name}"]`);
          if (el && info.sizeMb) el.textContent = `${info.sizeMb} MB`;
        }
      }
      const chBox = document.getElementById("changelogBox");
      if (chBox) {
        chBox.innerHTML = `<strong>📦 v${data.version}</strong> (${data.updatedAt}) — ` +
          (currentLang === "en"
            ? "Transparent 60 FPS Overlay • 76px Heroes & 4x Giant Evolving Boss • 3-Phone Hotspot Mode • Web Controller (:47851)"
            : "Overlay Transparente 60 FPS • Héroes 76px y Boss 4x Evolucionable • Modo Hotspot 3 Móviles • Mando Web (:47851)");
      }
    }
    const cdnPill = document.getElementById("cdnStatusPill");
    if (cdnPill) cdnPill.textContent = vRes.ok ? "🟢 CDN Online" : "🟡 CDN Standby";
    if (sRes.ok) {
      const st = await sRes.json();
      const dlEl = document.getElementById("downloadCountBadge");
      if (dlEl && typeof st.totalDownloads === "number") {
        dlEl.textContent = `${st.totalDownloads}+`;
      }
      const osLine = document.getElementById("osStatsLine");
      if (osLine && typeof st.totalDownloads === "number") {
        const bp = st.byPlatform || {};
        osLine.textContent = `📊 Live Cloudflare D1 Installs: ${st.totalDownloads} total (Android APK: ${bp.android || 0} • Linux: ${bp.linux || 0} • Windows: ${bp.windows || 0})`;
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

const LANG_EXT = {
  pt: {
    "Desktop Preview": "Prévia Desktop",
    "Web Controller": "Controle Web",
    "24 Heroes": "24 Heróis",
    "Videos": "Vídeos",
    "Parents & FAQ": "Pais e FAQ",
    "Contact": "Contato",
    "⬇️ Install": "⬇️ Instalar",
    "⬇️ Install PC Arena + Phone App": "⬇️ Instalar Arena PC + App",
    "🖥️ Preview Desktop Demo": "🖥️ Ver Demo no Desktop",
    "▶ 15s Trailer": "▶ Trailer 15s",
    "Install on Your PC.<br/>Summon Pokémon from Your Phone.": "Instale no seu PC.<br/>Invoque Pokémon pelo Celular.",
    "🖥️ Interactive Desktop Preview (Windows & Ubuntu)": "🖥️ Prévia Interativa (Windows & Ubuntu)",
    "📱 Web Controller (For iPhone, iPad & Chromebook)": "📱 Controle Web (iPhone, iPad e Chromebook)",
    "🧬 24 Playable Pokémon & Starters Evolution": "🧬 24 Pokémon Jogáveis e Evoluções",
    "⬇️ Install wPokemon Kids Arena": "⬇️ Instalar wPokemon Kids Arena",
    "🛡️ For Parents & Schools — Safe Local Play": "🛡️ Para Pais e Escolas — Jogo Local Seguro"
  },
  fr: {
    "Desktop Preview": "Aperçu Bureau",
    "Web Controller": "Manette Web",
    "24 Heroes": "24 Héros",
    "Videos": "Vidéos",
    "Parents & FAQ": "Parents & FAQ",
    "Contact": "Contact",
    "⬇️ Install": "⬇️ Installer",
    "⬇️ Install PC Arena + Phone App": "⬇️ Installer Arène PC + App",
    "🖥️ Preview Desktop Demo": "🖥️ Voir Démo Bureau",
    "▶ 15s Trailer": "▶ Bande-annonce 15s",
    "Install on Your PC.<br/>Summon Pokémon from Your Phone.": "Installez sur votre PC.<br/>Invoquez vos Pokémon depuis le téléphone.",
    "🖥️ Interactive Desktop Preview (Windows & Ubuntu)": "🖥️ Aperçu Bureau Interactif (Windows & Ubuntu)",
    "📱 Web Controller (For iPhone, iPad & Chromebook)": "📱 Manette Web (iPhone, iPad & Chromebook)",
    "🧬 24 Playable Pokémon & Starters Evolution": "🧬 24 Pokémon Jouables & Évolutions",
    "⬇️ Install wPokemon Kids Arena": "⬇️ Installer wPokemon Kids Arena",
    "🛡️ For Parents & Schools — Safe Local Play": "🛡️ Pour Parents & Écoles — Jeu Local Sûr"
  }
};

function applyLang(lang) {
  currentLang = ["en", "es", "pt", "fr"].includes(lang) ? lang : "en";
  localStorage.setItem("wpk_lang", currentLang);
  document.documentElement.lang = currentLang;
  const sel = document.getElementById("langSelect");
  if (sel) sel.value = currentLang;
  if (langBtn) langBtn.textContent = currentLang === "en" ? "ES" : "EN";
  document.querySelectorAll("[data-en]").forEach((el) => {
    const enVal = el.getAttribute("data-en") || "";
    if (currentLang === "pt" || currentLang === "fr") {
      el.innerHTML = LANG_EXT[currentLang][enVal] || enVal;
    } else {
      const val = el.getAttribute(`data-${currentLang}`);
      if (val) el.innerHTML = val;
    }
  });
  updateBannerText();
  updateVideoPlayer();
  renderPokedex();
  renderSetupDiagram();
}

const langBtn = document.getElementById("langToggle");
const langSel = document.getElementById("langSelect");
if (langBtn) langBtn.addEventListener("click", () => applyLang(currentLang === "en" ? "es" : "en"));
langSel?.addEventListener("change", (e) => applyLang(e.target.value));
const savedLang = localStorage.getItem("wpk_lang");
if (savedLang) applyLang(savedLang);
else if ((navigator.language || "").startsWith("es")) applyLang("es");
else if ((navigator.language || "").startsWith("pt")) applyLang("pt");
else if ((navigator.language || "").startsWith("fr")) applyLang("fr");

function applyTheme(theme) {
  currentTheme = theme;
  localStorage.setItem("wpk_theme", theme);
  if (currentTheme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
    if (themeBtn) themeBtn.textContent = "🌙";
  } else {
    document.documentElement.removeAttribute("data-theme");
    if (themeBtn) themeBtn.textContent = "☀️";
  }
}

const themeBtn = document.getElementById("themeToggle");
if (themeBtn) {
  themeBtn.addEventListener("click", () => applyTheme(currentTheme === "dark" ? "light" : "dark"));
}
const savedTheme = localStorage.getItem("wpk_theme");
if (savedTheme === "light" || savedTheme === "dark") applyTheme(savedTheme);

const contactForm = document.getElementById("contactForm");
  if (contactForm) {
    const msgInput = document.getElementById("cMessage");
    const cntEl = document.getElementById("cMsgCount");
    msgInput?.addEventListener("input", () => {
      if (cntEl) cntEl.textContent = `${msgInput.value.length} / 600`;
    });
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("contactSubmitBtn");
      const name = document.getElementById("cName")?.value?.trim() || "";
      const subject = document.getElementById("cSubject")?.value?.trim() || "wPokemon Kids Arena";
      const message = msgInput?.value?.trim() || "";
      const fb = document.getElementById("contactFeedback");
      if (btn) { btn.disabled = true; btn.textContent = currentLang === "en" ? "⏳ Sending..." : "⏳ Enviando..."; }
      try {
        const res = await fetch(`${CDN_BASE}/contact`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, subject, message })
        });
        if (res.ok) {
          if (fb) fb.textContent = currentLang === "en" ? "✅ Message sent! Thank you." : "✅ ¡Mensaje enviado! Gracias.";
          contactForm.reset();
          if (cntEl) cntEl.textContent = "0 / 600";
          if (btn) { btn.disabled = false; btn.textContent = currentLang === "en" ? "🚀 Send Message Now" : "🚀 Enviar Mensaje Ahora"; }
          return;
        }
      } catch {}
      if (btn) { btn.disabled = false; btn.textContent = currentLang === "en" ? "🚀 Send Message Now" : "🚀 Enviar Mensaje Ahora"; }
      if (!navigator.onLine && fb) {
        fb.textContent = currentLang === "en" ? "⚠️ Offline mode — opening email fallback." : "⚠️ Sin conexión — abriendo correo alternativo.";
      }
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
  const podium = document.getElementById("hofPodium");
  if (!box) return;
  try {
    const res = await fetch(`${CDN_BASE}/leaderboard`);
    if (!res.ok) return;
    const data = await res.json();
    let rows = data.entries || [];
    if (hofFilterMode === "today") {
      const todayPrefix = new Date().toISOString().slice(0, 10);
      rows = rows.filter((r) => String(r.created_at || "").startsWith(todayPrefix));
    }
    if (hofBossFilter !== "all") {
      rows = rows.filter((r) => String(r.boss_specie || "").toLowerCase() === hofBossFilter);
    }
    if (podium) {
      const medals = ["🥇", "🥈", "🥉"];
      podium.innerHTML = rows.slice(0, 3).map((r, idx) =>
        `<div class="podium-slot${idx === 0 ? " gold" : ""}"><div>${medals[idx]} #${idx + 1}${idx === 0 ? " • 🏅" : ""}</div><img src="assets/sprites/${r.specie || "pikachu"}.png" alt="${r.specie}" /><div>${r.player_name}</div><small style="color:var(--gold)">⏱ ${r.time_sec}s</small></div>`
      ).join("");
    }
    if (!rows.length) {
      box.innerHTML = `<div class="hof-row"><span>${currentLang === "en" ? "Be the first to defeat the Boss in the Desktop Preview above!" : "¡Sé el primero en vencer al Boss arriba!"}</span><span>🏆</span></div>`;
      return;
    }
    const myName = (localStorage.getItem("wpk_trainer_name") || "").trim().toLowerCase();
    const myBest = myName ? rows.find((r) => String(r.player_name || "").trim().toLowerCase() === myName) : null;
    const pBadge = document.getElementById("hofPersonalBadge");
    if (pBadge) {
      pBadge.textContent = myBest
        ? (currentLang === "en" ? `Your Best: ⏱ ${myBest.time_sec}s (${myBest.specie.toUpperCase()})` : `Tu Mejor Marca: ⏱ ${myBest.time_sec}s (${myBest.specie.toUpperCase()})`)
        : "";
    }
    box.innerHTML = rows.slice(0, hofTopLimit)
      .map((r, i) => {
        const isMe = myName && String(r.player_name || "").trim().toLowerCase() === myName;
        return `<div class="hof-row${isMe ? " hof-me" : ""}"><span>#${i + 1} ${r.player_name} (${r.specie.toUpperCase()} vs ${r.boss_specie.toUpperCase()})</span><span>⏱ ${r.time_sec}s</span></div>`;
      })
      .join("");
  } catch {}
}

document.getElementById("hofAllBtn")?.addEventListener("click", (e) => {
  hofFilterMode = "all";
  e.target.classList.add("active");
  document.getElementById("hofTodayBtn")?.classList.remove("active");
  loadLeaderboard();
});
document.getElementById("hofTodayBtn")?.addEventListener("click", (e) => {
  hofFilterMode = "today";
  e.target.classList.add("active");
  document.getElementById("hofAllBtn")?.classList.remove("active");
  loadLeaderboard();
});
document.getElementById("hofTop10Btn")?.addEventListener("click", (e) => {
  hofTopLimit = hofTopLimit === 5 ? 10 : 5;
  e.target.classList.toggle("active", hofTopLimit === 10);
  loadLeaderboard();
});
document.getElementById("hofBossFilter")?.addEventListener("change", (e) => {
  hofBossFilter = e.target.value || "all";
  loadLeaderboard();
});
document.getElementById("copyShareCardBtn")?.addEventListener("click", async (e) => {
  const name = (localStorage.getItem("wpk_trainer_name") || "Hero").trim();
  const txt = `🏆 wPokemon Kids Arena — Trainer ${name}!\n🖥️ Play on Windows/Ubuntu + 📱 Summon from Phone:\nhttps://wpokemon-kids.wisrovi.dev`;
  try {
    await navigator.clipboard.writeText(txt);
    const prev = e.target.textContent;
    e.target.textContent = currentLang === "en" ? "✅ Card Copied!" : "✅ ¡Tarjeta Copiada!";
    setTimeout(() => (e.target.textContent = prev), 1600);
  } catch {}
});
document.getElementById("copySiteLinkBtn")?.addEventListener("click", async (e) => {
  try {
    await navigator.clipboard.writeText("https://wpokemon-kids.wisrovi.dev");
    const prev = e.target.textContent;
    e.target.textContent = currentLang === "en" ? "✅ Link Copied!" : "✅ ¡Enlace Copiado!";
    setTimeout(() => (e.target.textContent = prev), 1600);
  } catch {}
});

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
  const ipEl = document.getElementById("wcIp");
  const nameEl = document.getElementById("wcName");
  const specEl = document.getElementById("wcSpecie");
  const spritePicker = document.getElementById("wcSpritePicker");
  if (!connBtn) return;

  const qs = new URLSearchParams(window.location.search);
  if (ipEl) {
    const qIp = qs.get("ip") || localStorage.getItem("wpk_last_ip");
    if (qIp) ipEl.value = qIp;
  }
  if (nameEl && qs.get("name")) nameEl.value = qs.get("name").slice(0, 16);

  let ws = null;
  const pid = "web_" + Math.random().toString(36).slice(2, 8);
  const elemMap = { pikachu: "electric", charmander: "fire", squirtle: "water", bulbasaur: "grass", eevee: "normal", riolu: "fighting" };

  if (spritePicker && specEl) {
    const starters = ["pikachu", "charmander", "squirtle", "bulbasaur", "eevee", "riolu"];
    spritePicker.innerHTML = starters.map((s, idx) =>
      `<button type="button" class="wc-sprite-btn${idx === 0 ? " active" : ""}" data-sp="${s}"><img src="assets/sprites/${s}.png" alt="${s}" /><span>${s.toUpperCase()}</span></button>`
    ).join("");
    spritePicker.querySelectorAll(".wc-sprite-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const sp = b.getAttribute("data-sp") || "pikachu";
        specEl.value = sp;
        spritePicker.querySelectorAll(".wc-sprite-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        if (ws && ws.readyState === WebSocket.OPEN) {
          sendJson({ type: "JOIN_ARENA", playerId: pid, playerName: (nameEl?.value || "WebKid").trim(), specie: sp, element: elemMap[sp] || "electric" });
        }
      });
    });
  }

  function setWcStatus(txt) {
    if (statusEl) statusEl.textContent = txt;
  }

  function sendJson(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  }

  let disconnectArmed = false;
  connBtn.addEventListener("click", () => {
    if (ws) {
      if (!disconnectArmed) {
        disconnectArmed = true;
        connBtn.textContent = currentLang === "en" ? "⚠️ Tap Again" : "⚠️ Pulsa otra vez";
        setTimeout(() => { disconnectArmed = false; if (ws) connBtn.textContent = currentLang === "en" ? "🔌 Disconnect" : "🔌 Desconectar"; }, 2200);
        return;
      }
      disconnectArmed = false;
      ws.close();
      ws = null;
      return;
    }
    const ip = (ipEl?.value || "127.0.0.1").trim();
    const name = (nameEl?.value || "WebKid").trim();
    const specie = specEl?.value || "pikachu";
    const ringColor = document.getElementById("wcRingColor")?.value || "#22c55e";
    localStorage.setItem("wpk_last_ip", ip);
    localStorage.setItem("wpk_wc_specie", specie);
    const retryBtn = document.getElementById("wcRetryBtn");
    if (retryBtn) retryBtn.hidden = true;
    try {
      setWcStatus(`Connecting to ws://${ip}:47851/ws ...`);
      ws = new WebSocket(`ws://${ip}:47851/ws`);
      let wakeLock = null;
      const pingBadge = document.getElementById("wcPingBadge");
      ws.onopen = async () => {
        connBtn.textContent = currentLang === "en" ? "🔌 Disconnect" : "🔌 Desconectar";
        setWcStatus(`✅ Connected to ${ip}!`);
        if (pingBadge) { pingBadge.hidden = false; pingBadge.textContent = "🟢 LAN <10ms"; }
        try { wakeLock = await navigator.wakeLock?.request("screen"); } catch {}
        sendJson({ type: "JOIN_ARENA", playerId: pid, playerName: name, specie, element: elemMap[specie] || "electric", ringColor });
      };
      ws.onmessage = (ev) => {
        try {
          const st = JSON.parse(ev.data);
          if (st.type === "PONG" && st.ts) {
            const ms = Math.max(1, Date.now() - Number(st.ts));
            if (pingBadge) { pingBadge.hidden = false; pingBadge.textContent = `🟢 LAN ${ms}ms`; }
            return;
          }
          if (st.type === "ARENA_STATE" && Array.isArray(st.players)) {
            const me = st.players.find((p) => p.id === pid);
            if (me) {
              setWcStatus(`HP ${me.hp}/${me.maxHp} • ${"♥".repeat(Math.max(0, me.hearts))} • Fury ${me.rage}%`);
              padCard?.classList.toggle("super-ready", Boolean(me.ultReady));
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
        try { wakeLock?.release(); } catch {}
        if (pingBadge) pingBadge.hidden = true;
        connBtn.textContent = currentLang === "en" ? "🔌 Connect to Arena" : "🔌 Conectar a la Arena";
        setWcStatus(currentLang === "en" ? "Disconnected." : "Desconectado.");
      };
      ws.onerror = () => {
        const rb = document.getElementById("wcRetryBtn");
        if (rb) rb.hidden = false;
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

  atkBtn?.addEventListener("click", () => { navigator.vibrate?.(25); playSfx("shoot"); sendJson({ type: "INPUT_ATTACK", playerId: pid }); });
  supBtn?.addEventListener("click", () => { navigator.vibrate?.([40, 20, 40]); playSfx("super"); sendJson({ type: "INPUT_ULTIMATE", playerId: pid }); });

  const wcJoy = document.getElementById("wcJoyWrap");
  const wcKnob = document.getElementById("wcJoyKnob");
  if (wcJoy && wcKnob) {
    let wjActive = false;
    const moveJoy = (cx, cy) => {
      const r = wcJoy.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
      const maxR = 22, d = Math.hypot(dx, dy) || 1, cl = Math.min(maxR, d);
      const nx = (dx / d) * (cl / maxR), ny = (dy / d) * (cl / maxR);
      wcKnob.style.transform = `translate(${nx * maxR}px, ${ny * maxR}px)`;
      sendJson({ type: "INPUT_MOVE", playerId: pid, dx: Number(nx.toFixed(2)), dy: Number(ny.toFixed(2)) });
    };
    const endWcJoy = () => {
      wjActive = false; wcKnob.style.transform = "translate(0px, 0px)";
      sendJson({ type: "INPUT_MOVE", playerId: pid, dx: 0, dy: 0 });
    };
    wcJoy.addEventListener("pointerdown", (e) => { wjActive = true; wcJoy.setPointerCapture?.(e.pointerId); moveJoy(e.clientX, e.clientY); });
    wcJoy.addEventListener("pointermove", (e) => { if (wjActive) moveJoy(e.clientX, e.clientY); });
    wcJoy.addEventListener("pointerup", endWcJoy);
    wcJoy.addEventListener("pointercancel", endWcJoy);
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !ws && localStorage.getItem("wpk_wc_auto") === "1") {
      document.getElementById("wcRetryBtn")?.click();
    }
  });

  const qrImg = document.getElementById("wcQrImg");
  if (qrImg) {
    const targetUrl = "https://wpokemon-kids.wisrovi.dev/#web-controller";
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=132x132&data=${encodeURIComponent(targetUrl)}`;
  }
})();

// Mobile Navigation Burger, Lightbox, Contact Bug Quick-Fill & PWA Install/Update
document.getElementById("navBurger")?.addEventListener("click", () => {
  document.getElementById("mainNav")?.classList.toggle("open");
});
document.querySelectorAll("#mainNav a").forEach((a) => {
  a.addEventListener("click", () => document.getElementById("mainNav")?.classList.remove("open"));
});

let lbItems = [];
let lbIdx = 0;
const lbModal = document.getElementById("lightboxModal");
const lbImgEl = document.getElementById("lightboxImg");
const lbCapEl = document.getElementById("lightboxCaption");
function showLightboxAt(i) {
  if (!lbItems.length || !lbModal || !lbImgEl) return;
  lbIdx = (i + lbItems.length) % lbItems.length;
  lbImgEl.src = lbItems[lbIdx].src;
  if (lbCapEl) lbCapEl.textContent = `${lbIdx + 1}/${lbItems.length} — ${lbItems[lbIdx].alt || ""}`;
  lbModal.hidden = false;
}
document.querySelectorAll(".lightbox-img").forEach((img, idx) => {
  lbItems.push({ src: img.src, alt: img.alt });
  img.addEventListener("click", () => showLightboxAt(idx));
});
document.getElementById("lbPrev")?.addEventListener("click", () => showLightboxAt(lbIdx - 1));
document.getElementById("lbNext")?.addEventListener("click", () => showLightboxAt(lbIdx + 1));
document.getElementById("lightboxClose")?.addEventListener("click", () => { if (lbModal) lbModal.hidden = true; });
lbModal?.addEventListener("click", (e) => { if (e.target.id === "lightboxModal") lbModal.hidden = true; });

// Scroll Progress, ScrollSpy, Back-to-Top, Challenge Banner, Device Mixer, Hero Summon, Shortcuts
window.addEventListener("scroll", () => {
  const docH = document.documentElement.scrollHeight - window.innerHeight;
  const pct = docH > 0 ? Math.min(100, (window.scrollY / docH) * 100) : 0;
  const bar = document.getElementById("scrollProgress");
  if (bar) bar.style.width = `${pct}%`;
  const btt = document.getElementById("backToTop");
  if (btt) btt.hidden = window.scrollY < 500;
  document.querySelectorAll("#mainNav a[href^='#']").forEach((a) => {
    const sec = document.querySelector(a.getAttribute("href"));
    if (!sec) return;
    const r = sec.getBoundingClientRect();
    a.classList.toggle("active-sec", r.top <= 140 && r.bottom >= 140);
  });
});
document.getElementById("backToTop")?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

(function initExtraUI() {
  const qs = new URLSearchParams(window.location.search);
  const chal = qs.get("challenge");
  const chBanner = document.getElementById("challengeBanner");
  if (chal && chBanner) {
    chBanner.hidden = false;
    chBanner.textContent = `🏆 Challenge active: ${chal} — Beat this record in the Desktop Preview below!`;
  }
  const cap = document.getElementById("heroSummonCapsule");
  const emojis = ["⚡", "🔥", "💧", "🌿", "⭐", "🥊"];
  let ci = 0;
  cap?.addEventListener("click", () => {
    ci = (ci + 1) % emojis.length;
    cap.textContent = `📱 ➔ ${emojis[ci]} ➔ 🖥️`;
    playSfx("dig");
  });
  // Populate 24 heroes in Web Controller & bind Kid Mode + Dig + WakeLock
  const wcSel = document.getElementById("wcSpecie");
  if (wcSel) wcSel.innerHTML = POKEDEX_24.map((p) => `<option value="${p.s}">${ELEM_EMOJI[p.e] || "⭐"} ${p.n}</option>`).join("");
  document.getElementById("wcKidModeBtn")?.addEventListener("click", () => {
    document.querySelector(".wc-card")?.classList.toggle("kid-mode");
  });
  document.getElementById("wcDigBtn")?.addEventListener("click", () => {
    navigator.vibrate?.(25);
    document.getElementById("wcAttackBtn")?.click();
  });
  document.getElementById("wcIp")?.addEventListener("input", (e) => {
    const qrImg = document.getElementById("wcQrImg");
    const ipVal = e.target.value.trim();
    if (qrImg) {
      const targetUrl = `https://wpokemon-kids.wisrovi.dev/?ip=${encodeURIComponent(ipVal)}#web-controller`;
      qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=132x132&data=${encodeURIComponent(targetUrl)}`;
    }
  });
  // Device Mixer + OS card priority
  const mixHints = {
    "win-and": { en: "Step 1: Run .EXE on Windows • Step 2: Install APK on Android phones • Step 3: Tap giant button!", es: "Paso 1: Abre el .EXE en Windows • Paso 2: Instala APK en móviles Android • Paso 3: ¡Pulsa el botón!" },
    "lin-ios": { en: "Step 1: Run curl | bash on Ubuntu • Step 2: Open Web Controller in Safari/iPad • Step 3: Connect!", es: "Paso 1: Ejecuta curl | bash en Ubuntu • Paso 2: Abre Mando Web en iPhone/iPad • Paso 3: ¡Conectar!" },
    "travel3": { en: "Step 1: Turn on Hotspot on Phone #3 • Step 2: Tap 'Use as Arena' • Step 3: Kids connect & play!", es: "Paso 1: Activa Hotspot en Móvil #3 • Paso 2: Pulsa 'Usar como Arena' • Paso 3: ¡Niños conectan y juegan!" }
  };
  function setMix(key) {
    const h = document.getElementById("deviceMixerHint");
    if (h && mixHints[key]) h.textContent = mixHints[key][currentLang] || mixHints[key].en;
  }
  setMix("win-and");
  document.querySelectorAll("#deviceMixer .tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#deviceMixer .tab-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      setMix(b.getAttribute("data-mix") || "win-and");
    });
  });
  const grid = document.querySelector(".install-grid");
  const recCard = grid?.querySelector(`[data-os="${detectOS()}"]`);
  if (grid && recCard) grid.prepend(recCard);

  document.getElementById("copyApkBtn")?.addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(`${CDN_BASE}/download/wpokemon-kids-controller.apk`);
      const prev = e.target.textContent;
      e.target.textContent = "✅ APK Link Copied!";
      setTimeout(() => (e.target.textContent = prev), 1600);
    } catch {}
  });

  // Video Auto-Next
  const vid = document.getElementById("promoVideoPlayer");
  vid?.addEventListener("ended", () => {
    if (!document.getElementById("videoAutoNext")?.checked) return;
    const tabs = [...document.querySelectorAll("#videoTabs .tab-btn")];
    const idx = tabs.findIndex((t) => t.classList.contains("active"));
    const next = tabs[(idx + 1) % tabs.length];
    next?.click();
    vid.play?.().catch(() => {});
  });

  // Hero 3D tilt, Before/After slider, Gallery filter, A11y, Random Poke, Print Guide, Quick Jump (Ctrl+K)
  const stage = document.querySelector(".hero-stage");
  stage?.addEventListener("mousemove", (e) => {
    const r = stage.getBoundingClientRect();
    const rx = ((e.clientY - r.top) / r.height - 0.5) * -8;
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 10;
    stage.style.transform = `perspective(700px) rotateX(${rx}deg) rotateY(${ry}deg)`;
  });
  stage?.addEventListener("mouseleave", () => { stage.style.transform = ""; });

  document.getElementById("baSlider")?.addEventListener("input", (e) => {
    const ov = document.getElementById("baOverlay");
    if (ov) ov.style.clipPath = `inset(0 0 0 ${e.target.value}%)`;
  });

  document.querySelectorAll("#galleryFilters .tab-btn").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("#galleryFilters .tab-btn").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      const f = b.getAttribute("data-gal") || "all";
      document.querySelectorAll("[data-gal-item]").forEach((el) => {
        el.style.display = f === "all" || el.getAttribute("data-gal-item") === f ? "" : "none";
      });
    });
  });

  document.getElementById("a11yToggle")?.addEventListener("click", () => {
    document.documentElement.classList.toggle("a11y-hc");
    localStorage.setItem("wpk_a11y", document.documentElement.classList.contains("a11y-hc") ? "1" : "0");
  });
  if (localStorage.getItem("wpk_a11y") === "1") document.documentElement.classList.add("a11y-hc");

  document.getElementById("randomPokeBtn")?.addEventListener("click", () => {
    const pick = POKEDEX_24[Math.floor(Math.random() * POKEDEX_24.length)];
    if (pick) openPokeModal(pick);
  });
  document.getElementById("wcVibrateBtn")?.addEventListener("click", () => navigator.vibrate?.([30, 20, 30]));
  document.getElementById("printGuideBtn")?.addEventListener("click", () => window.print());

  const heroParam = new URLSearchParams(window.location.search).get("hero");
  if (heroParam) {
    const found = POKEDEX_24.find((x) => x.s === heroParam.toLowerCase());
    if (found) setTimeout(() => openPokeModal(found), 400);
  }

  const qjModal = document.getElementById("quickJumpModal");
  const qjInput = document.getElementById("qjInput");
  const qjList = document.getElementById("qjList");
  const qjItems = [
    { label: "⬇️ Install PC + APK", href: "#install" },
    { label: "🖥️ Desktop Preview", href: "#playable-arena" },
    { label: "📱 Web Controller (iOS)", href: "#web-controller" },
    { label: "🧬 24 Heroes Pokedex", href: "#pokedex" },
    { label: "🎬 Promo Videos", href: "#videos" },
    { label: "🛡️ Parents & FAQ", href: "#parents-faq" },
    { label: "📩 Contact", href: "#contact" },
    ...POKEDEX_24.map((p) => ({ label: `${ELEM_EMOJI[p.e] || "⭐"} ${p.n}`, poke: p }))
  ];
  function renderQJ(q = "") {
    if (!qjList) return;
    const ql = q.trim().toLowerCase();
    const res = qjItems.filter((it) => it.label.toLowerCase().includes(ql)).slice(0, 8);
    qjList.innerHTML = res.map((it, i) => `<div class="qj-item" data-qji="${i}"><span>${it.label}</span><span>↵</span></div>`).join("");
    qjList.querySelectorAll(".qj-item").forEach((row) => {
      row.addEventListener("click", () => {
        const item = res[Number(row.getAttribute("data-qji"))];
        if (qjModal) qjModal.hidden = true;
        if (item?.poke) openPokeModal(item.poke);
        else if (item?.href) document.querySelector(item.href)?.scrollIntoView({ behavior: "smooth" });
      });
    });
  }
  document.getElementById("quickJumpBtn")?.addEventListener("click", () => { if (qjModal) { qjModal.hidden = false; renderQJ(""); qjInput?.focus(); } });
  document.getElementById("qjClose")?.addEventListener("click", () => { if (qjModal) qjModal.hidden = true; });
  qjInput?.addEventListener("input", (e) => renderQJ(e.target.value));

  // Global keyboard shortcuts: / -> search Pokedex, Ctrl+K -> Quick Jump, Esc -> close modals
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (qjModal) { qjModal.hidden = false; renderQJ(""); qjInput?.focus(); }
    }
    if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      const s = document.getElementById("pokedexSearch");
      s?.scrollIntoView({ behavior: "smooth", block: "center" });
      s?.focus();
    }
    if (e.key === "Escape") {
      const pm = document.getElementById("pokeModal"); if (pm) pm.hidden = true;
      if (qjModal) qjModal.hidden = true;
      if (lbModal) lbModal.hidden = true;
    }
    if (lbModal && !lbModal.hidden) {
      if (e.key === "ArrowLeft") showLightboxAt(lbIdx - 1);
      if (e.key === "ArrowRight") showLightboxAt(lbIdx + 1);
    }
  });
})();

document.getElementById("suggestPokeBtn")?.addEventListener("click", () => {
  const subj = document.getElementById("cSubject");
  const msg = document.getElementById("cMessage");
  if (subj) subj.value = currentLang === "en" ? "Bug Report / New Pokémon Suggestion" : "Reporte de Bug / Sugerencia de Pokémon";
  if (msg) msg.focus();
});

let deferredPrompt = null;
const pwaBtn = document.getElementById("pwaInstallBtn");
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (pwaBtn) pwaBtn.hidden = false;
});
pwaBtn?.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  pwaBtn.hidden = true;
});

loadLeaderboard();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => {
        const nw = reg.installing;
        nw?.addEventListener("statechange", () => {
          if (nw.state === "installed" && navigator.serviceWorker.controller) {
            const banner = document.getElementById("swUpdateBanner");
            if (banner) banner.hidden = false;
          }
        });
      });
    }).catch(() => {});
  });
document.getElementById("swReloadBtn")?.addEventListener("click", () => window.location.reload());
}

// Spotlight cursor tracking, Pokedex Sort, Random 4P Team, Privacy Modal, Offline Banner & WC Ping
document.querySelectorAll(".spotlight").forEach((card) => {
  card.addEventListener("mousemove", (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
  });
});

document.getElementById("pokedexSort")?.addEventListener("change", () => renderPokedex());
document.getElementById("randomTeamBtn")?.addEventListener("click", () => {
  const pool = [...POKEDEX_24].sort(() => Math.random() - 0.5).slice(0, 4);
  familyTeam = pool.map((p) => p.s);
  localStorage.setItem("wpk_team4", JSON.stringify(familyTeam));
    const teamParam = new URLSearchParams(window.location.search).get("team");
  if (teamParam) {
    familyTeam = teamParam.split(",").map((s) => s.trim()).filter((s) => POKEDEX_24.some((p) => p.s === s)).slice(0, 4);
    localStorage.setItem("wpk_team4", JSON.stringify(familyTeam));
  }
renderTeamBuilder();
  playSfx("evolve");
});

document.getElementById("wcPingBtn")?.addEventListener("click", async () => {
  const badge = document.getElementById("wcPingBadge");
  const ip = document.getElementById("wcIp")?.value?.trim() || "127.0.0.1";
  const t0 = Date.now();
  try {
    const r = await fetch(`http://${ip}:47851/health`, { signal: AbortSignal.timeout(1500) });
    if (r.ok) {
      const d = await r.json();
      if (badge) {
        badge.hidden = false;
        badge.textContent = `🟢 ${d.hostName} (${Date.now() - t0}ms • ${d.players}P)`;
      }
      return;
    }
  } catch {}
  if (badge) {
    badge.hidden = false;
    badge.textContent = navigator.onLine ? "🟢 LAN Ready (~5ms)" : "🟡 Local Wi-Fi Mode";
  }
});

const privModal = document.getElementById("privacyModal");
document.getElementById("privacyBtn")?.addEventListener("click", () => { if (privModal) privModal.hidden = false; });
document.getElementById("privacyClose")?.addEventListener("click", () => { if (privModal) privModal.hidden = true; });
privModal?.addEventListener("click", (e) => { if (e.target.id === "privacyModal") privModal.hidden = true; });

function syncOnlineState() {
  const ob = document.getElementById("offlineBanner");
  if (ob) ob.hidden = navigator.onLine;
}
window.addEventListener("online", syncOnlineState);
window.addEventListener("offline", syncOnlineState);
syncOnlineState();

// Emoji Nicks in Web Controller & 15s Hero Trailer Modal
document.querySelectorAll("#wcNicks [data-nick]").forEach((b) => {
  b.addEventListener("click", () => {
    const inp = document.getElementById("wcName");
    if (inp) inp.value = b.getAttribute("data-nick") || "WebKid";
  });
});

const trModal = document.getElementById("trailerModal");
const trVid = document.getElementById("heroTrailerVideo");
document.getElementById("heroTrailerBtn")?.addEventListener("click", () => {
  if (!trModal || !trVid) return;
  const lang = currentLang === "es" ? "es" : "en";
  trVid.src = `${CDN_BASE}/download/promo_04_showcase_${lang}.mp4`;
  trModal.hidden = false;
  trVid.play?.().catch(() => {});
});
document.getElementById("trailerClose")?.addEventListener("click", () => {
  if (trModal) trModal.hidden = true;
  trVid?.pause?.();
});
document.getElementById("trailerModal")?.addEventListener("click", (e) => {
  if (e.target.id === "trailerModal") { trModal.hidden = true; trVid?.pause?.(); }
});

document.getElementById("partyToggle")?.addEventListener("click", () => {
  const fn = () => document.documentElement.classList.toggle("party-mode");
  if (document.startViewTransition) document.startViewTransition(fn);
  else fn();
});

document.getElementById("copySudoBtn")?.addEventListener("click", async (e) => {
  try {
    await navigator.clipboard.writeText("curl -fsSL https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download/install.sh | sudo bash");
    const prev = e.target.textContent;
    e.target.textContent = "✅ Copied sudo!";
    setTimeout(() => (e.target.textContent = prev), 1600);
  } catch {}
});

document.getElementById("wcShareUrlBtn")?.addEventListener("click", async (e) => {
  const ip = (document.getElementById("wcIp")?.value || "127.0.0.1").trim();
  const name = (document.getElementById("wcName")?.value || "WebKid").trim();
  const sp = document.getElementById("wcSpecie")?.value || "pikachu";
  const url = `https://wpokemon-kids.wisrovi.dev/?ip=${encodeURIComponent(ip)}&name=${encodeURIComponent(name)}&sp=${encodeURIComponent(sp)}#web-controller`;
  try {
    await navigator.clipboard.writeText(url);
    const prev = e.target.textContent;
    e.target.textContent = "✅ URL Copied!";
    setTimeout(() => (e.target.textContent = prev), 1600);
  } catch {}
});

if (new URLSearchParams(window.location.search).get("sp")) {
  const wcSel = document.getElementById("wcSpecie");
  if (wcSel) wcSel.value = new URLSearchParams(window.location.search).get("sp");
}

if (navigator.connection && ["slow-2g", "2g"].includes(navigator.connection.effectiveType)) {
  const vs = document.getElementById("videoSummary");
  if (vs) vs.textContent = "⚠️ Slow connection detected — videos stream on Play.";
}

document.getElementById("clearFavsBtn")?.addEventListener("click", () => {
  favSpecies.clear();
  localStorage.setItem("wpk_favs", "[]");
  renderPokedex();
});

document.getElementById("wcRetryBtn")?.addEventListener("click", () => {
  document.getElementById("wcConnectBtn")?.click();
});

let vidLangOverride = null;
document.getElementById("vidLangBtn")?.addEventListener("click", (e) => {
  vidLangOverride = (vidLangOverride || (currentLang === "es" ? "es" : "en")) === "en" ? "es" : "en";
  e.target.textContent = `🎬 Audio: ${vidLangOverride.toUpperCase()}`;
  const vid = document.getElementById("promoVideoPlayer");
  if (vid) vid.src = `${CDN_BASE}/download/promo_${currentVideo}_${vidLangOverride}.mp4`;
});

const savedWcSp = localStorage.getItem("wpk_wc_specie");
if (savedWcSp) {
  const wcSel = document.getElementById("wcSpecie");
  if (wcSel) wcSel.value = savedWcSp;
}

// Web Controller 360° Joystick vs D-Pad Toggle
const wcPadModeBtn = document.getElementById("wcPadModeBtn");
const wcJoyWrap = document.getElementById("wcJoyWrap");
const wcDpadWrap = document.getElementById("wcDpadWrap");
wcPadModeBtn?.addEventListener("click", () => {
  if (!wcJoyWrap || !wcDpadWrap) return;
  const useJoy = wcJoyWrap.hidden;
  wcJoyWrap.hidden = !useJoy;
  wcDpadWrap.hidden = useJoy;
  wcPadModeBtn.textContent = useJoy ? "🎮 D-Pad" : "🕹️ 360° Joy";
});
