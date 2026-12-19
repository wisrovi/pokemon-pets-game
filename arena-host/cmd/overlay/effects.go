package main

import (
	"image/color"
	"math"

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
