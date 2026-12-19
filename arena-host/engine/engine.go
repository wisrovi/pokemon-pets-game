package engine

import (
	"fmt"
	"math"
	"math/rand"
	"sort"
	"strings"
	"sync"
	"wpokemon-kids-arena/types"
)

const (
	moveSpeed          = 265.0
	playerRadius       = 30.0
	basicAttackCD      = 0.35
	roundDurationSec   = 90.0
	countdownDuration  = 3.0
	endedDuration      = 5.0
	respawnDuration    = 2.5
	pickupInterval     = 11.0
	maxPickups         = 3
	magnetRadius       = 330.0
	magnetIdleSec      = 4.0
	magnetForce        = 210.0
	wallDamageInterval = 0.45
	wallContactDamage  = 8
	bossRadius         = 54.0
	bossClickCD        = 1.1
	houseRadius        = 52.0
)

type houseState struct {
	x          float64
	y          float64
	sleeping   bool
	shakeTimer float64
}

type dirtMound struct {
	id           string
	offsetX      float64
	offsetY      float64
	kind         string // green, brown, red
	diggingTimer float64
	respawnTimer float64
}

type bossFighter struct {
	id            string
	name          string
	specie        string
	element       string
	x, y          float64
	vx, vy        float64
	z, vz         float64
	facingX       float64
	facingY       float64
	hp            int
	maxHP         int
	hitFlashTimer float64
	aiTimer       float64
	clickCD       float64
	patrolTimer   float64
	patrolX       float64
	patrolY       float64
	returning     bool
	mushroomTimer float64
	flowerTimer   float64
	medicineCD    float64
	aiState       string // patrol, fight, protect_pet, go_dig, digging
	digTimer      float64
	digTarget     string // mushroom, flower, medicine
	petActive     bool
	petSpecie     string
	petX, petY    float64
	actionText    string
	actionTimer   float64
}

type fighter struct {
	id             string
	name           string
	specie         string
	element        string
	x, y           float64
	vx, vy         float64
	facingX        float64
	facingY        float64
	inputX         float64
	inputY         float64
	hp             int
	maxHP          int
	hearts         int
	maxHearts      int
	rage           int
	state          string // idle, active, respawning, ko
	shieldTimer    float64
	slowTimer      float64
	burnTimer      float64
	burnTickTimer  float64
	stunTimer      float64
	attackCD       float64
	hitFlashTimer  float64
	respawnTimer   float64
	wallCD         float64
	digCD          float64
	idleCombatSec  float64
	magnetPulled   bool
	kills          int
	damageDealt    int
	lastHitBy      string
	colorIndex     int
	combo          int
	comboTimer     float64
	isBot          bool
}

type projectile struct {
	id         string
	ownerID    string
	element    string
	x, y       float64
	vx, vy     float64
	radius     float64
	damage     int
	knockback  float64
	life       float64
	isUltimate bool
}

type pickup struct {
	id   string
	kind string // berry, rage_orb, shield_star
	x, y float64
	life float64
}

type ArenaEngine struct {
	mu           sync.Mutex
	hostName     string
	mode         string // pvp, boss
	house        houseState
	mounds       []*dirtMound
	boss         *bossFighter
	players      map[string]*fighter
	playerOrder  []string
	projectiles  []*projectile
	pickups      []*pickup
	events       []types.ArenaEvent
	nextEventID  int64
	nextProjID   int64
	nextPickupID int64
	phase        string // warm_up, countdown, fighting, ended
	phaseTimer   float64
	pickupTimer  float64
	screenShake  float64
	winnerID     string
	winnerName   string
	winnerSpecie string
	winnerKills  int
	winnerDmg    int
	matchNumber  int
	rng          *rand.Rand
}

// ElementalMultiplier returns 1.25 when atkElem has a type advantage over defElem.
func ElementalMultiplier(atkElem, defElem string) float64 {
	a := strings.ToLower(strings.TrimSpace(atkElem))
	d := strings.ToLower(strings.TrimSpace(defElem))
	if (a == "electric" && d == "water") ||
		(a == "water" && d == "fire") ||
		(a == "fire" && d == "grass") ||
		(a == "grass" && d == "electric") {
		return 1.25
	}
	return 1.0
}

// SpawnBot adds an AI practice fighter to the arena and returns its player ID.
func (e *ArenaEngine) SpawnBot(specie string) string {
	e.mu.Lock()
	defer e.mu.Unlock()
	if strings.TrimSpace(specie) == "" {
		starters := []string{"pikachu", "charmander", "squirtle", "bulbasaur", "eevee", "riolu"}
		specie = starters[len(e.players)%len(starters)]
	}
	elemMap := map[string]string{
		"pikachu": "electric", "charmander": "fire", "squirtle": "water",
		"bulbasaur": "grass", "eevee": "normal", "riolu": "fighting",
	}
	elem := elemMap[strings.ToLower(specie)]
	if elem == "" {
		elem = "electric"
	}
	id := fmt.Sprintf("bot_%d", len(e.players)+1)
	name := strings.ToUpper(specie[:1]) + specie[1:] + "Bot"
	e.mu.Unlock()
	e.JoinPlayer(id, name, specie, elem)
	e.mu.Lock()
	if f, ok := e.players[id]; ok {
		f.isBot = true
	}
	return id
}

// ResetRound resets the arena to warm_up, clears bots, and puts the Minicasa Boss back to sleep.
func (e *ArenaEngine) ResetRound() {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.phase = "warm_up"
	e.phaseTimer = 0
	e.winnerID = ""
	e.winnerName = ""
	e.winnerSpecie = ""
	e.winnerKills = 0
	e.winnerDmg = 0
	e.projectiles = nil
	e.pickups = nil
	e.boss = nil
	e.mode = "pvp"
	e.house.sleeping = true
	for id, f := range e.players {
		if f.isBot {
			delete(e.players, id)
		} else {
			f.hp = f.maxHP
			f.hearts = f.maxHearts
			f.rage = 0
			f.combo = 0
			f.state = "active"
		}
	}
	keptOrder := e.playerOrder[:0]
	for _, pid := range e.playerOrder {
		if _, ok := e.players[pid]; ok {
			keptOrder = append(keptOrder, pid)
		}
	}
	e.playerOrder = keptOrder
}

func NewArenaEngine(hostName string) *ArenaEngine {
	if strings.TrimSpace(hostName) == "" {
		hostName = "wPokemon Kids Arena"
	}
	return &ArenaEngine{
		hostName: hostName,
		mode:     "pvp",
		house: houseState{
			x:        types.ArenaWidth - 88,
			y:        types.ArenaHeight - 82,
			sleeping: true,
		},
		mounds: []*dirtMound{
			{id: "m1", offsetX: -68, offsetY: -10, kind: "brown"},
			{id: "m2", offsetX: -42, offsetY: -56, kind: "green"},
			{id: "m3", offsetX: -84, offsetY: 30, kind: "red"},
			{id: "m4", offsetX: -28, offsetY: 44, kind: "boss_evo"},
		},
		players: make(map[string]*fighter),
		phase:   "warm_up",
		rng:     rand.New(rand.NewSource(42)),
	}
}

func (e *ArenaEngine) SetMode(mode string) string {
	e.mu.Lock()
	defer e.mu.Unlock()
	m := strings.ToLower(strings.TrimSpace(mode))
	if m != "boss" {
		m = "pvp"
	}
	e.mode = m
	e.projectiles = nil
	e.pickups = nil
	if m == "boss" {
		e.house.sleeping = false
		e.spawnBossLocked()
		if len(e.players) >= 1 {
			e.startCountdownLocked()
		} else {
			e.phase = "warm_up"
		}
	} else {
		e.house.sleeping = true
		e.boss = nil
		if len(e.players) >= 2 {
			e.startCountdownLocked()
		} else {
			e.phase = "warm_up"
		}
	}
	return e.mode
}

func (e *ArenaEngine) GetMode() string {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.mode
}

