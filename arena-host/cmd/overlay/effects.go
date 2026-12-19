package main

import (
	"image/color"
	"math"
	"math/rand"
	"strings"
	"wpokemon-kids-arena/types"

	"github.com/hajimehoshi/ebiten/v2"
	"github.com/hajimehoshi/ebiten/v2/vector"
)

// drawPokeball renders a crisp vector Pokéball with optional opening split and alpha.
func drawPokeball(dst *ebiten.Image, cx, cy, radius, openFrac, alpha float32) {
	if alpha <= 0.02 || radius < 2 {
		return
	}
	a := uint8(255 * alpha)
	split := openFrac * radius * 0.45

	vector.DrawFilledCircle(dst, cx, cy-split, radius, color.RGBA{239, 68, 68, a}, true)
	vector.DrawFilledRect(dst, cx-radius, cy+split, radius*2, radius*0.95, color.RGBA{248, 250, 252, a}, true)
	vector.DrawFilledCircle(dst, cx, cy+split, radius*0.96, color.RGBA{248, 250, 252, a}, true)
	vector.DrawFilledCircle(dst, cx, cy-split-1, radius*0.96, color.RGBA{239, 68, 68, a}, true)
	vector.DrawFilledRect(dst, cx-radius, cy-2-split*0.2, radius*2, 4, color.RGBA{15, 23, 42, a}, true)
	vector.StrokeCircle(dst, cx, cy, radius, 1.8, color.RGBA{15, 23, 42, a}, true)
	vector.DrawFilledCircle(dst, cx, cy, radius*0.30, color.RGBA{15, 23, 42, a}, true)
	vector.DrawFilledCircle(dst, cx, cy, radius*0.18, color.RGBA{255, 255, 255, a}, true)
}

// drawRoundedPill draws a clean, uniform dark glass pill with crisp border.
func drawRoundedPill(dst *ebiten.Image, x, y, w, h float32, fill, border color.RGBA, tailX, tailY float32, hasTail bool) {
	vector.DrawFilledRect(dst, x, y, w, h, fill, true)
	vector.StrokeRect(dst, x, y, w, h, 1.8, border, true)
	if hasTail {
		vector.StrokeLine(dst, x+w/2-4, y+h, tailX, tailY, 2.0, border, true)
		vector.StrokeLine(dst, x+w/2+4, y+h, tailX, tailY, 2.0, border, true)
	}
}

// drawMiniElemIcon draws a crisp vector element symbol beside the fighter's nameplate.
func drawMiniElemIcon(dst *ebiten.Image, cx, cy float32, elem string) {
	col := elementColor(elem)
	switch elem {
	case "electric":
		vector.StrokeLine(dst, cx+2, cy-5, cx-2, cy, 2.2, col, true)
		vector.StrokeLine(dst, cx-2, cy, cx+2, cy, 2.2, col, true)
		vector.StrokeLine(dst, cx+2, cy, cx-2, cy+5, 2.2, col, true)
	case "fire":
		vector.DrawFilledCircle(dst, cx, cy+1, 4.2, col, true)
		vector.DrawFilledCircle(dst, cx, cy-2, 2.6, color.RGBA{253, 224, 71, 240}, true)
	case "water":
		vector.DrawFilledCircle(dst, cx, cy+2, 3.8, col, true)
		vector.StrokeLine(dst, cx, cy-5, cx, cy+1, 2.4, col, true)
	case "grass":
		vector.StrokeLine(dst, cx-4, cy+3, cx+4, cy-4, 3.0, col, true)
		vector.StrokeLine(dst, cx-2, cy+4, cx+2, cy, 1.5, color.RGBA{187, 247, 208, 220}, true)
	default:
		vector.DrawFilledCircle(dst, cx, cy, 4.0, col, true)
	}
}

