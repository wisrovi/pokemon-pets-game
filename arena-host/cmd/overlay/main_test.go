package main

import (
	"testing"
	"wpokemon-kids-arena/types"

	"github.com/hajimehoshi/ebiten/v2"
)

func TestOverlayInitAndSprites(t *testing.T) {
	g := NewOverlayGame(1280, 720)
	if g == nil {
		t.Fatal("expected non-nil OverlayGame")
	}
	frames := g.loadSpriteFrames("pikachu")
	if len(frames[0]) == 0 {
		t.Fatal("expected embedded pikachu sprite frames to load")
	}
	c := elementColor("fire")
	if c.R != 255 {
		t.Fatalf("unexpected fire color: %+v", c)
	}

	// Smoke-test Draw with players, respawning player, mounds, boss, and countdown
	g.mu.Lock()
	g.snap = types.ArenaSnapshot{
		Type:         "ARENA_STATE",
		Mode:         "boss",
		Phase:        "countdown",
		CountdownSec: 3,
		LanIP:        "192.168.1.50",
		House:        &types.HouseView{X: 1180, Y: 620, Sleeping: true},
		Mounds: []types.MoundView{
			{ID: "m1", X: 1100, Y: 610, Kind: "brown"},
			{ID: "m2", X: 1130, Y: 560, Kind: "green"},
			{ID: "m3", X: 1080, Y: 650, Kind: "red"},
		},
		Players: []types.PlayerView{
			{ID: "p1", Name: "Leo", Specie: "pikachu", Element: "electric", X: 300, Y: 300, HP: 90, MaxHP: 100, Hearts: 3, Rage: 100, UltReady: true, State: "active"},
			{ID: "p2", Name: "Mia", Specie: "charmander", Element: "fire", X: 500, Y: 300, State: "respawning", RespawnSec: 2.0},
		},
		Boss: &types.BossView{ID: "boss_1", Name: "Charizard", Specie: "charizard", Element: "fire", X: 700, Y: 350, HP: 200, MaxHP: 1000, Scale: 4.0, Enraged: true},
	}
	g.mu.Unlock()
	canvas := ebiten.NewImage(1280, 720)
	g.Draw(canvas)
}