var bossRoster = []struct {
	specie  string
	element string
	pet     string
}{
	{"charmander", "fire", "shinx"},
	{"pikachu", "electric", "eevee"},
	{"bulbasaur", "grass", "togepi"},
	{"squirtle", "water", "mudkip"},
	{"chimchar", "fire", "tepig"},
	{"gastly", "dark", "eevee"},
	{"riolu", "fighting", "shinx"},
	{"shinx", "electric", "togepi"},
	{"mudkip", "water", "oshawott"},
}

func (e *ArenaEngine) spawnBossLocked() {
	used := make(map[string]bool, len(e.players)*2)
	for _, f := range e.players {
		sp := strings.ToLower(f.specie)
		used[sp] = true
		if nxt, ok := evolveMap[sp]; ok {
			used[nxt] = true
			if nxt2, ok2 := evolveMap[nxt]; ok2 {
				used[nxt2] = true
			}
		}
	}
	candidates := make([]int, 0, len(bossRoster))
	for i, cand := range bossRoster {
		nxt := evolveMap[cand.specie]
		nxt2 := evolveMap[nxt]
		if !used[cand.specie] && !used[nxt] && !used[nxt2] {
			candidates = append(candidates, i)
		}
	}
	var spec, elem, pet string
	if len(candidates) > 0 {
		pick := bossRoster[candidates[e.rng.Intn(len(candidates))]]
		spec, elem, pet = pick.specie, pick.element, pick.pet
	} else {
		spec, elem, pet = "zoroark_hisui", "dragon", "shinx"
	}

	hp := 550 + len(e.players)*320
	bx := types.ArenaWidth / 2
	by := types.ArenaHeight / 2
	e.boss = &bossFighter{
		id:        "boss_1",
		name:      strings.ToUpper(spec),
		specie:    spec,
		element:   elem,
		x:         bx,
		y:         by,
		facingX:   1,
		hp:        hp,
		maxHP:     hp,
		aiTimer:   1.6,
		aiState:   "fight",
		petActive: len(e.players) == 0,
		petSpecie: pet,
		petX:      bx - 42,
		petY:      by + 16,
	}
}

func (e *ArenaEngine) evolveBossLocked(b *bossFighter) bool {
	if b == nil {
		return false
	}
	next, ok := evolveMap[b.specie]
	if !ok {
		return false
	}
	b.specie = next
	b.name = strings.ToUpper(next)
	b.maxHP += 220
	b.hp = min(b.maxHP, b.hp+180)
	b.vz = 340
	b.actionText = "EVOLVED -> " + strings.ToUpper(next) + "!"
	b.actionTimer = 2.4
	e.emit("evolution", b.actionText, b.element, b.x, b.y-40, 0)
	return true
}

// MoveHouse relocates the Boss Minicasa anywhere on screen so it never blocks the user.
func (e *ArenaEngine) MoveHouse(x, y float64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if math.IsNaN(x) || math.IsNaN(y) {
		return
	}
	if x < 55 {
		x = 55
	} else if x > types.ArenaWidth-55 {
		x = types.ArenaWidth - 55
	}
	if y < 55 {
		y = 55
	} else if y > types.ArenaHeight-55 {
		y = types.ArenaHeight - 55
	}
	e.house.x = x
	e.house.y = y
}

// MoveMound relocates an individual garden dirt mound anywhere on screen.
func (e *ArenaEngine) MoveMound(id string, x, y float64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if math.IsNaN(x) || math.IsNaN(y) {
		return
	}
	if x < 30 {
		x = 30
	} else if x > types.ArenaWidth-30 {
		x = types.ArenaWidth - 30
	}
	if y < 30 {
		y = 30
	} else if y > types.ArenaHeight-30 {
		y = types.ArenaHeight - 30
	}
	for _, m := range e.mounds {
		if m.id == id {
			m.offsetX = x - e.house.x
			m.offsetY = y - e.house.y
			break
		}
	}
}

// TriggerHouseClick wakes the Boss from its Minicasa when clicked.
// If no players are present, the Boss strolls around the screen and returns to sleep.
// If players are present, the Boss hunts them.
func (e *ArenaEngine) TriggerHouseClick() bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.house.sleeping {
		e.house.sleeping = false
		e.house.shakeTimer = 0.6
		e.mode = "boss"
		e.spawnBossLocked()
		e.boss.x = e.house.x - 65
		e.boss.y = e.house.y - 35
		e.boss.petX = e.boss.x + 36
		e.boss.petY = e.boss.y + 18
		e.boss.vz = 320
		e.boss.aiState = "patrol"
		e.boss.petActive = true
		e.boss.patrolTimer = 10.0
		e.boss.patrolX = types.ArenaWidth * 0.35
		e.boss.patrolY = types.ArenaHeight * 0.45
		e.boss.actionText = "🐾 WALKING DOGGY!"
		e.boss.actionTimer = 2.2
		e.emit("spawn", e.boss.actionText, e.boss.element, e.boss.x, e.boss.y-40, 0)
		e.activateBossFightInPlaceLocked()
		return true
	}
	if e.boss != nil && e.boss.hp > 0 && e.boss.clickCD <= 0 {
		e.boss.clickCD = bossClickCD
		e.boss.vz = 420.0
		e.executeRandomBossActionLocked("CLICK! ")
		return true
	}
	return false
}

// TriggerBossClick makes the Boss jump and execute a random Boss action when clicked.
func (e *ArenaEngine) TriggerBossClick() bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	if e.mode != "boss" || e.boss == nil || e.boss.hp <= 0 {
		return false
	}
	if e.boss.clickCD > 0 {
		return false
	}
	e.boss.clickCD = bossClickCD
	e.boss.vz = 420.0
	e.executeRandomBossActionLocked("CLICK! ")
	return true
}

func (e *ArenaEngine) executeRandomBossActionLocked(prefix string) {
	b := e.boss
	if b == nil {
		return
	}
	// Before eating the Fire Flower, Boss fights like a normal character (single aimed shot)
	if b.flowerTimer <= 0 {
		dirX, dirY := b.facingX, b.facingY
		if math.Hypot(dirX, dirY) < 0.01 {
			dirX, dirY = 1, 0
		}
		e.nextProjID++
		e.projectiles = append(e.projectiles, &projectile{
			id:        fmt.Sprintf("bp%d", e.nextProjID),
			ownerID:   b.id,
			element:   b.element,
			x:         b.x + dirX*(playerRadius+8),
			y:         b.y + dirY*(playerRadius+8),
			vx:        dirX * 440,
			vy:        dirY * 440,
			radius:    14,
			damage:    12,
			knockback: 150,
			life:      1.3,
		})
		if prefix != "" {
			b.actionText = prefix + "HOP!"
			b.actionTimer = 1.2
		}
		return
	}

	dmgMult := 1.6
	projElem := "fire"
	action := e.rng.Intn(4)
	switch action {
	case 0:
		b.actionText = prefix + "NOVA BLAST!"
		b.actionTimer = 1.8
		for i := 0; i < 8; i++ {
			ang := float64(i) * (2 * math.Pi / 8.0)
			e.nextProjID++
			e.projectiles = append(e.projectiles, &projectile{
				id:        fmt.Sprintf("bp%d", e.nextProjID),
				ownerID:   b.id,
				element:   projElem,
				x:         b.x + math.Cos(ang)*(bossRadius+6),
				y:         b.y + math.Sin(ang)*(bossRadius+6),
				vx:        math.Cos(ang) * 380,
				vy:        math.Sin(ang) * 380,
				radius:    16,
				damage:    int(16.0 * dmgMult),
				knockback: 220,
				life:      1.6,
			})
		}
	case 1:
		b.actionText = prefix + "METEOR SLAM!"
		b.actionTimer = 1.8
		e.screenShake = 0.35
		for _, f := range e.players {
			if f.state == "ko" || f.state == "respawning" {
				continue
			}
			dx := f.x - b.x
			dy := f.y - b.y
			d := math.Hypot(dx, dy)
			if d < 280 && d > 0.1 {
				e.applyDamageLocked(f, b.id, "fire", int(18.0*dmgMult), (dx/d)*320, (dy/d)*320, false)
			}
		}
	case 2:
		b.actionText = prefix + "FURY DASH!"
		b.actionTimer = 1.8
		if len(e.playerOrder) > 0 {
			target := e.players[e.playerOrder[e.rng.Intn(len(e.playerOrder))]]
			if target != nil {
				dx := target.x - b.x
				dy := target.y - b.y
				d := math.Hypot(dx, dy)
				if d > 1 {
					b.vx = (dx / d) * 460
					b.vy = (dy / d) * 460
					b.facingX = dx / d
					b.facingY = dy / d
				}
			}
		}
	case 3:
		b.actionText = prefix + "LOOT DROP!"
		b.actionTimer = 1.8
		e.spawnPickupLocked()
	}
	e.emit("ultimate", b.actionText, b.element, b.x, b.y-60, 0)
}

