package engine

import (
	"math"
	"testing"
	"wpokemon-kids-arena/types"
)

func TestWarmUpToFightingAndMovement(t *testing.T) {
	eng := NewArenaEngine("TestHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	snap := eng.Snapshot()
	if snap.Phase != "warm_up" || len(snap.Players) != 1 {
		t.Fatalf("expected warm_up with 1 player, got phase=%s players=%d", snap.Phase, len(snap.Players))
	}

	eng.JoinPlayer("p2", "Mia", "charmander", "fire")
	snap = eng.Snapshot()
	if snap.Phase != "countdown" || len(snap.Players) != 2 {
		t.Fatalf("expected countdown with 2 players, got phase=%s players=%d", snap.Phase, len(snap.Players))
	}

	// Advance past 3s countdown
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}
	snap = eng.Snapshot()
	if snap.Phase != "fighting" {
		t.Fatalf("expected fighting phase after countdown, got %s", snap.Phase)
	}

	startX := snap.Players[0].X
	eng.SetMoveInput("p1", 1.0, 0.0)
	for i := 0; i < 10; i++ {
		eng.Step(0.05)
	}
	snap = eng.Snapshot()
	if snap.Players[0].X <= startX {
		t.Fatalf("expected p1 to move right, startX=%.2f nowX=%.2f", startX, snap.Players[0].X)
	}
}