// drawWeatherBadge renders a brief 1s weather indicator icon near the center top.
func drawWeatherBadge(dst *ebiten.Image, cx, cy float32, weather string, alpha float32) {
	if alpha <= 0.05 {
		return
	}
	a := uint8(230 * alpha)
	switch weather {
	case "rain":
		for i := -1; i <= 1; i++ {
			x := cx + float32(i*7)
			vector.StrokeLine(dst, x, cy-5, x-2, cy+5, 2.2, color.RGBA{125, 211, 252, a}, true)
		}
	case "snow", "ice":
		for i := 0; i < 3; i++ {
			ang := float64(i) * math.Pi / 3.0
			dx := float32(math.Cos(ang) * 7)
			dy := float32(math.Sin(ang) * 7)
			vector.StrokeLine(dst, cx-dx, cy-dy, cx+dx, cy+dy, 2.0, color.RGBA{224, 242, 254, a}, true)
		}
	case "sun", "sunny":
		vector.DrawFilledCircle(dst, cx, cy, 5.5, color.RGBA{250, 204, 21, a}, true)
		vector.StrokeCircle(dst, cx, cy, 8.5, 1.5, color.RGBA{253, 224, 71, a}, true)
	}
}

// drawProtectShield draws a translucent cyan Protect hexagon/dome.
func drawProtectShield(dst *ebiten.Image, cx, cy, alpha float32) {
	if alpha <= 0.03 {
		return
	}
	aFill := uint8(65 * alpha)
	aStroke := uint8(220 * alpha)
	vector.DrawFilledCircle(dst, cx, cy, 48, color.RGBA{56, 189, 248, aFill}, true)
	vector.StrokeCircle(dst, cx, cy, 48, 2.5, color.RGBA{125, 211, 252, aStroke}, true)
}