func (e *ArenaEngine) emit(kind, text, element string, x, y float64, val int) {
	e.nextEventID++
	e.events = append(e.events, types.ArenaEvent{
		ID:      e.nextEventID,
		Kind:    kind,
		Text:    text,
		Element: element,
		X:       x,
		Y:       y,
		Value:   val,
	})
	if len(e.events) > 40 {
		e.events = e.events[len(e.events)-40:]
	}
}

func (e *ArenaEngine) spawnPosition(idx, total int) (float64, float64) {
	slots := max(6, total)
	cx := types.ArenaWidth / 2
	cy := types.ArenaHeight / 2
	angle := (2 * math.Pi * float64(idx%slots)) / float64(slots)
	rx := 250.0
	ry := 170.0
	return cx + math.Cos(angle)*rx, cy + math.Sin(angle)*ry
}

func normalizeElement(el string) string {
	clean := strings.ToLower(strings.TrimSpace(el))
	switch clean {
	case "fire", "water", "grass", "electric", "ice", "psychic", "dragon", "dark", "fighting", "normal":
		return clean
	default:
		return "electric"
	}
}

// JoinPlayer adds or updates a player in the arena.
func (e *ArenaEngine) JoinPlayer(id, name, specie, element string) {
	e.mu.Lock()
	defer e.mu.Unlock()

	if strings.TrimSpace(id) == "" {
		return
	}
	if strings.TrimSpace(name) == "" {
		name = "Player"
	}
	if strings.TrimSpace(specie) == "" {
		specie = "pikachu"
	}
	el := normalizeElement(element)

	if f, exists := e.players[id]; exists {
		f.name = name
		f.specie = strings.ToLower(strings.TrimSpace(specie))
		f.element = el
		if f.state == "ko" && e.phase == "warm_up" {
			f.state = "idle"
			f.hp = f.maxHP
			f.hearts = f.maxHearts
		}
		return
	}

	idx := len(e.playerOrder)
	x, y := e.spawnPosition(idx, idx+1)
	state := "idle"
	shield := 0.0
	if e.phase == "fighting" {
		state = "active"
		shield = 2.5 // drop-in entry shield
	}
	f := &fighter{
		id:         id,
		name:       name,
		specie:     strings.ToLower(strings.TrimSpace(specie)),
		element:    el,
		x:          x,
		y:          y,
		facingX:    1,
		facingY:    0,
		hp:         100,
		maxHP:      100,
		hearts:     3,
		maxHearts:  3,
		state:      state,
		shieldTimer: shield,
		colorIndex: idx % 8,
	}
	e.players[id] = f
	e.playerOrder = append(e.playerOrder, id)
	e.emit("spawn", name+" joined!", el, x, y, 0)

	minToStart := 2
	if e.mode == "boss" {
		minToStart = 1
		if e.boss == nil {
			e.spawnBossLocked()
		}
	}
	if e.phase == "warm_up" && len(e.players) >= minToStart {
		e.startCountdownLocked()
	}
}

func (e *ArenaEngine) LeavePlayer(id string) {
	e.mu.Lock()
	defer e.mu.Unlock()
	if _, ok := e.players[id]; !ok {
		return
	}
	delete(e.players, id)
	filtered := e.playerOrder[:0]
	for _, pid := range e.playerOrder {
		if pid != id {
			filtered = append(filtered, pid)
		}
	}
	e.playerOrder = filtered
	minToStay := 2
	if e.mode == "boss" {
		minToStay = 1
	}
	if len(e.players) == 0 {
		e.phase = "warm_up"
		e.phaseTimer = 0
		e.mode = "pvp"
		e.boss = nil
		e.house.sleeping = true
	} else if len(e.players) < minToStay && (e.phase == "countdown" || e.phase == "fighting") {
		e.phase = "warm_up"
		e.phaseTimer = 0
	}
}

func (e *ArenaEngine) SetMoveInput(id string, dx, dy float64) {
	e.mu.Lock()
	defer e.mu.Unlock()
	f, ok := e.players[id]
	if !ok {
		return
	}
	if math.IsNaN(dx) || math.IsInf(dx, 0) {
		dx = 0
	}
	if math.IsNaN(dy) || math.IsInf(dy, 0) {
		dy = 0
	}
	mag := math.Hypot(dx, dy)
	if mag > 1.0 {
		dx /= mag
		dy /= mag
	}
	if mag > 0.05 {
		f.inputX = dx
		f.inputY = dy
		f.facingX = dx / mag
		f.facingY = dy / mag
		if f.state == "idle" {
			f.state = "active"
		}
	} else {
		f.inputX = 0
		f.inputY = 0
	}
}

func (e *ArenaEngine) TriggerAttack(id string) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	f, ok := e.players[id]
	if !ok || f.state == "ko" || f.state == "respawning" || f.stunTimer > 0 || f.attackCD > 0 {
		return false
	}
	if e.phase == "countdown" || e.phase == "ended" {
		return false
	}
	if f.state == "idle" {
		f.state = "active"
	}
	f.attackCD = basicAttackCD
	f.idleCombatSec = 0

	// If player is standing on an active dirt mound near the Minicasa and digCD == 0, excavate player-only loot!
	for _, m := range e.mounds {
		if m.respawnTimer > 0 || m.kind == "boss_evo" {
			continue
		}
		mx := e.house.x + m.offsetX
		my := e.house.y + m.offsetY
		if math.Hypot(f.x-mx, f.y-my) <= 44 && f.digCD <= 0 {
			f.digCD = 4.0
			m.diggingTimer = 0.5
			m.respawnTimer = 14.0
			e.excavatePlayerLootLocked(f, m.kind, mx, my)
			// Noise risk: mound closest to house (m1) or 25% chance wakes the Boss!
			if e.house.sleeping && (m.id == "m1" || e.rng.Intn(4) == 0) {
				e.house.sleeping = false
				e.house.shakeTimer = 0.7
				e.mode = "boss"
				e.spawnBossLocked()
				e.boss.x = e.house.x - 65
				e.boss.y = e.house.y - 35
				e.boss.vz = 320
				e.boss.aiState = "fight"
				e.boss.petActive = false
				e.boss.actionText = "THIEF IN MY YARD!"
				e.boss.actionTimer = 2.2
				e.emit("ultimate", "THIEF IN MY YARD!", "dragon", e.house.x, e.house.y-50, 0)
				e.activateBossFightInPlaceLocked()
			}
			return true
		}
	}

	dirX, dirY := e.aimAssistLocked(f, 480.0, 35.0)
	speed := 520.0
	dmg := 14
	rad := 14.0
	kb := 160.0
	switch f.element {
	case "electric":
		speed = 660.0
		dmg = 13
	case "fire":
		speed = 500.0
		dmg = 14
	case "water":
		rad = 18.0
		kb = 250.0
	case "grass":
		speed = 560.0
		dmg = 12
	case "dragon", "fighting":
		speed = 440.0
		rad = 22.0
		dmg = 17
		kb = 220.0
	}

	e.nextProjID++
	e.projectiles = append(e.projectiles, &projectile{
		id:        fmt.Sprintf("p%d", e.nextProjID),
		ownerID:   f.id,
		element:   f.element,
		x:         f.x + dirX*(playerRadius+8),
		y:         f.y + dirY*(playerRadius+8),
		vx:        dirX * speed,
		vy:        dirY * speed,
		radius:    rad,
		damage:    dmg,
		knockback: kb,
		life:      1.3,
	})
	return true
}

