package main

import (
	"bytes"
	"embed"
	"fmt"
	"image"
	"image/color"
	_ "image/png"
	"math"
	"math/rand"
	"os"
	"strings"
	"sync"
	"time"
	"wpokemon-kids-arena/types"

	"github.com/gorilla/websocket"
	"github.com/hajimehoshi/ebiten/v2"
	"github.com/hajimehoshi/ebiten/v2/text/v2"
	"github.com/hajimehoshi/ebiten/v2/vector"
	"golang.org/x/image/font/gofont/gobold"
)

//go:embed assets/sprites/pokemons/*.png
var embeddedSprites embed.FS

const (
	dirDown  = 0
	dirLeft  = 1
	dirRight = 2
	dirUp    = 3
)

var elemColors = map[string]color.RGBA{
	"fire":     {255, 107, 53, 255},
	"water":    {52, 152, 219, 255},
	"grass":    {46, 204, 113, 255},
	"electric": {250, 204, 21, 255},
	"ice":      {116, 185, 255, 255},
	"psychic":  {168, 85, 247, 255},
	"dragon":   {108, 92, 231, 255},
	"dark":     {148, 163, 184, 255},
	"fighting": {239, 68, 68, 255},
	"normal":   {203, 213, 225, 255},
}

func elementColor(el string) color.RGBA {
	if c, ok := elemColors[strings.ToLower(strings.TrimSpace(el))]; ok {
		return c
	}
	return elemColors["electric"]
}

type floatText struct {
	text  string
	col   color.RGBA
	x, y  float64
	age   float64
	ttl   float64
	scale float64
}

type confettiDot struct {
	x, y   float64
	vx, vy float64
	col    color.RGBA
}

type shockBurst struct {
	x, y float64
	elem string
	age  float64
	ttl  float64
	ring bool
}

type OverlayGame struct {
	mu           sync.RWMutex
	snap         types.ArenaSnapshot
	screenW      int
	screenH      int
	sprites      map[string][4][]*ebiten.Image
	fontFace     *text.GoTextFace
	bigFontFace  *text.GoTextFace
	lastEventID  int64
	popups       []floatText
	confetti     []confettiDot
	bursts       []shockBurst
	wallFlash    float64
	elapsed      float64
	frameCount   int
	rng          *rand.Rand
	sfx          *soundFX
	lastCountdown int
	focusGuarded bool
	prevFocus    uintptr
	wasClicking     bool
	draggingHouse   bool
	draggingMoundID string
	dragStartX      int
	dragStartY      int
	houseMoved      bool
	prevBossZ       float64
	bossClickCh     chan struct{}
	houseClickCh    chan struct{}
	houseMoveCh     chan [2]float64
	moundMoveCh     chan struct {
		id string
		x  float64
		y  float64
	}
}

func NewOverlayGame(w, h int) *OverlayGame {
	src, _ := text.NewGoTextFaceSource(bytes.NewReader(gobold.TTF))
	g := &OverlayGame{
		screenW:      w,
		screenH:      h,
		sprites:      make(map[string][4][]*ebiten.Image),
		fontFace:     &text.GoTextFace{Source: src, Size: 14},
		bigFontFace:  &text.GoTextFace{Source: src, Size: 42},
		rng:          rand.New(rand.NewSource(time.Now().UnixNano())),
		sfx:          newSoundFX(os.Getenv("WPOKEMON_MUTE") != "1"),
		bossClickCh:  make(chan struct{}, 4),
		houseClickCh: make(chan struct{}, 4),
		houseMoveCh:  make(chan [2]float64, 8),
		moundMoveCh: make(chan struct {
			id string
			x  float64
			y  float64
		}, 8),
	}
	return g
}

