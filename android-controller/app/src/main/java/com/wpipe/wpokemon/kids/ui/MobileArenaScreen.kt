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
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wpipe.wpokemon.kids.data.MobileSnapshot
import kotlin.math.roundToInt

@Composable
fun MobileArenaScreen(
    snapshot: MobileSnapshot,
    localIp: String,
    onToggleMode: () -> Unit,
    onStopHost: () -> Unit
) {
    val view = LocalView.current
    DisposableEffect(view) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
    var showIpCard by remember { mutableStateOf(false) }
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

        // Boss Sprite when Boss mode is active
        if (snapshot.boss.active) {
            val bx = (snapshot.boss.x * sx).roundToInt()
            val by = (snapshot.boss.y * sy).roundToInt()
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.offset { IntOffset(bx - 60, by - 85) }.width(120.dp)
            ) {
                Text(
                    text = "👹 ${snapshot.boss.specie.uppercase()}",
                    color = Color(0xFFFACC15),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black
                )
                LinearProgressIndicator(
                    progress = { (snapshot.boss.hp.toFloat() / snapshot.boss.maxHp.toFloat()).coerceIn(0f, 1f) },
                    color = Color(0xFFEF4444),
                    trackColor = Color(0xFF334155),
                    modifier = Modifier.width(74.dp).height(6.dp).clip(RoundedCornerShape(3.dp))
                )
                Spacer(Modifier.height(2.dp))
                SpriteAvatar(
                    specie = snapshot.boss.specie,
                    modifier = Modifier.size(58.dp)
                )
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

        // Top Banner + Controls
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            val status = when (snapshot.phase) {
                "warm_up" -> "📱 ARENA • ${snapshot.players.size} jug. (IP: $localIp)"
                "countdown" -> "¡LISTOS! ${snapshot.countdownSec}"
                "fighting" -> "⚔ ${snapshot.mode.uppercase()} • ${snapshot.timeLeftSec}s"
                "ended" -> "🏆 ¡GANADOR: ${snapshot.winnerName}!"
                else -> snapshot.phase
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color(0xCC0F172A))
                    .border(1.5.dp, Color(0xFFFACC15), RoundedCornerShape(16.dp))
                    .padding(horizontal = 12.dp, vertical = 6.dp)
            ) {
                Text(status, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = 12.sp)
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onToggleMode,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (snapshot.mode == "boss") Color(0xFFEA580C) else Color(0xFF2563EB)
                    )
                ) {
                    Text(
                        if (snapshot.mode == "boss") "👹 BOSS" else "⚔ PvP",
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp
                    )
                }
                Button(
                    onClick = { showIpCard = !showIpCard },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF334155))
                ) {
                    Text("📡 IP", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                }
                Button(
                    onClick = onStopHost,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEF4444))
                ) {
                    Text("Cerrar", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                }
            }
        }

        if (showIpCard) {
            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .clip(RoundedCornerShape(20.dp))
                    .background(Color(0xEE0F172A))
                    .border(2.dp, Color(0xFF38BDF8), RoundedCornerShape(20.dp))
                    .padding(20.dp)
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("📡 CONECTAR MÓVILES DE LOS NIÑOS", color = Color(0xFFFACC15), fontWeight = FontWeight.Black, fontSize = 15.sp)
                    Spacer(Modifier.height(8.dp))
                    Text(
                        text = localIp,
                        color = Color.White,
                        fontWeight = FontWeight.Black,
                        fontSize = 28.sp
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Conecta los otros móviles al Hotspot de este teléfono.\nSi no aparece solo, pulsa '🔌 IP' en el móvil del niño.",
                        color = Color(0xFFCBD5E1),
                        fontSize = 12.sp
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(onClick = { showIpCard = false }) {
                        Text("OK")
                    }
                }
            }
        }
    }
}