func (e *ArenaEngine) TriggerUltimate(id string) bool {
	e.mu.Lock()
	defer e.mu.Unlock()
	f, ok := e.players[id]
	if !ok || f.state == "ko" || f.state == "respawning" || f.rage < 100 {
		return false
	}
	if e.phase == "countdown" || e.phase == "ended" {
		return false
	}
	f.rage = 0
	f.idleCombatSec = 0
	e.screenShake = 0.35

	dirX, dirY := e.aimAssistLocked(f, 650.0, 50.0)
	e.nextProjID++
	e.projectiles = append(e.projectiles, &projectile{
		id:         fmt.Sprintf("u%d", e.nextProjID),
		ownerID:    f.id,
		element:    f.element,
		x:          f.x + dirX*(playerRadius+14),
		y:          f.y + dirY*(playerRadius+14),
		vx:         dirX * 620.0,
		vy:         dirY * 620.0,
		radius:     34.0,
		damage:     38,
		knockback:  340.0,
		life:       1.6,
		isUltimate: true,
	})
	e.emit("ultimate", f.name+" ULTRA!", f.element, f.x, f.y-30, 38)
	return true
}

var evolveMap = map[string]string{
	"pichu":       "pikachu",
	"pikachu":     "raichu",
	"charmander":  "charmeleon",
	"charmeleon":  "charizard",
	"squirtle":    "wartortle",
	"wartortle":   "blastoise",
	"bulbasaur":   "ivysaur",
	"ivysaur":     "venusaur",
	"chimchar":    "monferno",
	"monferno":    "infernape",
	"gastly":      "haunter",
	"haunter":     "gengar",
	"riolu":       "lucario",
	"eevee":       "sylveon",
	"torchic":     "combusken",
	"combusken":   "blaziken",
	"mudkip":      "marshtomp",
	"marshtomp":   "swampert",
	"treecko":     "grovyle",
	"grovyle":     "sceptile",
	"shinx":       "luxio",
	"luxio":       "luxray",
	"togepi":      "togetic",
	"snivy":       "servine",
	"tepig":       "pignite",
	"oshawott":    "samurott",
	"turtwig":     "torterra",
	"grotle":      "torterra",
	"piplup":      "empoleon",
	"zorua":       "zoroark",
	"zorua_hisui": "zoroark_hisui",
}

func (e *ArenaEngine) excavatePlayerLootLocked(f *fighter, kind string, mx, my float64) {
	switch kind {
	case "red":
		if next, ok := evolveMap[f.specie]; ok {
			f.specie = next
			f.hp = min(f.maxHP, f.hp+25)
			f.shieldTimer = 2.5
			e.emit("ultimate", "💎 EVOLVED!", f.element, mx, my-32, 0)
			return
		}
		f.rage = 100
		f.shieldTimer = 3.0
		e.emit("pickup", "💎 MAX FURY!", "electric", mx, my-32, 100)
	case "green":
		f.hp = min(f.maxHP, f.hp+40)
		e.emit("pickup", "💊 +40 HP!", "grass", mx, my-32, 40)
	default: // brown
		f.rage = min(100, f.rage+55)
		e.emit("pickup", "⚡ +FURY!", "electric", mx, my-32, 55)
	}
}

func (e *ArenaEngine) aimAssistLocked(f *fighter, maxDist, maxAngleDeg float64) (float64, float64) {
	fx, fy := f.facingX, f.facingY
	if math.Hypot(fx, fy) < 0.01 {
		fx, fy = 1, 0
	}
	cosLimit := math.Cos(maxAngleDeg * math.Pi / 180.0)
	bestDist := maxDist
	bestX, bestY := fx, fy

	if e.mode == "boss" && e.boss != nil && e.boss.hp > 0 {
		dx := e.boss.x - f.x
		dy := e.boss.y - f.y
		d := math.Hypot(dx, dy)
		if d > 1 && d <= maxDist+120 {
			return dx / d, dy / d
		}
		return bestX, bestY
	}

	for _, other := range e.players {
		if other.id == f.id || other.state == "ko" || other.state == "respawning" {
			continue
		}
		dx := other.x - f.x
		dy := other.y - f.y
		d := math.Hypot(dx, dy)
		if d < 1 || d > bestDist {
			continue
		}
		nx, ny := dx/d, dy/d
		dot := nx*fx + ny*fy
		if dot >= cosLimit {
			bestDist = d
			bestX, bestY = nx, ny
		}
	}
	return bestX, bestY
}

func (e *ArenaEngine) activateBossFightInPlaceLocked() {
	if e.phase == "warm_up" && len(e.players) >= 1 {
		e.phase = "fighting"
		e.phaseTimer = roundDurationSec
		e.pickupTimer = 5.0
		e.matchNumber++
		for _, f := range e.players {
			f.state = "active"
		}
	}
}

func (e *ArenaEngine) startCountdownLocked() {
	e.phase = "countdown"
	e.phaseTimer = countdownDuration
	e.winnerID = ""
	e.winnerName = ""
	e.winnerSpecie = ""
	e.projectiles = nil
	e.pickups = nil
	if e.mode == "boss" {
		e.spawnBossLocked()
	}
	n := len(e.playerOrder)
	for i, pid := range e.playerOrder {
		f := e.players[pid]
		f.x, f.y = e.spawnPosition(i, n)
		f.vx, f.vy = 0, 0
		f.hp = f.maxHP
		f.hearts = f.maxHearts
		f.rage = 0
		f.state = "idle"
		f.shieldTimer = 0
		f.slowTimer = 0
		f.burnTimer = 0
		f.stunTimer = 0
		f.idleCombatSec = 0
		f.kills = 0
		f.damageDealt = 0
	}
	e.emit("countdown", "3..2..1!", "electric", types.ArenaWidth/2, types.ArenaHeight/2, 3)
}

func (e *ArenaEngine) Step(dt float64) {
	if dt <= 0 {
		return
	}
	if dt > 0.1 {
		dt = 0.1
	}

	e.mu.Lock()
	defer e.mu.Unlock()

	if e.screenShake > 0 {
		e.screenShake -= dt
		if e.screenShake < 0 {
			e.screenShake = 0
		}
	}
	if e.house.shakeTimer > 0 {
		e.house.shakeTimer -= dt
	}
	for _, m := range e.mounds {
		if m.diggingTimer > 0 {
			m.diggingTimer -= dt
		}
		if m.respawnTimer > 0 {
			m.respawnTimer -= dt
			if m.respawnTimer <= 0 {
				m.respawnTimer = 0
			}
		}
	}

	switch e.phase {
	case "warm_up":
		minStart := 2
		if e.mode == "boss" {
			minStart = 1
		}
		if len(e.players) >= minStart {
			e.startCountdownLocked()
		}
	case "countdown":
		e.phaseTimer -= dt
		if e.phaseTimer <= 0 {
			e.phase = "fighting"
			e.phaseTimer = roundDurationSec
			e.pickupTimer = 5.0
			e.matchNumber++
			for _, f := range e.players {
				f.state = "active"
			}
			e.emit("countdown", "FIGHT!", "fire", types.ArenaWidth/2, types.ArenaHeight/2, 0)
		}
		return
	case "ended":
		e.phaseTimer -= dt
		if e.phaseTimer <= 0 {
			e.projectiles = nil
			e.pickups = nil
			// When a battle ends, the Boss always returns home to sleep until bothered again.
			if e.mode == "boss" {
				e.mode = "pvp"
				e.boss = nil
				e.house.sleeping = true
			}
			if len(e.players) >= 2 {
				e.startCountdownLocked()
			} else {
				e.phase = "warm_up"
				for _, f := range e.players {
					f.state = "idle"
					f.hp = f.maxHP
					f.hearts = f.maxHearts
					f.rage = 0
				}
			}
		}
		return
	case "fighting":
		e.phaseTimer -= dt
		e.pickupTimer -= dt
		if e.pickupTimer <= 0 {
			e.pickupTimer = pickupInterval
			e.spawnPickupLocked()
		}
	}

	e.stepFightersLocked(dt)
	if e.mode == "boss" {
		e.stepBossLocked(dt)
	}
	e.stepProjectilesLocked(dt)
	e.stepPickupsLocked(dt)

	if e.phase == "fighting" {
		e.checkMatchEndLocked()
	}
}