func (g *OverlayGame) loadSpriteFrames(specie string) [4][]*ebiten.Image {
	key := strings.ToLower(strings.TrimSpace(specie))
	key = strings.ReplaceAll(key, " ", "_")
	if key == "" {
		key = "pikachu"
	}
	if cached, ok := g.sprites[key]; ok {
		return cached
	}

	var out [4][]*ebiten.Image
	data, err := embeddedSprites.ReadFile("assets/sprites/pokemons/" + key + ".png")
	if err != nil {
		data, err = embeddedSprites.ReadFile("assets/sprites/pokemons/pikachu.png")
		if err != nil {
			g.sprites[key] = out
			return out
		}
	}
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		g.sprites[key] = out
		return out
	}

	b := img.Bounds()
	w, h := b.Dx(), b.Dy()
	if w < 4 || h < 4 {
		g.sprites[key] = out
		return out
	}
	fw := w / 4
	fh := fw
	// Handle 8-row PMDCollab Walk-Anim.png sheets (variable column count)
	if h%8 == 0 && w*12 != h*4 {
		fh = h / 8
		if fh < 1 {
			fh = 1
		}
		cols := w / fh
		if cols < 1 {
			cols = 1
		}
		fw = w / cols
	}
	if fw < 1 {
		fw = 1
	}
	if fh < 1 {
		fh = 1
	}
	cols := w / fw
	if cols < 1 {
		cols = 1
	}

	ebImg := ebiten.NewImageFromImage(img)
	for r := 0; r < 4; r++ {
		srcY := r * fh
		if srcY+fh > h {
			srcY = h - fh
			if srcY < 0 {
				srcY = 0
			}
		}
		for c := 0; c < cols; c++ {
			x0 := c * fw
			if x0+fw > w {
				break
			}
			rect := image.Rect(x0, srcY, x0+fw, srcY+fh)
			sub := ebImg.SubImage(rect).(*ebiten.Image)
			out[r] = append(out[r], sub)
		}
	}
	g.sprites[key] = out
	return out
}

func (g *OverlayGame) startWSClient(wsURL string) {
	go func() {
		for {
			conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
			if err != nil {
				time.Sleep(500 * time.Millisecond)
				continue
			}
			done := make(chan struct{})
			go func() {
				for {
					select {
					case <-done:
						return
					case <-g.bossClickCh:
						_ = conn.WriteJSON(types.ClientMessage{Type: "BOSS_CLICK"})
					case <-g.houseClickCh:
						_ = conn.WriteJSON(types.ClientMessage{Type: "HOUSE_CLICK"})
					case pos := <-g.houseMoveCh:
						_ = conn.WriteJSON(types.ClientMessage{Type: "HOUSE_MOVE", DX: pos[0], DY: pos[1]})
					case mp := <-g.moundMoveCh:
						_ = conn.WriteJSON(types.ClientMessage{Type: "MOUND_MOVE", PlayerID: mp.id, DX: mp.x, DY: mp.y})
					}
				}
			}()
			for {
				var s types.ArenaSnapshot
				if err := conn.ReadJSON(&s); err != nil {
					close(done)
					_ = conn.Close()
					break
				}
				g.mu.Lock()
				g.snap = s
				for _, ev := range s.RecentEvents {
					if ev.ID > g.lastEventID {
						g.lastEventID = ev.ID
						if ev.Kind == "wall_hit" {
							g.wallFlash = 0.35
							g.sfx.playDodge()
						}
						if ev.Kind == "match_end" {
							g.spawnConfettiLocked()
							g.sfx.playWin()
						}
						if ev.Kind == "pickup" {
							g.sfx.playPickup()
						}
						if ev.Kind == "damage" {
							g.sfx.playHit(strings.Contains(ev.Text, "CRIT") || strings.Contains(ev.Text, "!!"))
						}
						if ev.Kind == "ultimate" {
							g.sfx.playUltimate()
						}
						if ev.Kind == "ko" {
							g.sfx.playKO()
						}
						if ev.Kind == "damage" || ev.Kind == "ultimate" || ev.Kind == "ko" {
							g.bursts = append(g.bursts, shockBurst{
								x:    ev.X,
								y:    ev.Y,
								elem: ev.Element,
								ttl:  0.35,
								ring: ev.Kind == "ultimate",
							})
						}
						if ev.Text != "" && ev.Kind != "spawn" {
							sc := 1.0
							if ev.Kind == "ultimate" || ev.Kind == "match_end" {
								sc = 1.4
							}
							g.popups = append(g.popups, floatText{
								text:  ev.Text,
								col:   elementColor(ev.Element),
								x:     ev.X,
								y:     ev.Y,
								ttl:   1.1,
								scale: sc,
							})
						}
					}
				}
				g.mu.Unlock()
			}
			time.Sleep(400 * time.Millisecond)
		}
	}()
}

