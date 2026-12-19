package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
	"wpokemon-kids-arena/types"

	"github.com/gorilla/websocket"
)

func TestHubHealthAndWebSocketMultiplayer(t *testing.T) {
	hub := NewHubServer("QA-Host", 47851)
	stopCh := make(chan struct{})
	defer close(stopCh)
	go hub.startSimulationLoop(stopCh)

	ts := httptest.NewServer(newMux(hub))
	defer ts.Close()

	// Check /health
	resp, err := http.Get(ts.URL + "/health")
	if err != nil {
		t.Fatalf("health failed: %v", err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d", resp.StatusCode)
	}

	wsURL := "ws" + strings.TrimPrefix(ts.URL, "http") + "/ws"
	c1, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("ws1 dial failed: %v", err)
	}
	defer c1.Close()

	c2, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("ws2 dial failed: %v", err)
	}
	defer c2.Close()

	_ = c1.WriteJSON(types.ClientMessage{
		Type:       "JOIN_ARENA",
		ClientType: "android_controller",
		PlayerID:   "a1",
		PlayerName: "Leo",
		Specie:     "pikachu",
		Element:    "electric",
	})
	_ = c2.WriteJSON(types.ClientMessage{
		Type:       "JOIN_ARENA",
		ClientType: "android_controller",
		PlayerID:   "a2",
		PlayerName: "Mia",
		Specie:     "charmander",
		Element:    "fire",
	})

	time.Sleep(150 * time.Millisecond)

	statsResp, err := http.Get(ts.URL + "/stats")
	if err != nil {
		t.Fatalf("stats failed: %v", err)
	}
	defer statsResp.Body.Close()
	var snap types.ArenaSnapshot
	if err := json.NewDecoder(statsResp.Body).Decode(&snap); err != nil {
		t.Fatalf("decode stats failed: %v", err)
	}
	if len(snap.Players) != 2 {
		t.Fatalf("expected 2 players in stats, got %d", len(snap.Players))
	}

	// Verify CORS header on /health
	if cors := resp.Header.Get("Access-Control-Allow-Origin"); cors != "*" {
		t.Fatalf("expected CORS Access-Control-Allow-Origin=*, got %q", cors)
	}

	// Verify /bot/spawn and /reset endpoints
	botResp, err := http.Post(ts.URL+"/bot/spawn", "application/json", strings.NewReader(`{"specie":"eevee"}`))
	if err != nil {
		t.Fatalf("bot spawn failed: %v", err)
	}
	botResp.Body.Close()
	if botResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 from /bot/spawn, got %d", botResp.StatusCode)
	}
	resetResp, err := http.Post(ts.URL+"/reset", "application/json", nil)
	if err != nil {
		t.Fatalf("reset failed: %v", err)
	}
	resetResp.Body.Close()
	if resetResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 from /reset, got %d", resetResp.StatusCode)
	}
}