// drawKidsProjectile renders anime-style elemental attacks & Ultimates for wPokemon Kids Arena.
func drawKidsProjectile(dst *ebiten.Image, pr types.ProjectileView, px, py float32, frame int, rng *rand.Rand) {
	el := strings.ToLower(strings.TrimSpace(pr.Element))
	col := elementColor(el)
	isUlt := pr.IsUltimate
	vx, vy := pr.VX, pr.VY
	spd := math.Hypot(vx, vy)
	nx, ny := 1.0, 0.0
	if spd > 1 {
		nx, ny = vx/spd, vy/spd
	}
	sx := px - float32(nx*75)
	sy := py - float32(ny*75)

	switch el {
	case "electric":
		if isUlt {
			prevX, prevY := px+float32(rng.Float64()*18-9), py-280
			for i := 1; i <= 7; i++ {
				t := float32(i) / 7.0
				tx := px + float32(rng.Float64()*24-12)*(1-t)
				ty := (py - 280) + 280*t
				vector.StrokeLine(dst, prevX, prevY, tx, ty, 8.0, color.RGBA{250, 204, 21, 190}, true)
				vector.StrokeLine(dst, prevX, prevY, tx, ty, 3.5, color.RGBA{255, 255, 255, 245}, true)
				prevX, prevY = tx, ty
			}
			vector.StrokeCircle(dst, px, py, 34, 4.0, color.RGBA{250, 204, 21, 220}, true)
			return
		}
		segs := 5
		prevX, prevY := sx, sy
		for i := 1; i <= segs; i++ {
			t := float32(i) / float32(segs)
			tx := sx + (px-sx)*t
			ty := sy + (py-sy)*t
			if i < segs {
				tx += float32(rng.Float64()*18 - 9)
				ty += float32(rng.Float64()*18 - 9)
			}
			vector.StrokeLine(dst, prevX, prevY, tx, ty, 5.0, color.RGBA{250, 204, 21, 185}, true)
			vector.StrokeLine(dst, prevX, prevY, tx, ty, 2.2, color.RGBA{255, 255, 255, 245}, true)
			prevX, prevY = tx, ty
		}
		vector.DrawFilledCircle(dst, px, py, 11, color.RGBA{250, 204, 21, 210}, true)
		vector.DrawFilledCircle(dst, px, py, 5, color.RGBA{255, 255, 255, 245}, true)

	case "fire":
		if isUlt {
			for i := 0; i < 5; i++ {
				a := float64(frame)*0.22 + float64(i)*(math.Pi*2/5)
				ex := px + float32(math.Cos(a)*34)
				ey := py + float32(math.Sin(a)*34)
				vector.StrokeLine(dst, px, py, ex, ey, 7.5, color.RGBA{249, 115, 22, 230}, true)
				vector.DrawFilledCircle(dst, ex, ey, 7.5, color.RGBA{253, 224, 71, 240}, true)
			}
			vector.DrawFilledCircle(dst, px, py, 16, color.RGBA{239, 68, 68, 240}, true)
			return
		}
		for k := 0; k < 5; k++ {
			bx := px - float32(nx*float64(k)*12)
			by := py - float32(ny*float64(k)*12) + float32(math.Sin(float64(frame+k*3)*0.4)*4.0)
			r := float32(15 - k*2)
			c := color.RGBA{255, uint8(215 - k*38), uint8(60 - k*12), uint8(235 - k*32)}
			vector.DrawFilledCircle(dst, bx, by, r, c, true)
		}
		vector.DrawFilledCircle(dst, px, py, 6, color.RGBA{255, 250, 210, 245}, true)

	case "water":
		for k := 0; k < 5; k++ {
			bx := px - float32(nx*float64(k)*11)
			by := py - float32(ny*float64(k)*11) + float32(math.Cos(float64(frame+k*2)*0.45)*5.0)
			r := float32(16 - k*2)
			if isUlt {
				r += 8
			}
			vector.DrawFilledCircle(dst, bx, by, r, color.RGBA{56, 189, 248, uint8(225 - k*30)}, true)
			vector.StrokeCircle(dst, bx, by, r+2, 1.8, color.RGBA{255, 255, 255, 200}, true)
		}

	case "grass":
		for k := -1; k <= 1; k++ {
			ang := float64(frame)*0.32 + float64(k)*0.8
			lx := px + float32(math.Cos(ang)*14)
			ly := py + float32(math.Sin(ang)*14)
			x2 := lx + float32(math.Cos(ang+0.9)*14)
			y2 := ly + float32(math.Sin(ang+0.9)*14)
			vector.StrokeLine(dst, lx, ly, x2, y2, 5.5, color.RGBA{34, 197, 94, 240}, true)
		}
		if isUlt {
			vector.StrokeCircle(dst, px, py, 32, 3.5, color.RGBA{74, 222, 128, 220}, true)
		}

	case "ice":
		vector.StrokeLine(dst, sx, sy, px, py, 6, color.RGBA{125, 211, 252, 160}, true)
		for i := 0; i < 3; i++ {
			a := float64(frame)*0.22 + float64(i)*math.Pi/3.0
			dx := float32(math.Cos(a) * 16)
			dy := float32(math.Sin(a) * 16)
			vector.StrokeLine(dst, px-dx, py-dy, px+dx, py+dy, 3.0, color.RGBA{224, 242, 254, 245}, true)
		}

	case "dark":
		r := float32(14 + math.Sin(float64(frame)*0.4)*3.0)
		if isUlt {
			r += 14
		}
		vector.DrawFilledCircle(dst, px, py, r+6, color.RGBA{88, 28, 135, 140}, true)
		vector.DrawFilledCircle(dst, px, py, r, color.RGBA{59, 7, 100, 240}, true)
		vector.StrokeCircle(dst, px, py, r+2, 2.2, color.RGBA{192, 132, 252, 220}, true)

	case "dragon":
		for k := -1; k <= 1; k++ {
			mx := px + float32(k*16)
			my := py + float32(k*10)
			vector.StrokeLine(dst, mx-26, my-30, mx, my, 4.5, color.RGBA{99, 102, 241, 195}, true)
			vector.DrawFilledCircle(dst, mx, my, 8.5, color.RGBA{56, 189, 248, 240}, true)
		}

	case "fighting":
		for k := 0; k < 3; k++ {
			bx := px - float32(nx*float64(k)*14)
			by := py - float32(ny*float64(k)*14)
			vector.StrokeCircle(dst, bx, by, float32(10+k*5), 2.8, color.RGBA{248, 113, 113, uint8(230 - k*50)}, true)
		}

	case "psychic":
		for k := 0; k < 3; k++ {
			r := float32(8 + (frame+k*5)%18)
			a := uint8(235 - int(r)*10)
			vector.StrokeCircle(dst, px, py, r, 2.5, color.RGBA{192, 132, 252, a}, true)
		}

	default:
		glow := col
		glow.A = 120
		vector.DrawFilledCircle(dst, px, py, 16, glow, true)
		vector.DrawFilledCircle(dst, px, py, 9, col, true)
		vector.DrawFilledCircle(dst, px, py, 4, color.RGBA{255, 255, 255, 240}, true)
	}
}