func (g *OverlayGame) spawnConfettiLocked() {
	cols := []color.RGBA{
		{250, 204, 21, 255},
		{239, 68, 68, 255},
		{52, 152, 219, 255},
		{46, 204, 113, 255},
		{168, 85, 247, 255},
	}
	g.confetti = nil
	for i := 0; i < 70; i++ {
		g.confetti = append(g.confetti, confettiDot{
			x:   rand.Float64() * types.ArenaWidth,
			y:   rand.Float64() * types.ArenaHeight * 0.4,
			vx:  (rand.Float64() - 0.5) * 180,
			vy:  90 + rand.Float64()*180,
			col: cols[i%len(cols)],
		})
	}
}

func (g *OverlayGame) Update() error {
	if !g.focusGuarded {
		g.focusGuarded = true
		enforceNoFocus(g.prevFocus, "wPokemon Kids Arena")
	}
	dt := 1.0 / 60.0
	g.elapsed += dt
	g.frameCount++

	// Detect left-click / drag on Boss, Minicasa, or any Dirt Mound
	cx, cy, clicking := getLeftClickPos()
	g.mu.RLock()
	boss := g.snap.Boss
	house := g.snap.House
	mounds := g.snap.Mounds
	mode := g.snap.Mode
	g.mu.RUnlock()
	sx := float64(g.screenW) / types.ArenaWidth
	sy := float64(g.screenH) / types.ArenaHeight

	if clicking && !g.wasClicking {
		if mode == "boss" && boss != nil && boss.HP > 0 {
			bx := boss.X * sx
			by := (boss.Y - boss.Z) * sy
			if math.Hypot(float64(cx)-bx, float64(cy)-by) <= 95.0 {
				select {
				case g.bossClickCh <- struct{}{}:
				default:
				}
			}
		}
		if g.draggingMoundID == "" && !g.draggingHouse {
			for _, m := range mounds {
				mx := m.X * sx
				my := m.Y * sy
				if math.Hypot(float64(cx)-mx, float64(cy)-my) <= 24.0 {
					g.draggingMoundID = m.ID
					break
				}
			}
		}
		if g.draggingMoundID == "" && house != nil {
			hx := house.X * sx
			hy := house.Y * sy
			if math.Hypot(float64(cx)-hx, float64(cy)-hy) <= 68.0 {
				g.draggingHouse = true
				g.dragStartX = cx
				g.dragStartY = cy
				g.houseMoved = false
			}
		}
	} else if clicking && g.draggingMoundID != "" {
		select {
		case g.moundMoveCh <- struct {
			id string
			x  float64
			y  float64
		}{id: g.draggingMoundID, x: float64(cx) / sx, y: float64(cy) / sy}:
		default:
		}
	} else if clicking && g.draggingHouse {
		if math.Hypot(float64(cx-g.dragStartX), float64(cy-g.dragStartY)) > 10.0 {
			g.houseMoved = true
			select {
			case g.houseMoveCh <- [2]float64{float64(cx) / sx, float64(cy) / sy}:
			default:
			}
		}
	} else if !clicking && g.wasClicking {
		if g.draggingHouse && !g.houseMoved {
			select {
			case g.houseClickCh <- struct{}{}:
			default:
			}
		}
		g.draggingHouse = false
		g.draggingMoundID = ""
		g.houseMoved = false
	}
	g.wasClicking = clicking

	g.mu.Lock()
	defer g.mu.Unlock()

	if g.wallFlash > 0 {
		g.wallFlash -= dt
	}

	keptPop := g.popups[:0]
	for i := range g.popups {
		p := &g.popups[i]
		p.age += dt
		p.y -= 36 * dt
		if p.age < p.ttl {
			keptPop = append(keptPop, *p)
		}
	}
	g.popups = keptPop

	keptConf := g.confetti[:0]
	for i := range g.confetti {
		c := &g.confetti[i]
		c.x += c.vx * dt
		c.y += c.vy * dt
		if c.y < types.ArenaHeight {
			keptConf = append(keptConf, *c)
		}
	}
	g.confetti = keptConf

	if g.snap.Boss != nil {
		if g.prevBossZ > 5 && g.snap.Boss.Z <= 0.1 {
			g.bursts = append(g.bursts, shockBurst{
				x:    g.snap.Boss.X,
				y:    g.snap.Boss.Y + 20,
				elem: g.snap.Boss.Element,
				ttl:  0.45,
				ring: true,
			})
		}
		g.prevBossZ = g.snap.Boss.Z
	}

	keptBursts := g.bursts[:0]
	for i := range g.bursts {
		b := &g.bursts[i]
		b.age += dt
		if b.age < b.ttl {
			keptBursts = append(keptBursts, *b)
		}
	}
	g.bursts = keptBursts

	return nil
}

