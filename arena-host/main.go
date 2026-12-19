package main

import (
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync"
	"time"
	"wpokemon-kids-arena/engine"
	"wpokemon-kids-arena/types"

	"github.com/gorilla/websocket"
)

//go:embed embed_overlay.bin
var embeddedOverlay []byte

var upgrader = websocket.Upgrader{
	CheckOrigin: func(r *http.Request) bool { return true },
}

type wsClient struct {
	conn     *websocket.Conn
	role     string // android_controller, overlay
	playerID string
	writeMu  sync.Mutex
}

func (c *wsClient) sendJSON(v any) error {
	c.writeMu.Lock()
	defer c.writeMu.Unlock()
	_ = c.conn.SetWriteDeadline(time.Now().Add(2 * time.Second))
	return c.conn.WriteJSON(v)
}

type HubServer struct {
	eng      *engine.ArenaEngine
	hostName string
	lanIP    string
	wsPort   int

	mu      sync.Mutex
	clients map[*wsClient]struct{}
	cmd     *exec.Cmd
}

func detectLanIP() string {
	ifaces, err := net.Interfaces()
	if err != nil {
		return "127.0.0.1"
	}
	for _, iface := range ifaces {
		if iface.Flags&net.FlagUp == 0 || iface.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, err := iface.Addrs()
		if err != nil {
			continue
		}
		for _, addr := range addrs {
			if ipNet, ok := addr.(*net.IPNet); ok {
				ip4 := ipNet.IP.To4()
				if ip4 != nil && !ip4.IsLoopback() {
					return ip4.String()
				}
			}
		}
	}
	return "127.0.0.1"
}

func NewHubServer(hostName string, wsPort int) *HubServer {
	if hostName == "" {
		if h, err := os.Hostname(); err == nil && h != "" {
			hostName = h
		} else {
			hostName = "wPokemon-Kids-Arena"
		}
	}
	return &HubServer{
		eng:      engine.NewArenaEngine(hostName),
		hostName: hostName,
		lanIP:    detectLanIP(),
		wsPort:   wsPort,
		clients:  make(map[*wsClient]struct{}),
	}
}

func (h *HubServer) handleHealth(w http.ResponseWriter, r *http.Request) {
	snap := h.eng.Snapshot()
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{
		"ok":       true,
		"mode":     "kids-arena-host",
		"gameMode": snap.Mode,
		"hostType": "desktop_arena",
		"platform": runtime.GOOS,
		"hostName": h.hostName,
		"lanIp":    h.lanIP,
		"wsPort":   h.wsPort,
		"players":  len(snap.Players),
		"phase":    snap.Phase,
	})
}

func (h *HubServer) handleReset(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	h.eng.ResetRound()
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
}

func (h *HubServer) handleSpawnBot(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		Specie string `json:"specie"`
	}
	_ = json.NewDecoder(r.Body).Decode(&body)
	botID := h.eng.SpawnBot(body.Specie)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "botId": botID})
}

func (h *HubServer) handleRoot(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/" {
		http.NotFound(w, r)
		return
	}
	snap := h.eng.Snapshot()
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	_, _ = fmt.Fprintf(w, `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>wPokemon Kids Arena</title><style>body{font-family:system-ui,sans-serif;background:#090d16;color:#f8fafc;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center}.card{background:#111827;border:2px solid #facc15;border-radius:20px;padding:28px;max-width:420px}.btn{display:inline-block;margin-top:14px;background:#facc15;color:#0f172a;padding:12px 20px;border-radius:12px;font-weight:800;text-decoration:none}</style></head><body><div class="card"><h1>⚡ wPokemon Kids Arena</h1><p>Host: <strong>%s</strong> • LAN IP: <strong>%s:%d</strong></p><p>Players: <strong>%d</strong> • Mode: <strong>%s</strong> • Phase: <strong>%s</strong></p><a class="btn" href="https://wpokemon-kids.wisrovi.dev/?ip=%s#web-controller">📱 Open Web Controller</a></div></body></html>`,
		h.hostName, h.lanIP, h.wsPort, len(snap.Players), snap.Mode, snap.Phase, h.lanIP)
}

func (h *HubServer) handleMode(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodGet {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "gameMode": h.eng.GetMode()})
		return
	}
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		Mode string `json:"mode"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	applied := h.eng.SetMode(body.Mode)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": true, "gameMode": applied})
}

func (h *HubServer) handleHouseClick(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	ok := h.eng.TriggerHouseClick()
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": ok})
}

func (h *HubServer) handleHouseMove(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		X float64 `json:"x"`
		Y float64 `json:"y"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	h.eng.MoveHouse(body.X, body.Y)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
}