func (e *ArenaEngine) spawnPickupLocked() {
	if len(e.pickups) >= maxPickups {
		return
	}
	kinds := []string{"berry", "rage_orb", "shield_star"}
	kind := kinds[e.rng.Intn(len(kinds))]
	px := types.WallMargin + 120 + e.rng.Float64()*(types.ArenaWidth-2*(types.WallMargin+120))
	py := types.WallMargin + 90 + e.rng.Float64()*(types.ArenaHeight-2*(types.WallMargin+90))
	e.nextPickupID++
	e.pickups = append(e.pickups, &pickup{
		id:   fmt.Sprintf("pk%d", e.nextPickupID),
		kind: kind,
		x:    px,
		y:    py,
		life: 16.0,
	})
}

func (e *ArenaEngine) stepFightersLocked(dt float64) {
	cx := types.ArenaWidth / 2
	cy := types.ArenaHeight / 2

	for _, f := range e.players {
		if f.attackCD > 0 {
			f.attackCD -= dt
		}
		if f.hitFlashTimer > 0 {
			f.hitFlashTimer -= dt
		}
		if f.shieldTimer > 0 {
			f.shieldTimer -= dt
		}
		if f.slowTimer > 0 {
			f.slowTimer -= dt
		}
		if f.stunTimer > 0 {
			f.stunTimer -= dt
		}
		if f.wallCD > 0 {
			f.wallCD -= dt
		}
		if f.digCD > 0 {
			f.digCD -= dt
		}
		if f.comboTimer > 0 {
			f.comboTimer -= dt
			if f.comboTimer <= 0 {
				f.combo = 0
			}
		}

		// Simple AI steering & firing for spawned practice bots
		if f.isBot && f.state == "active" {
			var tx, ty float64
			hasTarget := false
			if e.mode == "boss" && e.boss != nil && e.boss.hp > 0 {
				tx, ty, hasTarget = e.boss.x, e.boss.y, true
			} else {
				bestD := 1e9
				for _, other := range e.players {
					if other.id == f.id || other.state != "active" {
						continue
					}
					d := math.Hypot(other.x-f.x, other.y-f.y)
					if d < bestD {
						bestD, tx, ty, hasTarget = d, other.x, other.y, true
					}
				}
			}
			if hasTarget {
				dx, dy := tx-f.x, ty-f.y
				d := math.Hypot(dx, dy)
				if d > 190 {
					f.inputX, f.inputY = dx/d, dy/d
				} else if d < 110 && d > 1 {
					f.inputX, f.inputY = -dx/d, -dy/d
				} else {
					f.inputX, f.inputY = -dy/max(1, d)*0.6, dx/max(1, d)*0.6
				}
				if d > 1 {
					f.facingX, f.facingY = dx/d, dy/d
				}
				if f.attackCD <= 0 && (e.phase == "fighting" || e.mode == "boss") {
					if f.rage >= 100 {
						e.mu.Unlock()
						e.TriggerUltimate(f.id)
						e.mu.Lock()
					} else {
						e.mu.Unlock()
						e.TriggerAttack(f.id)
						e.mu.Lock()
					}
				}
			}
		}

		if f.state == "ko" {
			continue
		}
		if f.state == "respawning" {
			f.respawnTimer -= dt
			if f.respawnTimer <= 0 {
				f.state = "active"
				f.hp = f.maxHP
				f.shieldTimer = 2.0
				f.x, f.y = e.spawnPosition(f.colorIndex, max(2, len(e.players)))
				f.vx, f.vy = 0, 0
				e.emit("spawn", f.name+" back!", f.element, f.x, f.y, 0)
			}
			continue
		}

		// Burn DoT
		if f.burnTimer > 0 {
			f.burnTimer -= dt
			f.burnTickTimer -= dt
			if f.burnTickTimer <= 0 {
				f.burnTickTimer = 0.5
				e.applyDamageLocked(f, "", "fire", 3, 0, 0, false)
			}
		}

		spd := moveSpeed
		if f.slowTimer > 0 {
			spd *= 0.65
		}
		if f.stunTimer > 0 {
			spd = 0
		}

		// Apply joystick velocity + decay knockback
		f.vx = f.vx*0.85 + f.inputX*spd*0.15*4.0
		if math.Hypot(f.inputX, f.inputY) > 0.05 && f.stunTimer <= 0 {
			f.vx = f.inputX*spd + f.vx*0.25
			f.vy = f.inputY*spd + f.vy*0.25
		} else {
			f.vx *= 0.86
			f.vy *= 0.86
		}

		// Anti-stalling Center Gravity Magnet
		f.idleCombatSec += dt
		distCenter := math.Hypot(f.x-cx, f.y-cy)
		f.magnetPulled = false
		if e.phase == "fighting" && distCenter > magnetRadius && f.idleCombatSec >= magnetIdleSec {
			f.magnetPulled = true
			nx := (cx - f.x) / distCenter
			ny := (cy - f.y) / distCenter
			f.vx += nx * magnetForce * dt * 3.0
			f.vy += ny * magnetForce * dt * 3.0
		}

		f.x += f.vx * dt
		f.y += f.vy * dt

		// Virtual Walls: clamp + contact damage
		hitWall := false
		minX := types.WallMargin + playerRadius
		maxX := types.ArenaWidth - types.WallMargin - playerRadius
		minY := types.WallMargin + playerRadius
		maxY := types.ArenaHeight - types.WallMargin - playerRadius

		if f.x < minX {
			f.x = minX
			f.vx = math.Abs(f.vx)*0.5 + 90
			hitWall = true
		} else if f.x > maxX {
			f.x = maxX
			f.vx = -math.Abs(f.vx)*0.5 - 90
			hitWall = true
		}
		if f.y < minY {
			f.y = minY
			f.vy = math.Abs(f.vy)*0.5 + 90
			hitWall = true
		} else if f.y > maxY {
			f.y = maxY
			f.vy = -math.Abs(f.vy)*0.5 - 90
			hitWall = true
		}

		if hitWall && e.phase == "fighting" && f.wallCD <= 0 {
			f.wallCD = wallDamageInterval
			e.emit("wall_hit", "WALL!", "fire", f.x, f.y, wallContactDamage)
			e.applyDamageLocked(f, "", "fire", wallContactDamage, 0, 0, false)
		}
	}

	// Soft body separation between fighters
	ids := e.playerOrder
	for i := 0; i < len(ids); i++ {
		a := e.players[ids[i]]
		if a == nil || a.state == "ko" || a.state == "respawning" {
			continue
		}
		for j := i + 1; j < len(ids); j++ {
			b := e.players[ids[j]]
			if b == nil || b.state == "ko" || b.state == "respawning" {
				continue
			}
			dx := b.x - a.x
			dy := b.y - a.y
			d := math.Hypot(dx, dy)
			minSep := playerRadius * 1.8
			if d <= 0.01 {
				a.x -= 12
				b.x += 12
			} else if d < minSep {
				push := (minSep - d) * 0.5
				nx, ny := dx/d, dy/d
				a.x -= nx * push
				a.y -= ny * push
				b.x += nx * push
				b.y += ny * push
			}
		}
	}
}