// drawHitBurst renders a crisp anime starburst on impact.
func drawHitBurst(dst *ebiten.Image, cx, cy float32, elem string, frac float32) {
	col := elementColor(elem)
	a := uint8(240 * frac)
	col.A = a
	for i := 0; i < 6; i++ {
		ang := float64(i) * math.Pi / 3.0
		r1 := float32(6 + (1-frac)*16)
		r2 := float32(16 + (1-frac)*28)
		vector.StrokeLine(dst,
			cx+float32(math.Cos(ang))*r1, cy+float32(math.Sin(ang))*r1,
			cx+float32(math.Cos(ang))*r2, cy+float32(math.Sin(ang))*r2,
			3.0, col, true)
	}
}

// drawMinicasa renders a cozy corner house where the Boss sleeps until woken by combat noise.
func drawMinicasa(dst *ebiten.Image, cx, cy float32, sleeping, shaking bool, elapsed float64) {
	ox := float32(0)
	if shaking {
		ox = float32(math.Sin(elapsed*55) * 6)
	}
	hx := cx + ox
	hy := cy

	// Shadow
	vector.DrawFilledCircle(dst, hx, hy+28, 42, color.RGBA{15, 23, 42, 110}, true)
	// Walls
	vector.DrawFilledRect(dst, hx-30, hy-8, 60, 36, color.RGBA{254, 243, 199, 245}, true)
	vector.StrokeRect(dst, hx-30, hy-8, 60, 36, 2.0, color.RGBA{120, 53, 15, 240}, true)
	// Chimney + animated cozy smoke puffs
	vector.DrawFilledRect(dst, hx+14, hy-38, 10, 18, color.RGBA{180, 83, 9, 245}, true)
	for i := 0; i < 3; i++ {
		phase := math.Mod(elapsed*0.9+float64(i)*0.33, 1.0)
		sx := hx + 19 + float32(math.Sin(elapsed*2.5+float64(i))*5)
		sy := hy - 42 - float32(phase*34)
		sr := float32(4.0 + phase*7.0)
		sa := uint8(170 * (1.0 - phase))
		vector.DrawFilledCircle(dst, sx, sy, sr, color.RGBA{226, 232, 240, sa}, true)
	}
	// Roof (triangle via thick angled lines + fill)
	for i := 0; i <= 26; i++ {
		w := float32(i) * 1.45
		vector.StrokeLine(dst, hx-w, hy-34+float32(i), hx+w, hy-34+float32(i), 2.0, color.RGBA{220, 38, 38, 245}, true)
	}
	// Neon cyan-gold eaves trim (matches app icon arena ring)
	vector.StrokeLine(dst, hx-38, hy-8, hx+38, hy-8, 2.5, color.RGBA{56, 189, 248, 235}, true)
	// Stylized "W" crest on the roof gable (wPokemon Kids brand emblem)
	vector.StrokeLine(dst, hx-10, hy-23, hx-5, hy-11, 3.8, color.RGBA{56, 189, 248, 230}, true)
	vector.StrokeLine(dst, hx-5, hy-11, hx, hy-19, 3.8, color.RGBA{56, 189, 248, 230}, true)
	vector.StrokeLine(dst, hx, hy-19, hx+5, hy-11, 3.8, color.RGBA{56, 189, 248, 230}, true)
	vector.StrokeLine(dst, hx+5, hy-11, hx+10, hy-23, 3.8, color.RGBA{56, 189, 248, 230}, true)
	vector.StrokeLine(dst, hx-10, hy-23, hx-5, hy-11, 2.2, color.RGBA{250, 204, 21, 255}, true)
	vector.StrokeLine(dst, hx-5, hy-11, hx, hy-19, 2.2, color.RGBA{250, 204, 21, 255}, true)
	vector.StrokeLine(dst, hx, hy-19, hx+5, hy-11, 2.2, color.RGBA{250, 204, 21, 255}, true)
	vector.StrokeLine(dst, hx+5, hy-11, hx+10, hy-23, 2.2, color.RGBA{250, 204, 21, 255}, true)
	// Wooden Mailbox beside the house with red flag (up when awake!)
	mx := hx - 44
	my := hy + 10
	vector.DrawFilledRect(dst, mx-2, my, 4, 20, color.RGBA{120, 53, 15, 245}, true)
	vector.DrawFilledRect(dst, mx-11, my-9, 22, 11, color.RGBA{146, 64, 14, 245}, true)
	vector.StrokeRect(dst, mx-11, my-9, 22, 11, 1.4, color.RGBA{254, 243, 199, 220}, true)
	if sleeping {
		// Flag down
		vector.StrokeLine(dst, mx+11, my-4, mx+17, my-4, 2.2, color.RGBA{239, 68, 68, 235}, true)
	} else {
		// Flag up!
		vector.StrokeLine(dst, mx+11, my-4, mx+11, my-16, 2.5, color.RGBA{239, 68, 68, 255}, true)
		vector.DrawFilledRect(dst, mx+11, my-16, 6, 4, color.RGBA{239, 68, 68, 255}, true)
	}
	// Door
	doorCol := color.RGBA{120, 53, 15, 245}
	if !sleeping {
		doorCol = color.RGBA{15, 23, 42, 245}
	}
	vector.DrawFilledRect(dst, hx-9, hy+6, 18, 22, doorCol, true)
	// Window
	winCol := color.RGBA{56, 189, 248, 230}
	if sleeping {
		winCol = color.RGBA{250, 204, 21, 210}
	}
	vector.DrawFilledRect(dst, hx+13, hy+4, 11, 11, winCol, true)
	vector.StrokeRect(dst, hx+13, hy+4, 11, 11, 1.2, color.RGBA{120, 53, 15, 230}, true)
}