func (g *OverlayGame) toScreen(ax, ay, sx, sy, shakeX, shakeY float64) (float32, float32) {
	return float32(ax*sx + shakeX), float32(ay*sy + shakeY)
}

func (g *OverlayGame) Draw(screen *ebiten.Image) {
	screen.Clear()

	g.mu.RLock()
	snap := g.snap
	popups := append([]floatText(nil), g.popups...)
	confetti := append([]confettiDot(nil), g.confetti...)
	bursts := append([]shockBurst(nil), g.bursts...)
	wallFlash := g.wallFlash
	g.mu.RUnlock()

	sx := float64(g.screenW) / types.ArenaWidth
	sy := float64(g.screenH) / types.ArenaHeight

	shakeX, shakeY := 0.0, 0.0
	if snap.ScreenShake > 0.01 {
		shakeX = (rand.Float64() - 0.5) * 18 * snap.ScreenShake * 3
		shakeY = (rand.Float64() - 0.5) * 18 * snap.ScreenShake * 3
	}

	// 1. Full-screen arena (no static cyan box; only brief red edge pulse on wall hit)
	if wallFlash > 0 {
		m := float32(4)
		vector.StrokeRect(screen, m+float32(shakeX), m+float32(shakeY), float32(g.screenW)-2*m, float32(g.screenH)-2*m, 4.0, color.RGBA{239, 68, 68, 190}, true)
	}

	// 1b. Corner Minicasa ("W" emblem + wPokemon-Kids mailbox) + Color-Coded Small Dirt Mounds
	for _, m := range snap.Mounds {
		mx, my := g.toScreen(m.X, m.Y, sx, sy, shakeX, shakeY)
		drawDirtMound(screen, mx, my, m.Kind, m.Empty, m.Digging, g.elapsed)
		if !m.Empty {
			mLbl := "+FURY"
			mCol := color.RGBA{251, 191, 36, 230}
			switch m.Kind {
			case "green":
				mLbl, mCol = "+HP", color.RGBA{74, 222, 128, 230}
			case "red":
				mLbl, mCol = "EVOLVE", color.RGBA{248, 113, 113, 230}
			case "boss_evo":
				mLbl, mCol = "BOSS 4x", color.RGBA{192, 132, 252, 230}
			}
			g.drawCenteredText(screen, mLbl, mx, my+16, mCol)
		}
	}
	if snap.House != nil {
		hx, hy := g.toScreen(snap.House.X, snap.House.Y, sx, sy, shakeX, shakeY)
		drawMinicasa(screen, hx, hy, snap.House.Sleeping, snap.House.Shaking, g.elapsed)
		g.drawCenteredText(screen, "wPokemon-Kids", hx, hy+30, color.RGBA{254, 243, 199, 245})
		if snap.House.Sleeping {
			bobZ := float32(math.Sin(g.elapsed*3) * 5)
			g.drawCenteredText(screen, "Zzz", hx+22, hy-48+bobZ, color.RGBA{250, 204, 21, 245})
			if len(snap.Players) > 0 {
				ringR := float32(54 + 6*math.Sin(g.elapsed*4))
				vector.StrokeCircle(screen, hx, hy, ringR, 2.0, color.RGBA{250, 204, 21, 120}, true)
			}
		}
	}

	// 2. Center Gravity Magnet indicator
	cx, cy := g.toScreen(types.ArenaWidth/2, types.ArenaHeight/2, sx, sy, shakeX, shakeY)
	if snap.MagnetActive {
		pulse := float32(22 + 12*math.Sin(g.elapsed*8))
		vector.StrokeCircle(screen, cx, cy, pulse, 2.5, color.RGBA{168, 85, 247, 190}, true)
		vector.StrokeCircle(screen, cx, cy, pulse*1.7, 1.5, color.RGBA{192, 132, 252, 120}, true)
	}

	// 3. Pickups (Berry, Fury Bolt, Shield Star)
	for _, pk := range snap.Pickups {
		px, py := g.toScreen(pk.X, pk.Y, sx, sy, shakeX, shakeY)
		bob := float32(math.Sin(g.elapsed*5+pk.X) * 5)
		drawPickupItem(screen, pk.Kind, px, py+bob, g.elapsed)
	}

	// 4. Anime-Style Elemental Projectiles & Ultimates
	for _, pr := range snap.Projectiles {
		px, py := g.toScreen(pr.X, pr.Y, sx, sy, shakeX, shakeY)
		drawKidsProjectile(screen, pr, px, py, g.frameCount, g.rng)
	}

	// 4b. Impact starbursts & Boss landing shockwaves
	for _, b := range bursts {
		bx, by := g.toScreen(b.x, b.y, sx, sy, shakeX, shakeY)
		frac := float32(1.0 - b.age/b.ttl)
		drawHitBurst(screen, bx, by, b.elem, frac)
		if b.ring {
			r := float32(24 + (1.0-frac)*110)
			col := elementColor(b.elem)
			col.A = uint8(220 * frac)
			vector.StrokeCircle(screen, bx, by, r, 4.0, col, true)
		}
	}

	// 5. Players (Normal size ~76px so they are clear on HiDPI/1080p screens, fit in Minicasa, and are 5x smaller than Giant Mushroom Boss)
	playerTargetPx := 76.0
	if len(snap.Players) > 6 {
		playerTargetPx = 62.0
	}
	for _, pl := range snap.Players {
		px, py := g.toScreen(pl.X, pl.Y, sx, sy, shakeX, shakeY)
		if pl.State == "ko" {
			continue
		}
		if pl.State == "respawning" {
			drawPokeball(screen, px, py, 16, 0.15, 0.85)
			vector.StrokeCircle(screen, px, py, float32(24+4*math.Sin(g.elapsed*8)), 2.2, color.RGBA{250, 204, 21, 200}, true)
			g.drawCenteredText(screen, fmt.Sprintf("RESPAWN %.0fs", math.Ceil(pl.RespawnSec)), px, py-34, color.RGBA{250, 204, 21, 255})
			continue
		}

		// Soft elliptical ground shadow
		vector.DrawFilledCircle(screen, px, py+24, 22, color.RGBA{15, 23, 42, 115}, true)

		// Magnet tether line
		if pl.MagnetPulled {
			vector.StrokeLine(screen, cx, cy, px, py, 2.0, color.RGBA{192, 132, 252, 170}, true)
		}

		// Ultimate ready golden aura
		if pl.UltReady {
			auraR := float32(44 + 6*math.Sin(g.elapsed*10))
			vector.StrokeCircle(screen, px, py, auraR, 3.5, color.RGBA{250, 204, 21, 220}, true)
		}

		// Pick direction & frame
		dir := dirDown
		if math.Abs(pl.FacingX) >= math.Abs(pl.FacingY) {
			if pl.FacingX < 0 {
				dir = dirLeft
			} else {
				dir = dirRight
			}
		} else {
			if pl.FacingY < 0 {
				dir = dirUp
			} else {
				dir = dirDown
			}
		}

		frames := g.loadSpriteFrames(pl.Specie)[dir]
		if len(frames) > 0 {
			frameIdx := 0
			if math.Hypot(pl.VX, pl.VY) > 15 {
				frameIdx = int(g.elapsed*10) % len(frames)
			}
			frm := frames[frameIdx]
			fw, fh := frm.Bounds().Dx(), frm.Bounds().Dy()
			spriteScale := playerTargetPx / float64(max(1, fw))
			op := &ebiten.DrawImageOptions{}
			op.GeoM.Scale(spriteScale, spriteScale)
			op.GeoM.Translate(float64(px)-float64(fw)*spriteScale/2, float64(py)-float64(fh)*spriteScale/2)
			if pl.HitFlash {
				op.ColorScale.Scale(2.5, 2.5, 2.5, 1)
			} else if pl.Slowed {
				op.ColorScale.Scale(0.6, 0.9, 1.4, 1)
			}
			screen.DrawImage(frm, op)
		} else {
			vector.DrawFilledCircle(screen, px, py, 16, elementColor(pl.Element), true)
		}

		if pl.Shielded {
			drawProtectShield(screen, px, py, 0.45)
		}

		// Kid-friendly HUD above sprite: Name + Element Icon + Hearts + HP + Rage (clamped in viewport)
		hudW := float32(114)
		hudX := px - hudW/2
		if hudX < 6 {
			hudX = 6
		}
		if hudX+hudW > float32(g.screenW)-6 {
			hudX = float32(g.screenW) - 6 - hudW
		}
		hudY := py - 74
		if hudY < 46 {
			hudY = py + 42
		}
		drawRoundedPill(screen, hudX, hudY, hudW, 20, color.RGBA{15, 23, 42, 220}, elementColor(pl.Element), 0, 0, false)
		drawMiniElemIcon(screen, hudX+11, hudY+10, pl.Element)
		heartsStr := strings.Repeat("♥", max(0, pl.Hearts))
		g.drawCenteredText(screen, fmt.Sprintf("%s %s", pl.Name, heartsStr), hudX+hudW/2+4, hudY+3, color.RGBA{255, 255, 255, 255})

		if pl.Burned {
			g.drawCenteredText(screen, "BURN", hudX+hudW/2, hudY-14, color.RGBA{249, 115, 22, 245})
		} else if pl.Slowed {
			g.drawCenteredText(screen, "SLOW", hudX+hudW/2, hudY-14, color.RGBA{125, 211, 252, 245})
		} else if pl.UltReady {
			g.drawCenteredText(screen, "SUPER READY!", hudX+hudW/2, hudY-14, color.RGBA{250, 204, 21, 255})
		}

		// HP bar
		hpFrac := float32(pl.HP) / float32(max(1, pl.MaxHP))
		vector.DrawFilledRect(screen, hudX+4, hudY+22, hudW-8, 6, color.RGBA{15, 23, 42, 210}, true)
		hpCol := color.RGBA{46, 204, 113, 255}
		if hpFrac < 0.35 {
			hpCol = color.RGBA{239, 68, 68, 255}
		}
		vector.DrawFilledRect(screen, hudX+4, hudY+22, (hudW-8)*hpFrac, 6, hpCol, true)

		// Rage / Fury bar
		rageFrac := float32(pl.Rage) / 100.0
		vector.DrawFilledRect(screen, hudX+4, hudY+30, hudW-8, 4, color.RGBA{15, 23, 42, 210}, true)
		vector.DrawFilledRect(screen, hudX+4, hudY+30, (hudW-8)*rageFrac, 4, color.RGBA{250, 204, 21, 255}, true)
	}

	// 5b. Giant Boss (in Boss Raid / Patrol mode) + Pet Doggy
	if snap.Mode == "boss" && snap.Boss != nil && snap.Boss.HP > 0 {
		b := snap.Boss

		// Render Boss's cute doggy pet when strolling
		if b.PetActive && b.PetSpecie != "" {
			px, py := g.toScreen(b.PetX, b.PetY, sx, sy, shakeX, shakeY)
			pFrames := g.loadSpriteFrames(b.PetSpecie)[dirDown]
			if len(pFrames) > 0 {
				pfrm := pFrames[int(g.elapsed*9)%len(pFrames)]
				pfw, pfh := pfrm.Bounds().Dx(), pfrm.Bounds().Dy()
				pScale := 44.0 / float64(max(1, pfw))
				pop := &ebiten.DrawImageOptions{}
				pop.GeoM.Scale(pScale, pScale)
				pop.GeoM.Translate(float64(px)-float64(pfw)*pScale/2, float64(py)-float64(pfh)*pScale/2)
				screen.DrawImage(pfrm, pop)
			}
		}

		bx, byGround := g.toScreen(b.X, b.Y, sx, sy, shakeX, shakeY)
		by := byGround - float32(b.Z*sy)

		scaleMult := b.Scale
		if scaleMult < 1.0 {
			scaleMult = 1.0
		}
		bossTargetPx := 76.0 * scaleMult

		// Ground shadow when Boss jumps
		shadowScale := float32(math.Max(0.45, 1.0-b.Z/350.0)) * float32(scaleMult)
		vector.DrawFilledCircle(screen, bx, byGround+float32(24*scaleMult), 28*shadowScale, color.RGBA{15, 23, 42, 130}, true)
		if b.FlowerSec > 0 {
			auraR := float32(44*scaleMult + 8*math.Sin(g.elapsed*12))
			vector.StrokeCircle(screen, bx, by, auraR, 4.0, color.RGBA{249, 115, 22, 230}, true)
			vector.StrokeCircle(screen, bx, by, auraR-8, 2.5, color.RGBA{250, 204, 21, 220}, true)
		} else {
			vector.StrokeCircle(screen, bx, by, float32(40*scaleMult), 2.5, color.RGBA{168, 85, 247, 170}, true)
		}

		dir := dirDown
		if math.Abs(b.FacingX) >= math.Abs(b.FacingY) {
			if b.FacingX < 0 {
				dir = dirLeft
			} else {
				dir = dirRight
			}
		} else if b.FacingY < 0 {
			dir = dirUp
		}
		frames := g.loadSpriteFrames(b.Specie)[dir]
		if len(frames) > 0 {
			frm := frames[int(g.elapsed*8)%len(frames)]
			fw, fh := frm.Bounds().Dx(), frm.Bounds().Dy()
			bossScale := bossTargetPx / float64(max(1, fw))
			op := &ebiten.DrawImageOptions{}
			op.GeoM.Scale(bossScale, bossScale)
			op.GeoM.Translate(float64(bx)-float64(fw)*bossScale/2, float64(by)-float64(fh)*bossScale/2)
			if b.HitFlash {
				op.ColorScale.Scale(2.5, 2.5, 2.5, 1)
			}
			screen.DrawImage(frm, op)
		}

		if b.DiggingItem != "" {
			drawMarioItem(screen, b.DiggingItem, bx, by-float32(44*scaleMult)-28, g.elapsed)
		}

		// Boss HUD + Segmented HP Bar
		bhw := float32(204)
		bhx := bx - bhw/2
		bhy := by - float32(44*scaleMult) - 38
		bossBorder := color.RGBA{168, 85, 247, 255}
		bossTitle := fmt.Sprintf("%s (%d/%d)", b.Name, b.HP, b.MaxHP)
		if b.Enraged {
			bossBorder = color.RGBA{239, 68, 68, 255}
			bossTitle = "ENRAGED " + bossTitle
		}
		drawRoundedPill(screen, bhx, bhy, bhw, 22, color.RGBA{15, 23, 42, 230}, bossBorder, 0, 0, false)
		g.drawCenteredText(screen, bossTitle, bx, bhy+4, color.RGBA{255, 255, 255, 255})
		hpFrac := float32(b.HP) / float32(max(1, b.MaxHP))
		vector.DrawFilledRect(screen, bhx+4, bhy+24, bhw-8, 8, color.RGBA{15, 23, 42, 225}, true)
		barCol := color.RGBA{168, 85, 247, 255}
		if b.Enraged {
			barCol = color.RGBA{239, 68, 68, 255}
		}
		vector.DrawFilledRect(screen, bhx+4, bhy+24, (bhw-8)*hpFrac, 8, barCol, true)
		if b.ActionText != "" {
			g.drawCenteredText(screen, b.ActionText, bx, bhy-20, color.RGBA{250, 204, 21, 255})
		}
	}

	// 6. Floating Popups & Confetti
	for _, p := range popups {
		px, py := g.toScreen(p.x, p.y, sx, sy, shakeX, shakeY)
		alpha := uint8(255 * (1.0 - p.age/p.ttl))
		col := color.RGBA{p.col.R, p.col.G, p.col.B, alpha}
		g.drawCenteredText(screen, p.text, px, py, col)
	}
	for _, c := range confetti {
		px, py := g.toScreen(c.x, c.y, sx, sy, 0, 0)
		vector.DrawFilledRect(screen, px, py, 7, 7, c.col, true)
	}

	// 7. Top Center Match Banner (only shown when players are active, so desktop stays clean!)
	banner := ""
	switch snap.Phase {
	case "warm_up":
		if len(snap.Players) > 0 {
			banner = fmt.Sprintf("KIDS ARENA • %d READY (Waiting for 2+)", len(snap.Players))
		}
	case "countdown":
		banner = fmt.Sprintf("GET READY! %d", snap.CountdownSec)
	case "fighting":
		banner = fmt.Sprintf("BATTLE! %ds", snap.TimeLeftSec)
	case "ended":
		if snap.WinnerName != "" {
			banner = fmt.Sprintf("🏆 %s WINS! 🏆", strings.ToUpper(snap.WinnerName))
		} else {
			banner = "DRAW!"
		}
	}
	if banner != "" {
		bw := float32(360)
		bx := float32(g.screenW)/2 - bw/2
		drawRoundedPill(screen, bx, 12, bw, 30, color.RGBA{15, 23, 42, 225}, color.RGBA{250, 204, 21, 245}, 0, 0, false)
		g.drawCenteredText(screen, banner, float32(g.screenW)/2, 19, color.RGBA{255, 255, 255, 255})
		if snap.LanIP != "" {
			ipLbl := fmt.Sprintf("LAN: %s:%d • %s", snap.LanIP, types.WebSocketPort, strings.ToUpper(snap.Mode))
			drawRoundedPill(screen, 12, 12, 210, 26, color.RGBA{15, 23, 42, 210}, color.RGBA{56, 189, 248, 220}, 0, 0, false)
			g.drawCenteredText(screen, ipLbl, 117, 17, color.RGBA{186, 230, 253, 255})
		}
	}
	if snap.Phase == "countdown" && snap.CountdownSec > 0 {
		if snap.CountdownSec != g.lastCountdown {
			g.lastCountdown = snap.CountdownSec
			g.sfx.playCountdown()
		}
		g.drawBigCenteredText(screen, fmt.Sprintf("%d", snap.CountdownSec), float32(g.screenW)/2, float32(g.screenH)/2-40, color.RGBA{250, 204, 21, 255})
	} else {
		g.lastCountdown = 0
	}
	if snap.Phase == "ended" && snap.WinnerName != "" {
		g.drawBigCenteredText(screen, strings.ToUpper(snap.WinnerName)+" WINS!", float32(g.screenW)/2, float32(g.screenH)/2-56, color.RGBA{250, 204, 21, 255})
		if snap.WinnerDmg > 0 || snap.WinnerKills > 0 {
			statTxt := fmt.Sprintf("KO: %d  •  DMG: %d", snap.WinnerKills, snap.WinnerDmg)
			g.drawCenteredText(screen, statTxt, float32(g.screenW)/2, float32(g.screenH)/2+4, color.RGBA{255, 255, 255, 255})
		}
	}
}

