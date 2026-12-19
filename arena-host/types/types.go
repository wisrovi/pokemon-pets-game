package types

const (
	ArenaWidth  = 1280.0
	ArenaHeight = 720.0
	WallMargin  = 16.0

	DiscoveryPort = 47850
	WebSocketPort = 47851
)

// ClientMessage is sent from an Android controller or Overlay to the Arena Host over WebSocket.
type ClientMessage struct {
	Type       string  `json:"type"` // JOIN_ARENA, INPUT_MOVE, INPUT_ATTACK, INPUT_ULTIMATE, LEAVE_ARENA, BOSS_CLICK, HOUSE_CLICK, HOUSE_MOVE, MOUND_MOVE, PING
	ClientType string  `json:"clientType,omitempty"`
	PlayerID   string  `json:"playerId"`
	PlayerName string  `json:"playerName,omitempty"`
	Specie     string  `json:"specie,omitempty"`
	Element    string  `json:"element,omitempty"`
	DX         float64 `json:"dx,omitempty"`
	DY         float64 `json:"dy,omitempty"`
	Mode       string  `json:"mode,omitempty"`
	TS         int64   `json:"ts,omitempty"`
}

// PlayerView is the public state of one fighter in the arena.
type PlayerView struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	Specie        string  `json:"specie"`
	Element       string  `json:"element"`
	X             float64 `json:"x"`
	Y             float64 `json:"y"`
	VX            float64 `json:"vx"`
	VY            float64 `json:"vy"`
	FacingX       float64 `json:"facingX"`
	FacingY       float64 `json:"facingY"`
	HP            int     `json:"hp"`
	MaxHP         int     `json:"maxHp"`
	Hearts        int     `json:"hearts"`
	MaxHearts     int     `json:"maxHearts"`
	Rage          int     `json:"rage"`
	State         string  `json:"state"` // idle, active, respawning, ko
	UltReady      bool    `json:"ultReady"`
	Shielded      bool    `json:"shielded"`
	Slowed        bool    `json:"slowed"`
	Burned        bool    `json:"burned"`
	MagnetPulled  bool    `json:"magnetPulled"`
	HitFlash      bool    `json:"hitFlash"`
	Kills         int     `json:"kills"`
	DamageDealt   int     `json:"damageDealt"`
	ColorIndex    int     `json:"colorIndex"`
	NearMoundKind string  `json:"nearMoundKind,omitempty"`
	RespawnSec    float64 `json:"respawnSec,omitempty"`
	Combo         int     `json:"combo,omitempty"`
}

type ProjectileView struct {
	ID         string  `json:"id"`
	OwnerID    string  `json:"ownerId"`
	Element    string  `json:"element"`
	X          float64 `json:"x"`
	Y          float64 `json:"y"`
	VX         float64 `json:"vx"`
	VY         float64 `json:"vy"`
	Radius     float64 `json:"radius"`
	IsUltimate bool    `json:"isUltimate"`
}

type PickupView struct {
	ID   string  `json:"id"`
	Kind string  `json:"kind"` // berry, rage_orb, shield_star
	X    float64 `json:"x"`
	Y    float64 `json:"y"`
}

type ArenaEvent struct {
	ID      int64   `json:"id"`
	Kind    string  `json:"kind"` // damage, ultimate, ko, wall_hit, pickup, countdown, match_end, spawn
	Text    string  `json:"text,omitempty"`
	Element string  `json:"element,omitempty"`
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	Value   int     `json:"value,omitempty"`
}

type BossView struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	Specie      string  `json:"specie"`
	Element     string  `json:"element"`
	X           float64 `json:"x"`
	Y           float64 `json:"y"`
	Z           float64 `json:"z"`
	FacingX     float64 `json:"facingX"`
	FacingY     float64 `json:"facingY"`
	HP          int     `json:"hp"`
	MaxHP       int     `json:"maxHp"`
	Scale       float64 `json:"scale"`
	MushroomSec float64 `json:"mushroomSec"`
	FlowerSec   float64 `json:"flowerSec"`
	DiggingItem string  `json:"diggingItem,omitempty"`
	PetActive   bool    `json:"petActive"`
	PetSpecie   string  `json:"petSpecie,omitempty"`
	PetX        float64 `json:"petX,omitempty"`
	PetY        float64 `json:"petY,omitempty"`
	HitFlash    bool    `json:"hitFlash"`
	ActionText  string  `json:"actionText,omitempty"`
	Enraged     bool    `json:"enraged,omitempty"`
}

type MoundView struct {
	ID      string  `json:"id"`
	X       float64 `json:"x"`
	Y       float64 `json:"y"`
	Kind    string  `json:"kind"` // green (heal), brown (normal/fury), red (special/evolution)
	Empty   bool    `json:"empty"`
	Digging bool    `json:"digging"`
}

type HouseView struct {
	X        float64 `json:"x"`
	Y        float64 `json:"y"`
	Sleeping bool    `json:"sleeping"`
	Shaking  bool    `json:"shaking"`
}

// ArenaSnapshot is broadcast from the Host to the Overlay and Android controllers.
type ArenaSnapshot struct {
	Type          string           `json:"type"` // ARENA_STATE
	HostName      string           `json:"hostName"`
	Mode          string           `json:"mode"`  // pvp, boss
	Phase         string           `json:"phase"` // warm_up, countdown, fighting, ended
	TimeLeftSec   int              `json:"timeLeftSec"`
	CountdownSec  int              `json:"countdownSec"`
	WinnerID      string           `json:"winnerId,omitempty"`
	WinnerName    string           `json:"winnerName,omitempty"`
	WinnerSpecie  string           `json:"winnerSpecie,omitempty"`
	WinnerKills   int              `json:"winnerKills,omitempty"`
	WinnerDmg     int              `json:"winnerDmg,omitempty"`
	LanIP         string           `json:"lanIp,omitempty"`
	ScreenShake   float64          `json:"screenShake"`
	MagnetActive  bool             `json:"magnetActive"`
	House         *HouseView       `json:"house,omitempty"`
	Mounds        []MoundView      `json:"mounds,omitempty"`
	Boss          *BossView        `json:"boss,omitempty"`
	Players       []PlayerView     `json:"players"`
	Projectiles   []ProjectileView `json:"projectiles"`
	Pickups       []PickupView     `json:"pickups"`
	RecentEvents  []ArenaEvent     `json:"recentEvents,omitempty"`
	MatchNumber   int              `json:"matchNumber"`
}

type DiscoveryBeacon struct {
	Type       string `json:"type"` // WPOKEMON_KIDS_HOST
	HostType   string `json:"hostType"` // desktop_arena
	HostName   string `json:"hostName"`
	WSPort     int    `json:"wsPort"`
	Players    int    `json:"players"`
	Phase      string `json:"phase"`
}
