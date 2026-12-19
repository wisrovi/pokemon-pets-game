package com.wpipe.wpokemon.kids.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wpipe.wpokemon.kids.data.MobileSnapshot
import kotlin.math.roundToInt

@Composable
fun MobileArenaScreen(
    snapshot: MobileSnapshot,
    onStopHost: () -> Unit
) {
    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    listOf(Color(0xFF1E293B), Color(0xFF0F172A), Color(0xFF090D16))
                )
            )
    ) {
        val density = LocalDensity.current
        val wPx = with(density) { maxWidth.toPx() }
        val hPx = with(density) { maxHeight.toPx() }
        val sx = wPx / 1280f
        val sy = hPx / 720f

        // Projectiles + Minicasa Canvas
        Canvas(modifier = Modifier.fillMaxSize()) {
            // Small Minicasa in corner
            val hx = (snapshot.houseX * sx).toFloat()
            val hy = (snapshot.houseY * sy).toFloat()
            drawCircle(color = Color(0xFFDC2626), radius = 18f, center = Offset(hx, hy - 10f))
            drawCircle(color = Color(0xFFFEF3C7), radius = 14f, center = Offset(hx, hy + 6f))

            for (p in snapshot.projectiles) {
                val col = when (p.element.lowercase()) {
                    "fire" -> Color(0xFFFF6B35)
                    "water" -> Color(0xFF3498DB)
                    "grass" -> Color(0xFF2ECC71)
                    "electric" -> Color(0xFFFACC15)
                    "ice" -> Color(0xFF74B9FF)
                    else -> Color(0xFFA855F7)
                }
                val px = (p.x * sx).toFloat()
                val py = (p.y * sy).toFloat()
                val rad = (p.radius * sx * 0.85).toFloat().coerceAtLeast(6f)
                drawCircle(color = col.copy(alpha = 0.4f), radius = rad * 1.4f, center = Offset(px, py))
                drawCircle(color = col, radius = rad, center = Offset(px, py))
            }
        }

        // Smaller Pokémon sprites for mobile screen
        for (f in snapshot.players) {
            if (f.state == "ko" || f.state == "respawning") continue
            val cx = (f.x * sx).roundToInt()
            val cy = (f.y * sy).roundToInt()
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.offset { IntOffset(cx - 75, cy - 95) }.width(150.dp)
            ) {
                Text(
                    text = "${f.name} ${"♥".repeat(f.hearts.coerceAtLeast(0))}",
                    color = Color.White,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                LinearProgressIndicator(
                    progress = { (f.hp.toFloat() / f.maxHp.toFloat()).coerceIn(0f, 1f) },
                    color = if (f.hp > 35) Color(0xFF22C55E) else Color(0xFFEF4444),
                    trackColor = Color(0xFF334155),
                    modifier = Modifier.width(56.dp).height(4.dp).clip(RoundedCornerShape(2.dp))
                )
                Spacer(Modifier.height(2.dp))
                SpriteAvatar(
                    specie = f.specie,
                    modifier = Modifier.size(38.dp)
                )
            }
        }

        // Top Banner + Stop Host Button
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            val status = when (snapshot.phase) {
                "warm_up" -> "📱 ARENA MÓVIL • ${snapshot.players.size} conectados (Esperando 2+)"
                "countdown" -> "¡LISTOS! ${snapshot.countdownSec}"
                "fighting" -> "⚔ PELEA • ${snapshot.timeLeftSec}s"
                "ended" -> "🏆 ¡GANADOR: ${snapshot.winnerName}!"
                else -> snapshot.phase
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color(0xCC0F172A))
                    .border(1.5.dp, Color(0xFFFACC15), RoundedCornerShape(16.dp))
                    .padding(horizontal = 14.dp, vertical = 6.dp)
            ) {
                Text(status, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
            }

            Button(
                onClick = onStopHost,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444))
            ) {
                Text("Cerrar Arena", color = Color.White, fontWeight = FontWeight.Bold)
            }
        }
    }
}