// drawPickupItem renders crisp, recognizable arcade items instead of plain colored dots.
func drawPickupItem(dst *ebiten.Image, kind string, cx, cy float32, elapsed float64) {
	pulse := float32(1.0 + 0.08*math.Sin(elapsed*6))
	switch kind {
	case "berry":
		// Juicy red/pink berry with green leaf and white shine
		r := 14 * pulse
		vector.DrawFilledCircle(dst, cx, cy+2, r, color.RGBA{239, 68, 68, 245}, true)
		vector.StrokeCircle(dst, cx, cy+2, r, 2.0, color.RGBA{255, 255, 255, 220}, true)
		vector.DrawFilledCircle(dst, cx-4, cy-2, 4, color.RGBA{255, 255, 255, 210}, true)
		vector.StrokeLine(dst, cx, cy-r+2, cx+8, cy-r-7, 4.5, color.RGBA{34, 197, 94, 245}, true)
	case "rage_orb":
		// Golden lightning bolt inside glowing aura
		vector.DrawFilledCircle(dst, cx, cy, 17*pulse, color.RGBA{250, 204, 21, 90}, true)
		vector.StrokeCircle(dst, cx, cy, 17*pulse, 2.0, color.RGBA{250, 204, 21, 230}, true)
		vector.StrokeLine(dst, cx+4, cy-11, cx-5, cy+1, 4.5, color.RGBA{250, 204, 21, 250}, true)
		vector.StrokeLine(dst, cx-5, cy+1, cx+5, cy+1, 4.5, color.RGBA{250, 204, 21, 250}, true)
		vector.StrokeLine(dst, cx+5, cy+1, cx-4, cy+12, 4.5, color.RGBA{255, 255, 255, 245}, true)
	default:
		// 5-point Shield Star
		vector.DrawFilledCircle(dst, cx, cy, 16*pulse, color.RGBA{56, 189, 248, 95}, true)
		for i := 0; i < 5; i++ {
			a1 := elapsed*1.6 + float64(i)*(2*math.Pi/5) - math.Pi/2
			a2 := a1 + (2*math.Pi/5)*2
			x1 := cx + float32(math.Cos(a1)*14*float64(pulse))
			y1 := cy + float32(math.Sin(a1)*14*float64(pulse))
			x2 := cx + float32(math.Cos(a2)*14*float64(pulse))
			y2 := cy + float32(math.Sin(a2)*14*float64(pulse))
			vector.StrokeLine(dst, x1, y1, x2, y2, 3.0, color.RGBA{125, 211, 252, 245}, true)
		}
		vector.DrawFilledCircle(dst, cx, cy, 5, color.RGBA{255, 255, 255, 235}, true)
	}
}

