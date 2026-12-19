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