func TestVirtualWallsAndGravityMagnet(t *testing.T) {
	eng := NewArenaEngine("TestHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.JoinPlayer("p2", "Mia", "squirtle", "water")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}

	// Push p1 into top wall (starts at y=360, unobstructed path to y=78)
	eng.SetMoveInput("p1", 0.0, -1.0)
	for i := 0; i < 60; i++ {
		eng.Step(0.05)
	}
	snap := eng.Snapshot()
	p1 := snap.Players[0]
	if p1.Y < types.WallMargin {
		t.Fatalf("expected p1 clamped inside wall margin, got y=%.2f", p1.Y)
	}
	if p1.HP >= p1.MaxHP {
		t.Fatalf("expected wall contact damage, hp=%d max=%d", p1.HP, p1.MaxHP)
	}

	// Place p1 in corner (distCenter > 500px) and idle for 4.5s -> gravity magnet should engage
	eng.SetMoveInput("p1", 0, 0)
	eng.mu.Lock()
	eng.players["p1"].x = 1150
	eng.players["p1"].y = 120
	eng.players["p1"].vx = 0
	eng.players["p1"].vy = 0
	eng.players["p1"].idleCombatSec = 0
	eng.mu.Unlock()
	magnetEngaged := false
	for i := 0; i < 50; i++ {
		eng.Step(0.1)
		if eng.Snapshot().Players[0].MagnetPulled {
			magnetEngaged = true
			break
		}
	}
	if !magnetEngaged {
		t.Fatalf("expected gravity magnet to engage for stalling player near wall")
	}
}

func TestAttackRageAndUltimate(t *testing.T) {
	eng := NewArenaEngine("TestHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.JoinPlayer("p2", "Mia", "bulbasaur", "grass")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}

	// Position p1 facing p2 directly
	eng.mu.Lock()
	eng.players["p1"].x = 400
	eng.players["p1"].y = 360
	eng.players["p1"].facingX = 1
	eng.players["p1"].facingY = 0
	eng.players["p2"].x = 520
	eng.players["p2"].y = 360
	eng.mu.Unlock()

	if eng.TriggerUltimate("p1") {
		t.Fatalf("ultimate should not fire with 0 rage")
	}

	// Fire 5 basic attacks to charge rage to 100
	for hit := 0; hit < 5; hit++ {
		if !eng.TriggerAttack("p1") {
			t.Fatalf("expected basic attack %d to fire", hit)
		}
		for i := 0; i < 10; i++ {
			eng.Step(0.05)
		}
		// Keep p2 alive & in range
		eng.mu.Lock()
		eng.players["p2"].x = 520
		eng.players["p2"].y = 360
		eng.players["p2"].hp = 100
		eng.players["p2"].hearts = 3
		eng.players["p2"].state = "active"
		eng.mu.Unlock()
	}

	snap := eng.Snapshot()
	if snap.Players[0].Rage < 100 || !snap.Players[0].UltReady {
		t.Fatalf("expected rage=100 and UltReady=true, got rage=%d", snap.Players[0].Rage)
	}

	if !eng.TriggerUltimate("p1") {
		t.Fatalf("expected ultimate to fire at 100 rage")
	}
	snap = eng.Snapshot()
	if snap.Players[0].Rage != 0 || math.Abs(snap.ScreenShake) < 0.01 {
		t.Fatalf("expected rage reset and screenShake active after ultimate")
	}
}

func TestBossModeAndClickAction(t *testing.T) {
	eng := NewArenaEngine("BossHost")
	if got := eng.SetMode("boss"); got != "boss" {
		t.Fatalf("expected boss mode, got %s", got)
	}
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}
	snap := eng.Snapshot()
	if snap.Mode != "boss" || snap.Phase != "fighting" || snap.Boss == nil {
		t.Fatalf("expected boss fighting phase with boss present, got mode=%s phase=%s boss=%v", snap.Mode, snap.Phase, snap.Boss)
	}
	if !eng.TriggerBossClick() {
		t.Fatal("expected TriggerBossClick to succeed")
	}
	eng.Step(0.05)
	snap = eng.Snapshot()
	if snap.Boss.Z <= 0 || snap.Boss.ActionText == "" {
		t.Fatalf("expected boss to jump (z>0) and trigger action text, got z=%.2f action=%q", snap.Boss.Z, snap.Boss.ActionText)
	}
}

func TestMinicasaWakesBossOnNoise(t *testing.T) {
	eng := NewArenaEngine("HouseHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.JoinPlayer("p2", "Mia", "charizard", "fire")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}
	if eng.Snapshot().Mode != "pvp" || !eng.Snapshot().House.Sleeping {
		t.Fatalf("expected pvp mode with sleeping house initially")
	}

	// Position p1 near the corner Minicasa and fire an attack at it
	eng.mu.Lock()
	eng.players["p1"].x = eng.house.x - 100
	eng.players["p1"].y = eng.house.y
	eng.players["p1"].facingX = 1
	eng.players["p1"].facingY = 0
	eng.mu.Unlock()

	eng.TriggerAttack("p1")
	for i := 0; i < 15; i++ {
		eng.Step(0.05)
	}
	snap := eng.Snapshot()
	if snap.Mode != "boss" || snap.House.Sleeping || snap.Boss == nil {
		t.Fatalf("expected projectile hitting house to wake Boss and switch to boss mode, got mode=%s sleeping=%v boss=%v", snap.Mode, snap.House.Sleeping, snap.Boss)
	}
}

func TestHouseClickPatrolAndReturnWhenNoPlayers(t *testing.T) {
	eng := NewArenaEngine("PatrolHost")
	if !eng.TriggerHouseClick() {
		t.Fatal("expected TriggerHouseClick to wake Boss for patrol")
	}
	snap := eng.Snapshot()
	if snap.Boss == nil || snap.House.Sleeping || !snap.Boss.PetActive || snap.Boss.Scale != 1.0 {
		t.Fatalf("expected normal-size Boss patrolling with pet doggy, got boss=%+v sleeping=%v", snap.Boss, snap.House.Sleeping)
	}
	// Advance ~15s so Boss finishes 8s patrol and walks back home to sleep
	for i := 0; i < 160; i++ {
		eng.Step(0.1)
	}
	snap = eng.Snapshot()
	if !snap.House.Sleeping || snap.Boss != nil {
		t.Fatalf("expected Boss to return home and sleep after patrol, got sleeping=%v boss=%v", snap.House.Sleeping, snap.Boss)
	}
}

func TestBossMushroomAndFireFlowerProgression(t *testing.T) {
	eng := NewArenaEngine("BossProg")
	eng.SetMode("boss")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}
	// Drop Boss HP below 85% -> should dig Mushroom (180s, Scale=4.0)
	eng.mu.Lock()
	eng.boss.hp = eng.boss.maxHP * 70 / 100
	eng.boss.x = eng.house.x - 40
	eng.boss.y = eng.house.y - 20
	eng.mu.Unlock()
	for i := 0; i < 30; i++ {
		eng.Step(0.1)
	}
	snap := eng.Snapshot()
	if snap.Boss.Scale != 4.0 || snap.Boss.MushroomSec <= 0 {
		t.Fatalf("expected Boss to grow 4x giant with Mushroom, got scale=%.1f mushroomSec=%.1f", snap.Boss.Scale, snap.Boss.MushroomSec)
	}
	// Drop Boss HP below 55% -> should dig Fire Flower (30s)
	eng.mu.Lock()
	eng.boss.hp = eng.boss.maxHP * 45 / 100
	eng.boss.x = eng.house.x - 40
	eng.boss.y = eng.house.y - 20
	eng.mu.Unlock()
	for i := 0; i < 30; i++ {
		eng.Step(0.1)
	}
	snap = eng.Snapshot()
	if snap.Boss.FlowerSec <= 0 || snap.Boss.FlowerSec > 30.0 {
		t.Fatalf("expected Boss to acquire 30s Fire Flower, got flowerSec=%.1f", snap.Boss.FlowerSec)
	}
}

func TestPlayerDigsAtBossHouseForHealOrEvolution(t *testing.T) {
	eng := NewArenaEngine("DigLootHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.JoinPlayer("p2", "Mia", "charizard", "fire")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}
	eng.mu.Lock()
	eng.players["p1"].x = eng.house.x + eng.mounds[0].offsetX
	eng.players["p1"].y = eng.house.y + eng.mounds[0].offsetY
	eng.players["p1"].hp = 50
	eng.mu.Unlock()

	if !eng.TriggerAttack("p1") {
		t.Fatal("expected TriggerAttack near house to excavate loot")
	}
	snap := eng.Snapshot()
	if snap.Mode != "boss" || snap.House.Sleeping || snap.Boss == nil {
		t.Fatalf("expected digging at house to wake Boss, got mode=%s sleeping=%v", snap.Mode, snap.House.Sleeping)
	}
	p1 := snap.Players[0]
	if p1.HP <= 50 && p1.Rage == 0 && p1.Specie == "pikachu" {
		t.Fatalf("expected excavated loot (heal, fury, or evolution), got %+v", p1)
	}
}

func TestMoveMoundAndColorLoot(t *testing.T) {
	eng := NewArenaEngine("MoundHost")
	eng.MoveMound("m2", 300, 300) // green mound -> heal
	eng.MoveMound("m3", 500, 300) // red mound -> evolution
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.JoinPlayer("p2", "Mia", "charizard", "fire")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}

	eng.mu.Lock()
	eng.players["p1"].x = 300
	eng.players["p1"].y = 300
	eng.players["p1"].hp = 40
	eng.mu.Unlock()
	eng.TriggerAttack("p1")
	if hp := eng.Snapshot().Players[0].HP; hp != 80 {
		t.Fatalf("expected green mound to heal +40 HP (40->80), got %d", hp)
	}

	eng.mu.Lock()
	eng.players["p1"].digCD = 0
	eng.players["p1"].attackCD = 0
	eng.players["p1"].x = 500
	eng.players["p1"].y = 300
	eng.mu.Unlock()
	eng.TriggerAttack("p1")
	if sp := eng.Snapshot().Players[0].Specie; sp != "raichu" {
		t.Fatalf("expected red mound to evolve pikachu -> raichu, got %s", sp)
	}
}

func TestBossReturnsHomeAfterBattleEnds(t *testing.T) {
	eng := NewArenaEngine("BossReturnHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.JoinPlayer("p2", "Mia", "charizard", "fire")
	eng.SetMode("boss")
	for i := 0; i < 40; i++ {
		eng.Step(0.1)
	}
	eng.mu.Lock()
	eng.boss.hp = 0
	eng.mu.Unlock()
	eng.Step(0.05) // enters ended phase
	if eng.Snapshot().Phase != "ended" {
		t.Fatalf("expected ended phase, got %s", eng.Snapshot().Phase)
	}
	for i := 0; i < 55; i++ {
		eng.Step(0.1)
	}
	snap := eng.Snapshot()
	if snap.Mode != "pvp" || !snap.House.Sleeping || snap.Boss != nil {
		t.Fatalf("expected Boss to return home and sleep after battle ends, got mode=%s sleeping=%v boss=%v", snap.Mode, snap.House.Sleeping, snap.Boss)
	}
}

func TestAttackHouseDoesNotTeleportPlayers(t *testing.T) {
	eng := NewArenaEngine("NoTeleportHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	// Position p1 right in front of the Minicasa in warm_up
	eng.mu.Lock()
	targetX := eng.house.x - 110
	targetY := eng.house.y
	eng.players["p1"].x = targetX
	eng.players["p1"].y = targetY
	eng.players["p1"].facingX = 1
	eng.players["p1"].facingY = 0
	eng.mu.Unlock()

	eng.TriggerAttack("p1")
	for i := 0; i < 10; i++ {
		eng.Step(0.05)
	}
	snap := eng.Snapshot()
	if snap.Mode != "boss" || snap.Phase != "fighting" || snap.House.Sleeping {
		t.Fatalf("expected boss fight to start in place when hitting house, got mode=%s phase=%s sleeping=%v", snap.Mode, snap.Phase, snap.House.Sleeping)
	}
	p1 := snap.Players[0]
	if math.Abs(p1.X-targetX) > 25 || math.Abs(p1.Y-targetY) > 25 {
		t.Fatalf("expected player NOT to teleport to center (wanted near %.1f,%.1f, got %.1f,%.1f)", targetX, targetY, p1.X, p1.Y)
	}
}

func TestRandomBossAndEvolution(t *testing.T) {
	eng := NewArenaEngine("EvoBossHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.SetMode("boss")
	for i := 0; i < 35; i++ {
		eng.Step(0.1)
	}
	b := eng.Snapshot().Boss
	if b == nil || b.Specie == "" {
		t.Fatal("expected random boss specie to be spawned")
	}
	initialSpecie := b.Specie
	eng.mu.Lock()
	eng.boss.aiState = "digging"
	eng.boss.digTarget = "mushroom"
	eng.boss.digTimer = 0.01
	eng.mu.Unlock()
	eng.Step(0.05)
	after := eng.Snapshot().Boss
	if after.Specie == initialSpecie {
		t.Fatalf("expected boss to evolve from %s when digging mushroom, still %s", initialSpecie, after.Specie)
	}
}

func TestBossExclusiveMoundHighHPAndUniqueSpecie(t *testing.T) {
	eng := NewArenaEngine("BossScaleHost")
	eng.JoinPlayer("p1", "Leo", "pikachu", "electric")
	eng.JoinPlayer("p2", "Mia", "charmander", "fire")
	eng.JoinPlayer("p3", "Max", "squirtle", "water")
	eng.JoinPlayer("p4", "Eva", "bulbasaur", "grass")
	eng.SetMode("boss")
	for i := 0; i < 35; i++ {
		eng.Step(0.1)
	}
	b := eng.Snapshot().Boss
	if b == nil || b.MaxHP < 1800 {
		t.Fatalf("expected tanky 4-player Boss HP >= 1800, got %+v", b)
	}
	for _, p := range eng.Snapshot().Players {
		if b.Specie == p.Specie {
			t.Fatalf("expected boss specie %s NOT to match any connected player (%s)", b.Specie, p.Specie)
		}
	}

	// Player cannot dig boss_evo mound (m4)
	eng.mu.Lock()
	m4 := eng.mounds[3]
	eng.players["p1"].x = eng.house.x + m4.offsetX
	eng.players["p1"].y = eng.house.y + m4.offsetY
	eng.players["p1"].digCD = 0
	eng.mu.Unlock()
	eng.TriggerAttack("p1")
	if eng.Snapshot().Players[0].NearMoundKind == "boss_evo" {
		t.Fatal("players should not see boss_evo mound as diggable")
	}

	// Boss evolves when digging m4
	initSp := b.Specie
	eng.mu.Lock()
	eng.boss.aiState = "digging"
	eng.boss.digTarget = "evolve"
	eng.boss.digTimer = 0.01
	eng.mu.Unlock()
	eng.Step(0.05)
	if eng.Snapshot().Boss.Specie == initSp {
		t.Fatalf("expected boss to evolve from %s at boss_evo mound", initSp)
	}
}

func TestElementalMultiplierBotAndReset(t *testing.T) {
	if ElementalMultiplier("electric", "water") != 1.25 {
		t.Fatal("expected electric > water = 1.25")
	}
	if ElementalMultiplier("water", "fire") != 1.25 {
		t.Fatal("expected water > fire = 1.25")
	}
	if ElementalMultiplier("fire", "grass") != 1.25 {
		t.Fatal("expected fire > grass = 1.25")
	}
	if ElementalMultiplier("grass", "electric") != 1.25 {
		t.Fatal("expected grass > electric = 1.25")
	}
	if ElementalMultiplier("fire", "water") != 1.0 {
		t.Fatal("expected fire vs water = 1.0")
	}

	eng := NewArenaEngine("BotHost")
	botID := eng.SpawnBot("pikachu")
	if botID == "" || len(eng.Snapshot().Players) != 1 {
		t.Fatalf("expected 1 spawned bot, got %+v", eng.Snapshot().Players)
	}
	eng.SetMode("boss")
	for i := 0; i < 10; i++ {
		eng.Step(0.05)
	}
	eng.ResetRound()
	snap := eng.Snapshot()
	if snap.Phase != "warm_up" || snap.Mode != "pvp" || len(snap.Players) != 0 {
		t.Fatalf("expected ResetRound to clear bots and return to warm_up/pvp, got %+v", snap)
	}
}