func (e *ArenaEngine) stepBossLocked(dt float64) {
	b := e.boss
	if b == nil || b.hp <= 0 {
		return
	}
	if b.hitFlashTimer > 0 {
		b.hitFlashTimer -= dt
	}
	if b.clickCD > 0 {
		b.clickCD -= dt
	}
	if b.mushroomTimer > 0 {
		b.mushroomTimer -= dt
		if b.mushroomTimer < 0 {
			b.mushroomTimer = 0
		}
	}
	if b.flowerTimer > 0 {
		b.flowerTimer -= dt
		if b.flowerTimer < 0 {
			b.flowerTimer = 0
		}
	}
	if b.medicineCD > 0 {
		b.medicineCD -= dt
	}
	if b.actionTimer > 0 {
		b.actionTimer -= dt
		if b.actionTimer <= 0 {
			b.actionText = ""
		}
	}

	// Pet doggy trots along behind the Boss when active
	if b.petActive {
		tx := b.x - b.facingX*46
		ty := b.y - b.facingY*46 + 14
		b.petX += (tx - b.petX) * min(1.0, dt*5.0)
		b.petY += (ty - b.petY) * min(1.0, dt*5.0)
	}

	// Jump arc physics (triggered by clicking the Boss!)
	if b.z > 0 || b.vz != 0 {
		b.z += b.vz * dt
		b.vz -= 1150.0 * dt
		if b.z <= 0 {
			b.z = 0
			b.vz = 0
			e.screenShake = 0.25
		}
	}

	// Peaceful stroll alongside players (or solo) until hit or patrol finishes
	if b.aiState == "patrol" {
		if b.patrolTimer > 0 {
			b.patrolTimer -= dt
			dx := b.patrolX - b.x
			dy := b.patrolY - b.y
			d := math.Hypot(dx, dy)
			if d < 45 {
				b.patrolX = 160 + e.rng.Float64()*(types.ArenaWidth-360)
				b.patrolY = 140 + e.rng.Float64()*(types.ArenaHeight-300)
				if b.z == 0 {
					b.vz = 220
				}
			} else {
				nx, ny := dx/d, dy/d
				b.vx = nx * 165.0
				b.vy = ny * 165.0
				b.facingX, b.facingY = nx, ny
			}
			if b.patrolTimer <= 0 {
				b.returning = true
				b.actionText = "GOING HOME..."
				b.actionTimer = 2.0
			}
		} else if b.returning {
			dx := (e.house.x - 20) - b.x
			dy := (e.house.y - 10) - b.y
			d := math.Hypot(dx, dy)
			if d < 36 {
				e.house.sleeping = true
				e.mode = "pvp"
				e.boss = nil
				return
			}
			nx, ny := dx/d, dy/d
			b.vx = nx * 185.0
			b.vy = ny * 185.0
			b.facingX, b.facingY = nx, ny
		}
		b.x += b.vx * dt
		b.y += b.vy * dt
		return
	}

	// Handle Boss protecting pet or going to a garden dirt mound to dig Mushroom/Flower/Medicine
	if b.aiState == "protect_pet" || b.aiState == "go_dig" {
		tx := e.house.x - 36
		ty := e.house.y - 16
		var targetMound *dirtMound
		if b.aiState == "go_dig" {
			bestM := 1e9
			for _, m := range e.mounds {
				if m.respawnTimer > 0 {
					continue
				}
				if b.digTarget == "evolve" && m.kind != "boss_evo" {
					continue
				}
				if b.digTarget != "evolve" && m.kind == "boss_evo" {
					continue
				}
				mx := e.house.x + m.offsetX
				my := e.house.y + m.offsetY
				if d := math.Hypot(mx-b.x, my-b.y); d < bestM {
					bestM = d
					targetMound = m
					tx = mx
					ty = my
				}
			}
		}
		dx := tx - b.x
		dy := ty - b.y
		d := math.Hypot(dx, dy)
		if d < 42 {
			if b.aiState == "protect_pet" {
				b.petActive = false
				b.aiState = "go_dig"
				b.digTarget = "mushroom"
				b.actionText = "PET SAFE! DIGGING..."
				b.actionTimer = 1.5
			} else {
				b.aiState = "digging"
				b.digTimer = 1.3
				if targetMound != nil {
					targetMound.diggingTimer = 1.3
					targetMound.respawnTimer = 12.0
				} else {
					e.house.shakeTimer = 1.2
				}
				b.actionText = "DIGGING " + strings.ToUpper(b.digTarget) + "!"
				b.actionTimer = 1.4
			}
			b.vx, b.vy = 0, 0
		} else {
			nx, ny := dx/d, dy/d
			b.vx = nx * 240.0
			b.vy = ny * 240.0
			b.facingX, b.facingY = nx, ny
		}
		b.x += b.vx * dt
		b.y += b.vy * dt
		return
	}

	if b.aiState == "digging" {
		b.digTimer -= dt
		if b.digTimer <= 0 {
			switch b.digTarget {
			case "mushroom":
				b.mushroomTimer = 180.0 // 3 minutes giant + defense
				b.vz = 320
				if !e.evolveBossLocked(b) {
					b.actionText = "GIANT MUSHROOM!"
				}
			case "flower":
				b.flowerTimer = 30.0 // 30s fire power
				b.vz = 320
				if !e.evolveBossLocked(b) {
					b.actionText = "FIRE FLOWER!"
				}
			case "evolve":
				b.vz = 360
				if !e.evolveBossLocked(b) {
					b.actionText = "MAX POWER!"
				}
			case "medicine":
				heal := b.maxHP * 30 / 100
				b.hp = min(b.maxHP, b.hp+heal)
				b.medicineCD = 45.0
				b.actionText = fmt.Sprintf("+%d HEAL!", heal)
			}
			b.actionTimer = 2.0
			b.digTarget = ""
			b.aiState = "fight"
		}
		return
	}

	// Check if Boss is losing and should dig for Mushroom (def), Fire Flower (atk), or Medicine (heal)
	if len(e.players) > 0 && b.aiState == "fight" {
		if b.hp < b.maxHP*25/100 && b.medicineCD <= 0 {
			b.aiState = "go_dig"
			b.digTarget = "medicine"
			b.actionText = "NEED MEDICINE!"
			b.actionTimer = 1.5
		} else if b.hp < b.maxHP*55/100 && b.flowerTimer <= 0 {
			b.aiState = "go_dig"
			b.digTarget = "flower"
			b.actionText = "GETTING POWER!"
			b.actionTimer = 1.5
		} else if _, canEvo := evolveMap[b.specie]; canEvo && b.hp < b.maxHP*70/100 {
			b.aiState = "go_dig"
			b.digTarget = "evolve"
			b.actionText = "BOSS EVOLVING!"
			b.actionTimer = 1.5
		} else if b.hp < b.maxHP*85/100 && b.mushroomTimer <= 0 {
			b.aiState = "go_dig"
			b.digTarget = "mushroom"
			b.actionText = "GROWING BIG!"
			b.actionTimer = 1.5
		}
	}

	// Find nearest active player to chase
	var nearest *fighter
	bestD := 1e9
	for _, f := range e.players {
		if f.state == "ko" || f.state == "respawning" {
			continue
		}
		d := math.Hypot(f.x-b.x, f.y-b.y)
		if d < bestD {
			bestD = d
			nearest = f
		}
	}
	if nearest != nil && bestD > 75 {
		nx := (nearest.x - b.x) / bestD
		ny := (nearest.y - b.y) / bestD
		b.vx = b.vx*0.85 + nx*135.0*0.15
		b.vy = b.vy*0.85 + ny*135.0*0.15
		b.facingX = nx
		b.facingY = ny
	} else {
		b.vx *= 0.88
		b.vy *= 0.88
	}

	b.x += b.vx * dt
	b.y += b.vy * dt
	minX := types.WallMargin + bossRadius
	maxX := types.ArenaWidth - types.WallMargin - bossRadius
	minY := types.WallMargin + bossRadius
	maxY := types.ArenaHeight - types.WallMargin - bossRadius
	if b.x < minX {
		b.x = minX
	} else if b.x > maxX {
		b.x = maxX
	}
	if b.y < minY {
		b.y = minY
	} else if b.y > maxY {
		b.y = maxY
	}

	if e.phase == "fighting" {
		b.aiTimer -= dt
		if b.aiTimer <= 0 {
			b.aiTimer = 2.4
			e.executeRandomBossActionLocked("")
		}
	}
}