// drawMarioItem renders Super Mario-inspired Mushroom, Fire Flower, or Healing Medicine.
func drawMarioItem(dst *ebiten.Image, kind string, cx, cy float32, elapsed float64) {
	bob := float32(math.Sin(elapsed*7) * 4)
	y := cy + bob
	switch kind {
	case "mushroom":
		// Stem
		vector.DrawFilledRect(dst, cx-7, y+2, 14, 12, color.RGBA{254, 243, 199, 245}, true)
		// Red cap + white spots
		vector.DrawFilledCircle(dst, cx, y, 16, color.RGBA{239, 68, 68, 245}, true)
		vector.DrawFilledCircle(dst, cx-6, y-3, 4.5, color.RGBA{255, 255, 255, 245}, true)
		vector.DrawFilledCircle(dst, cx+6, y-3, 4.5, color.RGBA{255, 255, 255, 245}, true)
		vector.DrawFilledCircle(dst, cx, y-8, 3.8, color.RGBA{255, 255, 255, 245}, true)
	case "flower":
		// Stem + leaves
		vector.StrokeLine(dst, cx, y+4, cx, y+18, 4.0, color.RGBA{34, 197, 94, 245}, true)
		// Fire petals
		vector.DrawFilledCircle(dst, cx, y, 16, color.RGBA{249, 115, 22, 245}, true)
		vector.DrawFilledCircle(dst, cx, y, 10, color.RGBA{250, 204, 21, 245}, true)
		vector.DrawFilledCircle(dst, cx, y, 5, color.RGBA{255, 255, 255, 245}, true)
	case "medicine":
		// Emerald potion bottle with white cross
		vector.DrawFilledRect(dst, cx-10, y-8, 20, 22, color.RGBA{16, 185, 129, 245}, true)
		vector.StrokeRect(dst, cx-10, y-8, 20, 22, 1.8, color.RGBA{255, 255, 255, 235}, true)
		vector.StrokeLine(dst, cx-5, y+3, cx+5, y+3, 3.0, color.RGBA{255, 255, 255, 245}, true)
		vector.StrokeLine(dst, cx, y-2, cx, y+8, 3.0, color.RGBA{255, 255, 255, 245}, true)
	}
}

// drawDirtMound renders a compact (~22px) color-coded treasure mound near the Minicasa:
// green = heal, brown = normal/fury, red = special/evolution.
func drawDirtMound(dst *ebiten.Image, cx, cy float32, kind string, empty, digging bool, elapsed float64) {
	if empty && !digging {
		// Subtle flat pit while respawning
		vector.DrawFilledCircle(dst, cx, cy+3, 9, color.RGBA{68, 34, 12, 160}, true)
		vector.StrokeCircle(dst, cx, cy+3, 9, 1.2, color.RGBA{120, 53, 15, 180}, true)
		return
	}

	var mainCol, darkCol, speckCol color.RGBA
	switch kind {
	case "green":
		mainCol = color.RGBA{34, 197, 94, 240}
		darkCol = color.RGBA{21, 128, 61, 240}
		speckCol = color.RGBA{187, 247, 208, 240}
	case "red":
		mainCol = color.RGBA{239, 68, 68, 240}
		darkCol = color.RGBA{185, 28, 28, 240}
		speckCol = color.RGBA{253, 224, 71, 245}
	case "boss_evo":
		mainCol = color.RGBA{168, 85, 247, 245}
		darkCol = color.RGBA{107, 33, 168, 245}
		speckCol = color.RGBA{250, 204, 21, 255}
		pulseR := float32(13.0 + math.Sin(elapsed*5)*2.0)
		vector.StrokeCircle(dst, cx, cy+2, pulseR, 1.8, color.RGBA{250, 204, 21, 210}, true)
	default: // brown
		mainCol = color.RGBA{161, 98, 7, 240}
		darkCol = color.RGBA{113, 63, 18, 240}
		speckCol = color.RGBA{217, 119, 6, 240}
	}

	vector.DrawFilledCircle(dst, cx, cy+2, 10, mainCol, true)
	vector.DrawFilledCircle(dst, cx-5, cy+4, 6.5, darkCol, true)
	vector.DrawFilledCircle(dst, cx+5, cy+4, 6.5, darkCol, true)
	vector.DrawFilledRect(dst, cx-11, cy+5, 22, 4.5, darkCol, true)
	vector.DrawFilledCircle(dst, cx-3, cy, 1.8, speckCol, true)
	vector.DrawFilledCircle(dst, cx+4, cy+1, 1.8, speckCol, true)

	if digging {
		for i := -1; i <= 1; i++ {
			dy := float32(math.Mod(elapsed*18+float64(i+2), 1.0) * 14)
			vector.DrawFilledCircle(dst, cx+float32(i*6), cy-4-dy, 2.5, mainCol, true)
		}
	}
}
