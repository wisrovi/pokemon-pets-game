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