func (e *ArenaEngine) stepProjectilesLocked(dt float64) {
	kept := e.projectiles[:0]
	for _, p := range e.projectiles {
		p.x += p.vx * dt
		p.y += p.vy * dt
		p.life -= dt
		if p.life <= 0 || p.x < 0 || p.x > types.ArenaWidth || p.y < 0 || p.y > types.ArenaHeight {
			continue
		}

		hit := false
		// Hitting the corner Minicasa while the Boss is sleeping wakes the Boss up!
		if e.mode == "pvp" && e.house.sleeping && p.ownerID != "boss_1" {
			if math.Hypot(e.house.x-p.x, e.house.y-p.y) <= houseRadius+p.radius {
				hit = true
				e.house.sleeping = false
				e.house.shakeTimer = 0.6
				e.mode = "boss"
				e.spawnBossLocked()
				e.boss.x = e.house.x - 70
				e.boss.y = e.house.y - 40
				e.boss.vz = 340
				e.boss.actionText = "WHO WOKE ME UP?!"
				e.boss.actionTimer = 2.2
				e.screenShake = 0.4
				e.emit("ultimate", "WHO WOKE ME UP?!", "dragon", e.house.x, e.house.y-50, 0)
				e.activateBossFightInPlaceLocked()
			}
		}

		// In boss mode, player projectiles hit the Boss (co-op friendly fire off)
		if !hit && e.mode == "boss" && e.boss != nil && e.boss.hp > 0 && p.ownerID != e.boss.id {
			hitRad := bossRadius
			if e.boss.mushroomTimer <= 0 {
				hitRad = playerRadius + 4
			}
			if math.Hypot(e.boss.x-p.x, e.boss.y-p.y) <= hitRad+p.radius {
				hit = true
				dmg := p.damage
				if e.boss.mushroomTimer > 0 {
					dmg = max(1, int(float64(dmg)*0.45)) // 55% Mushroom defense reduction
				}
				e.boss.hp = max(0, e.boss.hp-dmg)
				e.boss.hitFlashTimer = 0.16
				if e.boss.petActive {
					e.boss.aiState = "protect_pet"
					e.boss.actionText = "PROTECT PET!"
					e.boss.actionTimer = 2.0
				}
				e.emit("damage", fmt.Sprintf("-%d", dmg), p.element, e.boss.x, e.boss.y-40, dmg)
				if owner, ok := e.players[p.ownerID]; ok {
					owner.idleCombatSec = 0
					owner.damageDealt += p.damage
					if !p.isUltimate {
						owner.rage = min(100, owner.rage+24)
					}
					if p.element == "grass" {
						owner.hp = min(owner.maxHP, owner.hp+4)
					}
				}
			}
		} else {
			for _, target := range e.players {
				if target.id == p.ownerID || target.state == "ko" || target.state == "respawning" {
					continue
				}
				if math.Hypot(target.x-p.x, target.y-p.y) <= playerRadius+p.radius {
					hit = true
					speed := math.Hypot(p.vx, p.vy)
					kx, ky := 0.0, 0.0
					if speed > 1 {
						kx = (p.vx / speed) * p.knockback
						ky = (p.vy / speed) * p.knockback
					}
					e.applyDamageLocked(target, p.ownerID, p.element, p.damage, kx, ky, p.isUltimate)
					if owner, ok := e.players[p.ownerID]; ok {
						owner.idleCombatSec = 0
						if !p.isUltimate {
							owner.rage = min(100, owner.rage+24)
						}
						if p.element == "grass" {
							owner.hp = min(owner.maxHP, owner.hp+4)
						}
					}
					if p.element == "fire" {
						target.burnTimer = 1.5
					} else if p.element == "ice" {
						target.slowTimer = 1.5
					} else if p.element == "electric" {
						target.stunTimer = 0.2
					}
					break
				}
			}
		}
		if !hit || p.isUltimate {
			kept = append(kept, p)
		}
	}
	e.projectiles = kept
}

func (e *ArenaEngine) applyDamageLocked(target *fighter, attackerID, element string, dmg int, kx, ky float64, isUlt bool) {
	if target.shieldTimer > 0 {
		e.emit("damage", "SHIELD!", element, target.x, target.y-24, 0)
		return
	}
	if e.phase == "warm_up" {
		// Warm-up allows playful hits with knockback & rage, no HP loss
		target.vx += kx
		target.vy += ky
		target.hitFlashTimer = 0.15
		e.emit("damage", "PRACTICE", element, target.x, target.y-24, 0)
		return
	}

	target.hp -= dmg
	if e.rng.Float64() < 0.15 {
		critBonus := max(1, dmg/2)
		target.hp -= critBonus
		dmg += critBonus
		e.emit("damage", "CRIT!", element, target.x+16, target.y-42, critBonus)
	}
	mult := ElementalMultiplier(element, target.element)
	if mult > 1.0 {
		bonus := max(1, int(float64(dmg)*0.25))
		target.hp -= bonus
		dmg += bonus
		e.emit("damage", "SUPER!", element, target.x-16, target.y-42, bonus)
	}
	target.vx += kx
	target.vy += ky
	target.hitFlashTimer = 0.18
	target.idleCombatSec = 0
	target.rage = min(100, target.rage+8)
	if attackerID != "" {
		target.lastHitBy = attackerID
		if atk, ok := e.players[attackerID]; ok {
			atk.damageDealt += dmg
			atk.combo++
			atk.comboTimer = 3.0
			if atk.combo >= 3 {
				e.emit("damage", fmt.Sprintf("%dx COMBO!", atk.combo), element, atk.x, atk.y-48, atk.combo)
			}
		}
	}
	label := fmt.Sprintf("-%d", dmg)
	if isUlt {
		label = fmt.Sprintf("-%d!!", dmg)
	}
	e.emit("damage", label, element, target.x, target.y-28, dmg)

	if target.hp <= 0 {
		target.hp = 0
		target.hearts--
		if killerID := target.lastHitBy; killerID != "" {
			if killer, ok := e.players[killerID]; ok {
				killer.kills++
			}
		}
		if target.hearts <= 0 {
			target.state = "ko"
			e.emit("ko", target.name+" KO!", element, target.x, target.y, 0)
		} else {
			target.state = "respawning"
			target.respawnTimer = respawnDuration
			e.emit("ko", fmt.Sprintf("%s ♥%d", target.name, target.hearts), element, target.x, target.y, target.hearts)
		}
	}
}

func (e *ArenaEngine) stepPickupsLocked(dt float64) {
	kept := e.pickups[:0]
	for _, pk := range e.pickups {
		pk.life -= dt
		if pk.life <= 0 {
			continue
		}
		picked := false
		for _, f := range e.players {
			if f.state == "ko" || f.state == "respawning" {
				continue
			}
			if math.Hypot(f.x-pk.x, f.y-pk.y) <= playerRadius+22 {
				picked = true
				switch pk.kind {
				case "berry":
					f.hp = min(f.maxHP, f.hp+30)
					e.emit("pickup", "+30 HP", "grass", pk.x, pk.y, 30)
				case "rage_orb":
					f.rage = min(100, f.rage+45)
					e.emit("pickup", "+FURY!", "electric", pk.x, pk.y, 45)
				case "shield_star":
					f.shieldTimer = 3.5
					e.emit("pickup", "SHIELD!", "ice", pk.x, pk.y, 3)
				}
				break
			}
		}
		if !picked {
			kept = append(kept, pk)
		}
	}
	e.pickups = kept
}