func (g *OverlayGame) drawCenteredText(dst *ebiten.Image, msg string, cx, y float32, col color.RGBA) {
	if g.fontFace == nil || msg == "" {
		return
	}
	w, _ := text.Measure(msg, g.fontFace, 0)
	// Crisp dark drop-shadow so text stays readable on any desktop wallpaper
	shOp := &text.DrawOptions{}
	shOp.GeoM.Translate(float64(cx)-w/2+1.2, float64(y)+1.2)
	shOp.ColorScale.ScaleWithColor(color.RGBA{0, 0, 0, col.A})
	text.Draw(dst, msg, g.fontFace, shOp)

	op := &text.DrawOptions{}
	op.GeoM.Translate(float64(cx)-w/2, float64(y))
	op.ColorScale.ScaleWithColor(col)
	text.Draw(dst, msg, g.fontFace, op)
}

func (g *OverlayGame) drawBigCenteredText(dst *ebiten.Image, msg string, cx, y float32, col color.RGBA) {
	if g.bigFontFace == nil || msg == "" {
		return
	}
	w, _ := text.Measure(msg, g.bigFontFace, 0)
	shOp := &text.DrawOptions{}
	shOp.GeoM.Translate(float64(cx)-w/2+2.5, float64(y)+2.5)
	shOp.ColorScale.ScaleWithColor(color.RGBA{0, 0, 0, col.A})
	text.Draw(dst, msg, g.bigFontFace, shOp)

	op := &text.DrawOptions{}
	op.GeoM.Translate(float64(cx)-w/2, float64(y))
	op.ColorScale.ScaleWithColor(col)
	text.Draw(dst, msg, g.bigFontFace, op)
}

func (g *OverlayGame) Layout(outsideWidth, outsideHeight int) (int, int) {
	return g.screenW, g.screenH
}

func main() {
	wsURL := os.Getenv("WPOKEMON_HOST_WS")
	if wsURL == "" {
		wsURL = fmt.Sprintf("ws://127.0.0.1:%d/ws?role=overlay", types.WebSocketPort)
	}

	sw, sh := ebiten.Monitor().Size()
	if sw < 800 || sh < 600 {
		sw, sh = 1280, 720
	}

	ebiten.SetWindowSize(sw, sh)
	ebiten.SetWindowPosition(0, 0)
	ebiten.SetWindowTitle("wPokemon Kids Arena")
	ebiten.SetWindowDecorated(false)
	ebiten.SetWindowFloating(true)
	ebiten.SetWindowMousePassthrough(true)

	prevFocus := capturePrevFocus()
	game := NewOverlayGame(sw, sh)
	game.prevFocus = prevFocus
	game.startWSClient(wsURL)

	op := &ebiten.RunGameOptions{
		ScreenTransparent: true,
		SkipTaskbar:       true,
	}
	if err := ebiten.RunGameWithOptions(game, op); err != nil {
		os.Exit(1)
	}
}
