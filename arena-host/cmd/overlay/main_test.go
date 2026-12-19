package main

import "testing"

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
}