func (e *ArenaEngine) checkMatchEndLocked() {
	alive := make([]*fighter, 0, len(e.players))
	for _, f := range e.players {
		if f.state != "ko" {
			alive = append(alive, f)
		}
	}
	if e.mode == "boss" {
		if e.boss != nil && e.boss.hp <= 0 {
			sort.Slice(alive, func(i, j int) bool {
				return alive[i].damageDealt > alive[j].damageDealt
			})
			var mvp *fighter
			if len(alive) > 0 {
				mvp = alive[0]
			}
			e.finishMatchLocked(mvp)
			return
		}
		if len(alive) == 0 || e.phaseTimer <= 0 {
			e.phase = "ended"
			e.phaseTimer = endedDuration
			e.winnerID = "boss"
			e.winnerName = "MEGA BOSS"
			e.emit("match_end", "MEGA BOSS WINS!", "dragon", types.ArenaWidth/2, types.ArenaHeight/2, 0)
			return
		}
		return
	}

	if len(e.players) >= 2 && len(alive) <= 1 {
		var win *fighter
		if len(alive) == 1 {
			win = alive[0]
		}
		e.finishMatchLocked(win)
		return
	}
	if e.phaseTimer <= 0 && len(alive) >= 1 {
		sort.Slice(alive, func(i, j int) bool {
			if alive[i].hearts != alive[j].hearts {
				return alive[i].hearts > alive[j].hearts
			}
			if alive[i].hp != alive[j].hp {
				return alive[i].hp > alive[j].hp
			}
			return alive[i].damageDealt > alive[j].damageDealt
		})
		e.finishMatchLocked(alive[0])
	}
}

func (e *ArenaEngine) finishMatchLocked(win *fighter) {
	e.phase = "ended"
	e.phaseTimer = endedDuration
	if win != nil {
		e.winnerID = win.id
		e.winnerName = win.name
		e.winnerSpecie = win.specie
		e.winnerKills = win.kills
		e.winnerDmg = win.damageDealt
		e.emit("match_end", win.name+" WINS!", win.element, types.ArenaWidth/2, types.ArenaHeight/2, 1)
	} else {
		e.winnerKills = 0
		e.winnerDmg = 0
		e.emit("match_end", "DRAW!", "normal", types.ArenaWidth/2, types.ArenaHeight/2, 0)
	}
}

func (e *ArenaEngine) Snapshot() types.ArenaSnapshot {
	e.mu.Lock()
	defer e.mu.Unlock()

	players := make([]types.PlayerView, 0, len(e.playerOrder))
	magnetActive := false
	for _, pid := range e.playerOrder {
		f := e.players[pid]
		if f.magnetPulled {
			magnetActive = true
		}
		nearKind := ""
		if f.digCD <= 0 {
			for _, m := range e.mounds {
				if m.respawnTimer > 0 || m.kind == "boss_evo" {
					continue
				}
				mx := e.house.x + m.offsetX
				my := e.house.y + m.offsetY
				if math.Hypot(f.x-mx, f.y-my) <= 44 {
					nearKind = m.kind
					break
				}
			}
		}
		players = append(players, types.PlayerView{
			ID:            f.id,
			Name:          f.name,
			Specie:        f.specie,
			Element:       f.element,
			X:             f.x,
			Y:             f.y,
			VX:            f.vx,
			VY:            f.vy,
			FacingX:       f.facingX,
			FacingY:       f.facingY,
			HP:            f.hp,
			MaxHP:         f.maxHP,
			Hearts:        f.hearts,
			MaxHearts:     f.maxHearts,
			Rage:          f.rage,
			State:         f.state,
			UltReady:      f.rage >= 100,
			Shielded:      f.shieldTimer > 0,
			Slowed:        f.slowTimer > 0,
			Burned:        f.burnTimer > 0,
			MagnetPulled:  f.magnetPulled,
			HitFlash:      f.hitFlashTimer > 0,
			Kills:         f.kills,
			DamageDealt:   f.damageDealt,
			ColorIndex:    f.colorIndex,
			NearMoundKind: nearKind,
			RespawnSec:    math.Max(0, f.respawnTimer),
			Combo:         f.combo,
		})
	}

	projs := make([]types.ProjectileView, 0, len(e.projectiles))
	for _, p := range e.projectiles {
		projs = append(projs, types.ProjectileView{
			ID:         p.id,
			OwnerID:    p.ownerID,
			Element:    p.element,
			X:          p.x,
			Y:          p.y,
			VX:         p.vx,
			VY:         p.vy,
			Radius:     p.radius,
			IsUltimate: p.isUltimate,
		})
	}

	pks := make([]types.PickupView, 0, len(e.pickups))
	for _, pk := range e.pickups {
		pks = append(pks, types.PickupView{
			ID:   pk.id,
			Kind: pk.kind,
			X:    pk.x,
			Y:    pk.y,
		})
	}

	evts := make([]types.ArenaEvent, len(e.events))
	copy(evts, e.events)

	timeLeft := 0
	cdSec := 0
	if e.phase == "fighting" {
		timeLeft = int(math.Ceil(e.phaseTimer))
	} else if e.phase == "countdown" {
		cdSec = int(math.Ceil(e.phaseTimer))
	}

	var bossView *types.BossView
	if e.mode == "boss" && e.boss != nil {
		sc := 1.0
		if e.boss.mushroomTimer > 0 {
			sc = 4.0
		}
		bossView = &types.BossView{
			ID:          e.boss.id,
			Name:        e.boss.name,
			Specie:      e.boss.specie,
			Element:     e.boss.element,
			X:           e.boss.x,
			Y:           e.boss.y,
			Z:           e.boss.z,
			FacingX:     e.boss.facingX,
			FacingY:     e.boss.facingY,
			HP:          e.boss.hp,
			MaxHP:       e.boss.maxHP,
			Scale:       sc,
			MushroomSec: e.boss.mushroomTimer,
			FlowerSec:   e.boss.flowerTimer,
			DiggingItem: e.boss.digTarget,
			PetActive:   e.boss.petActive,
			PetSpecie:   e.boss.petSpecie,
			PetX:        e.boss.petX,
			PetY:        e.boss.petY,
			HitFlash:    e.boss.hitFlashTimer > 0,
			ActionText:  e.boss.actionText,
			Enraged:     e.boss.hp > 0 && e.boss.hp*100 <= e.boss.maxHP*35,
		}
	}

	houseView := &types.HouseView{
		X:        e.house.x,
		Y:        e.house.y,
		Sleeping: e.house.sleeping,
		Shaking:  e.house.shakeTimer > 0,
	}

	mounds := make([]types.MoundView, 0, len(e.mounds))
	for _, m := range e.mounds {
		mounds = append(mounds, types.MoundView{
			ID:      m.id,
			X:       e.house.x + m.offsetX,
			Y:       e.house.y + m.offsetY,
			Kind:    m.kind,
			Empty:   m.respawnTimer > 0,
			Digging: m.diggingTimer > 0,
		})
	}

	return types.ArenaSnapshot{
		Type:         "ARENA_STATE",
		HostName:     e.hostName,
		Mode:         e.mode,
		Phase:        e.phase,
		TimeLeftSec:  timeLeft,
		CountdownSec: cdSec,
		WinnerID:     e.winnerID,
		WinnerName:   e.winnerName,
		WinnerSpecie: e.winnerSpecie,
		WinnerKills:  e.winnerKills,
		WinnerDmg:    e.winnerDmg,
		ScreenShake:  e.screenShake,
		MagnetActive: magnetActive,
		House:        houseView,
		Mounds:       mounds,
		Boss:         bossView,
		Players:      players,
		Projectiles:  projs,
		Pickups:      pks,
		RecentEvents: evts,
		MatchNumber:  e.matchNumber,
	}
}