func (h *HubServer) handleMoundMove(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var body struct {
		ID string  `json:"id"`
		X  float64 `json:"x"`
		Y  float64 `json:"y"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json", http.StatusBadRequest)
		return
	}
	h.eng.MoveMound(body.ID, body.X, body.Y)
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": true})
}

func (h *HubServer) handleBossClick(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	ok := h.eng.TriggerBossClick()
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]any{"ok": ok})
}

func (h *HubServer) handleStats(w http.ResponseWriter, r *http.Request) {
	snap := h.eng.Snapshot()
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(snap)
}

func (h *HubServer) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	role := r.URL.Query().Get("role")
	if role == "" {
		role = "android_controller"
	}
	client := &wsClient{conn: conn, role: role}

	h.mu.Lock()
	h.clients[client] = struct{}{}
	h.mu.Unlock()

	_ = client.sendJSON(h.eng.Snapshot())

	defer func() {
		h.mu.Lock()
		delete(h.clients, client)
		h.mu.Unlock()
		if client.playerID != "" && client.role != "overlay" {
			h.eng.LeavePlayer(client.playerID)
		}
		_ = conn.Close()
	}()

	for {
		var msg types.ClientMessage
		if err := conn.ReadJSON(&msg); err != nil {
			return
		}
		switch msg.Type {
		case "JOIN_ARENA":
			if msg.PlayerID != "" {
				client.playerID = msg.PlayerID
				h.eng.JoinPlayer(msg.PlayerID, msg.PlayerName, msg.Specie, msg.Element)
			}
		case "INPUT_MOVE":
			pid := msg.PlayerID
			if pid == "" {
				pid = client.playerID
			}
			h.eng.SetMoveInput(pid, msg.DX, msg.DY)
		case "INPUT_ATTACK":
			pid := msg.PlayerID
			if pid == "" {
				pid = client.playerID
			}
			h.eng.TriggerAttack(pid)
		case "INPUT_ULTIMATE":
			pid := msg.PlayerID
			if pid == "" {
				pid = client.playerID
			}
			h.eng.TriggerUltimate(pid)
		case "LEAVE_ARENA":
			pid := msg.PlayerID
			if pid == "" {
				pid = client.playerID
			}
			h.eng.LeavePlayer(pid)
		case "BOSS_CLICK":
			h.eng.TriggerBossClick()
		case "HOUSE_CLICK":
			h.eng.TriggerHouseClick()
		case "HOUSE_MOVE":
			h.eng.MoveHouse(msg.DX, msg.DY)
		case "MOUND_MOVE":
			h.eng.MoveMound(msg.PlayerID, msg.DX, msg.DY)
		case "SET_MODE":
			if msg.Mode != "" {
				h.eng.SetMode(msg.Mode)
			}
		case "SPAWN_BOT":
			h.eng.SpawnBot(msg.Specie)
		case "RESET_ROUND":
			h.eng.ResetRound()
		case "PING":
			_ = client.sendJSON(map[string]any{"type": "PONG", "ts": msg.TS})
		}
	}
}

func (h *HubServer) broadcast(snap types.ArenaSnapshot, includeAndroid bool) {
	snap.LanIP = h.lanIP
	h.mu.Lock()
	list := make([]*wsClient, 0, len(h.clients))
	for c := range h.clients {
		list = append(list, c)
	}
	h.mu.Unlock()

	for _, c := range list {
		if c.role != "overlay" && !includeAndroid {
			continue
		}
		_ = c.sendJSON(snap)
	}
}

func (h *HubServer) startSimulationLoop(stopCh <-chan struct{}) {
	ticker := time.NewTicker(16 * time.Millisecond)
	defer ticker.Stop()
	last := time.Now()
	frame := 0
	for {
		select {
		case <-stopCh:
			return
		case now := <-ticker.C:
			dt := now.Sub(last).Seconds()
			last = now
			h.eng.Step(dt)
			frame++
			snap := h.eng.Snapshot()
			h.broadcast(snap, frame%3 == 0) // 60Hz to overlay, 20Hz to Android
		}
	}
}

func (h *HubServer) startUDPDiscovery(udpPort int, stopCh <-chan struct{}) {
	addr, err := net.ResolveUDPAddr("udp4", fmt.Sprintf(":%d", udpPort))
	if err != nil {
		log.Printf("UDP resolve warn: %v", err)
		return
	}
	conn, err := net.ListenUDP("udp4", addr)
	if err != nil {
		log.Printf("UDP listen warn: %v", err)
		return
	}
	defer conn.Close()

	// Periodic broadcast beacon
	go func() {
		bcastAddr, err := net.ResolveUDPAddr("udp4", fmt.Sprintf("255.255.255.255:%d", udpPort))
		if err != nil {
			return
		}
		t := time.NewTicker(1500 * time.Millisecond)
		defer t.Stop()
		for {
			select {
			case <-stopCh:
				return
			case <-t.C:
				snap := h.eng.Snapshot()
				beacon := types.DiscoveryBeacon{
					Type:     "WPOKEMON_KIDS_HOST",
					HostType: "desktop_arena",
					HostName: h.hostName,
					WSPort:   h.wsPort,
					Players:  len(snap.Players),
					Phase:    snap.Phase,
				}
				if data, err := json.Marshal(beacon); err == nil {
					_, _ = conn.WriteToUDP(data, bcastAddr)
				}
			}
		}
	}()

	buf := make([]byte, 512)
	for {
		select {
		case <-stopCh:
			return
		default:
			_ = conn.SetReadDeadline(time.Now().Add(1 * time.Second))
			n, remote, err := conn.ReadFromUDP(buf)
			if err != nil || n == 0 {
				continue
			}
			msg := string(buf[:n])
			if msg == "WPOKEMON_KIDS_DISCOVER" {
				snap := h.eng.Snapshot()
				beacon := types.DiscoveryBeacon{
					Type:     "WPOKEMON_KIDS_HOST",
					HostType: "desktop_arena",
					HostName: h.hostName,
					WSPort:   h.wsPort,
					Players:  len(snap.Players),
					Phase:    snap.Phase,
				}
				if data, err := json.Marshal(beacon); err == nil {
					_, _ = conn.WriteToUDP(data, remote)
				}
			}
		}
	}
}

func ensureOverlayBinary() string {
	if len(embeddedOverlay) < 1024 {
		return ""
	}
	sum := sha256.Sum256(embeddedOverlay)
	tag := hex.EncodeToString(sum[:6])
	ext := ""
	if runtime.GOOS == "windows" {
		ext = ".exe"
	}
	outPath := filepath.Join(os.TempDir(), fmt.Sprintf("wpokemon_kids_overlay_%s%s", tag, ext))
	if st, err := os.Stat(outPath); err == nil && st.Size() == int64(len(embeddedOverlay)) {
		return outPath
	}
	if err := os.WriteFile(outPath, embeddedOverlay, 0o755); err != nil {
		return ""
	}
	return outPath
}

func (h *HubServer) launchOverlayIfGUI() {
	hasGui := (runtime.GOOS == "windows") || (os.Getenv("DISPLAY") != "") || (os.Getenv("WAYLAND_DISPLAY") != "")
	if !hasGui {
		return
	}
	binPath := ensureOverlayBinary()
	if binPath == "" {
		return
	}
	cmd := exec.Command(binPath)
	cmd.Env = append(os.Environ(), fmt.Sprintf("WPOKEMON_HOST_WS=ws://127.0.0.1:%d/ws?role=overlay", h.wsPort))
	if err := cmd.Start(); err == nil {
		h.mu.Lock()
		h.cmd = cmd
		h.mu.Unlock()
		go func() {
			_ = cmd.Wait()
		}()
	}
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func newMux(h *HubServer) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/", h.handleRoot)
	mux.HandleFunc("/health", h.handleHealth)
	mux.HandleFunc("/stats", h.handleStats)
	mux.HandleFunc("/mode", h.handleMode)
	mux.HandleFunc("/reset", h.handleReset)
	mux.HandleFunc("/bot/spawn", h.handleSpawnBot)
	mux.HandleFunc("/boss/click", h.handleBossClick)
	mux.HandleFunc("/house/click", h.handleHouseClick)
	mux.HandleFunc("/house/move", h.handleHouseMove)
	mux.HandleFunc("/mound/move", h.handleMoundMove)
	mux.HandleFunc("/ws", h.handleWS)
	return withCORS(mux)
}

func main() {
	wsPort := flag.Int("port", types.WebSocketPort, "WebSocket/HTTP port")
	udpPort := flag.Int("udp-port", types.DiscoveryPort, "UDP discovery port")
	hostName := flag.String("name", "", "Host display name")
	gameMode := flag.String("mode", "pvp", "Game mode: pvp (players fight each other) or boss (co-op vs mega boss)")
	headless := flag.Bool("headless", false, "Run without launching GUI overlay")
	flag.Parse()

	hub := NewHubServer(*hostName, *wsPort)
	hub.eng.SetMode(*gameMode)
	stopCh := make(chan struct{})
	defer close(stopCh)

	go hub.startSimulationLoop(stopCh)
	go hub.startUDPDiscovery(*udpPort, stopCh)

	if !*headless {
		go func() {
			time.Sleep(250 * time.Millisecond)
			hub.launchOverlayIfGUI()
		}()
	}

	addr := fmt.Sprintf("0.0.0.0:%d", *wsPort)
	log.Printf("wPokemon Kids Arena Host listening on %s (UDP discovery :%d)", addr, *udpPort)
	log.Fatal(http.ListenAndServe(addr, newMux(hub)))
}
