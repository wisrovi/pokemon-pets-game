package com.wpipe.wpokemon.kids.ui

import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioManager
import android.media.ToneGenerator
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wpipe.wpokemon.kids.data.MobileSnapshot
import kotlinx.coroutines.delay
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

private data class ArenaPopup(
    val id: Long,
    val text: String,
    val color: Color,
    val x: Float,
    val y: Float,
    var age: Float = 0f,
    val ttl: Float = 1.05f
)

private data class ArenaShockwave(
    val x: Float,
    val y: Float,
    val color: Color,
    var age: Float = 0f,
    val ttl: Float = 0.42f
)

private data class ConfettiDot(
    var x: Float,
    var y: Float,
    val vx: Float,
    val vy: Float,
    val color: Color
)

private fun elemColor(elem: String): Color = when (elem.lowercase()) {
    "fire" -> Color(0xFFFF6B35)
    "water" -> Color(0xFF3498DB)
    "grass" -> Color(0xFF2ECC71)
    "electric" -> Color(0xFFFACC15)
    "ice" -> Color(0xFF74B9FF)
    "dragon" -> Color(0xFFA855F7)
    else -> Color(0xFFE2E8F0)
}

private fun elemIcon(elem: String): String = when (elem.lowercase()) {
    "fire" -> "🔥"
    "water" -> "💧"
    "grass" -> "🌿"
    "electric" -> "⚡"
    "ice" -> "❄️"
    "dragon" -> "🐉"
    "fighting" -> "🥊"
    else -> "⭐"
}

@Composable
private fun AnimatedArenaSprite(
    specie: String,
    facingX: Double,
    facingY: Double,
    isMoving: Boolean,
    animTick: Int,
    hitFlash: Boolean = false,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val framesByDir = remember(specie) {
        try {
            val clean = specie.lowercase().trim().replace(" ", "_")
            context.assets.open("sprites/pokemons/$clean.png").use { stream ->
                val sheet = BitmapFactory.decodeStream(stream) ?: return@remember null
                val w = sheet.width
                val h = sheet.height
                var fw = (w / 4).coerceAtLeast(1)
                var fh = fw
                if (h % 8 == 0 && w * 12 != h * 4) {
                    fh = (h / 8).coerceAtLeast(1)
                    val cols = (w / fh).coerceAtLeast(1)
                    fw = (w / cols).coerceAtLeast(1)
                }
                val cols = (w / fw).coerceAtLeast(1)
                Array(4) { r ->
                    val sy = (r * fh).coerceIn(0, (h - fh).coerceAtLeast(0))
                    List(cols) { c ->
                        val sx = (c * fw).coerceIn(0, (w - fw).coerceAtLeast(0))
                        Bitmap.createBitmap(sheet, sx, sy, fw.coerceAtMost(w - sx), fh.coerceAtMost(h - sy)).asImageBitmap()
                    }
                }
            }
        } catch (_: Exception) {
            null
        }
    }
    if (framesByDir != null) {
        val dir = if (kotlin.math.abs(facingX) >= kotlin.math.abs(facingY)) {
            if (facingX < 0) 1 else 2
        } else {
            if (facingY < 0) 3 else 0
        }
        val row = framesByDir[dir]
        val frameIdx = if (isMoving && row.isNotEmpty()) animTick % row.size else 0
        val tint = if (hitFlash) ColorFilter.tint(Color.White.copy(alpha = 0.65f), BlendMode.SrcAtop) else null
        Image(
            bitmap = row[frameIdx],
            contentDescription = specie,
            filterQuality = FilterQuality.None,
            colorFilter = tint,
            modifier = modifier
        )
    } else {
        SpriteAvatar(specie = specie, modifier = modifier)
    }
}

@Composable
private fun TvFocusableArenaButton(
    text: String,
    containerColor: Color,
    compact: Boolean = false,
    onClick: () -> Unit
) {
    var focused by remember { mutableStateOf(false) }
    Button(
        onClick = onClick,
        colors = ButtonDefaults.buttonColors(containerColor = containerColor),
        contentPadding = PaddingValues(horizontal = if (compact) 7.dp else 10.dp, vertical = 4.dp),
        modifier = Modifier
            .height(if (compact) 30.dp else 36.dp)
            .onFocusChanged { focused = it.isFocused }
            .border(
                width = if (focused) 2.5.dp else 0.dp,
                color = if (focused) Color(0xFFFACC15) else Color.Transparent,
                shape = RoundedCornerShape(18.dp)
            )
    ) {
        Text(text, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = if (compact) 10.sp else 11.sp, maxLines = 1)
    }
}

@Composable
fun MobileArenaScreen(
    snapshot: MobileSnapshot,
    localIp: String,
    onToggleMode: () -> Unit,
    onStopHost: () -> Unit,
    onWakeBoss: () -> Unit = {},
    onSpawnBot: () -> Unit = {},
    onResetRound: () -> Unit = {},
    onToggleAutoAim: () -> Unit = {}
) {
    val view = LocalView.current
    DisposableEffect(view) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }

    val config = LocalConfiguration.current
    val isTv = (config.uiMode and Configuration.UI_MODE_TYPE_MASK) == Configuration.UI_MODE_TYPE_TELEVISION
    val safePad = if (isTv) 20.dp else 8.dp

    var showIpCard by remember { mutableStateOf(false) }
    BackHandler {
        if (showIpCard) showIpCard = false else onStopHost()
    }
    var audioEnabled by remember { mutableStateOf(true) }
    var themeIndex by remember { mutableIntStateOf(0) } // 0=Arcade, 1=Grass, 2=Ubuntu, 3=Windows
    val themeNames = listOf("🌌 Arcade", "🌿 Estadio", "🐧 Ubuntu", "🪟 Windows")

    val toneGen = remember {
        try {
            ToneGenerator(AudioManager.STREAM_MUSIC, 65)
        } catch (_: Exception) {
            null
        }
    }
    DisposableEffect(Unit) {
        onDispose {
            try { toneGen?.release() } catch (_: Exception) {}
        }
    }

    var elapsed by remember { mutableFloatStateOf(0f) }
    var wallFlash by remember { mutableFloatStateOf(0f) }
    var lastEventId by remember { mutableLongStateOf(0L) }
    var lastCountdown by remember { mutableIntStateOf(0) }
    val popups = remember { mutableStateListOf<ArenaPopup>() }
    val shockwaves = remember { mutableStateListOf<ArenaShockwave>() }
    val confetti = remember { mutableStateListOf<ConfettiDot>() }

    // 60fps animation clock for bobbing, smoke, popups, shockwaves, confetti, wall flash
    LaunchedEffect(Unit) {
        while (true) {
            val dt = 0.033f
            elapsed += dt
            if (wallFlash > 0f) wallFlash = (wallFlash - dt).coerceAtLeast(0f)
            val pIter = popups.listIterator()
            while (pIter.hasNext()) {
                val p = pIter.next()
                p.age += dt
                if (p.age >= p.ttl) pIter.remove()
            }
            val sIter = shockwaves.listIterator()
            while (sIter.hasNext()) {
                val s = sIter.next()
                s.age += dt
                if (s.age >= s.ttl) sIter.remove()
            }
            val cIter = confetti.listIterator()
            while (cIter.hasNext()) {
                val c = cIter.next()
                c.x += c.vx * dt
                c.y += c.vy * dt
                if (c.y > 760f) cIter.remove()
            }
            delay(33L)
        }
    }

    // Consume new engine events for popups, shockwaves, confetti & audio
    LaunchedEffect(snapshot.events) {
        for (ev in snapshot.events) {
            if (ev.id > lastEventId) {
                lastEventId = ev.id
                val col = elemColor(ev.element)
                if (ev.text.isNotBlank() && ev.kind != "spawn") {
                    popups.add(ArenaPopup(ev.id, ev.text, col, ev.x.toFloat(), ev.y.toFloat()))
                    while (popups.size > 10) popups.removeAt(0)
                }
                if (ev.kind == "wall_hit") {
                    wallFlash = 0.35f
                }
                if (ev.kind == "damage" || ev.kind == "ultimate" || ev.kind == "ko") {
                    shockwaves.add(ArenaShockwave(ev.x.toFloat(), ev.y.toFloat(), col))
                    while (shockwaves.size > 12) shockwaves.removeAt(0)
                }
                if (ev.kind == "ko") {
                    val cols = listOf(col, Color(0xFFFACC15), Color.White)
                    repeat(14) { i ->
                        val ang = (2.0 * Math.PI * i) / 14.0
                        confetti.add(
                            ConfettiDot(
                                x = ev.x.toFloat(),
                                y = ev.y.toFloat(),
                                vx = (cos(ang) * 140.0).toFloat(),
                                vy = (sin(ang) * 140.0).toFloat(),
                                color = cols[i % cols.size]
                            )
                        )
                    }
                }
                if (ev.kind == "match_end") {
                    confetti.clear()
                    val cols = listOf(Color(0xFFFACC15), Color(0xFFEF4444), Color(0xFF3498DB), Color(0xFF2ECC71), Color(0xFFA855F7))
                    repeat(65) { i ->
                        confetti.add(
                            ConfettiDot(
                                x = Random.nextFloat() * 1280f,
                                y = Random.nextFloat() * 220f,
                                vx = (Random.nextFloat() - 0.5f) * 180f,
                                vy = 100f + Random.nextFloat() * 180f,
                                color = cols[i % cols.size]
                            )
                        )
                    }
                }
                if (audioEnabled && toneGen != null) {
                    try {
                        val tone = when (ev.kind) {
                            "ultimate" -> ToneGenerator.TONE_PROP_BEEP2
                            "match_end" -> ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD
                            "pickup" -> ToneGenerator.TONE_PROP_ACK
                            "ko" -> ToneGenerator.TONE_PROP_NACK
                            else -> ToneGenerator.TONE_PROP_BEEP
                        }
                        toneGen.startTone(tone, 90)
                    } catch (_: Exception) {}
                }
            }
        }
    }

    LaunchedEffect(snapshot.countdownSec, snapshot.phase) {
        if (snapshot.phase == "countdown" && snapshot.countdownSec > 0 && snapshot.countdownSec != lastCountdown) {
            lastCountdown = snapshot.countdownSec
            if (audioEnabled) {
                try { toneGen?.startTone(ToneGenerator.TONE_PROP_BEEP, 80) } catch (_: Exception) {}
            }
        } else if (snapshot.phase != "countdown") {
            lastCountdown = 0
        }
    }

    val bgBrush = when (themeIndex) {
        1 -> Brush.radialGradient(listOf(Color(0xFF14532D), Color(0xFF064E3B), Color(0xFF022C22)))
        2 -> Brush.linearGradient(listOf(Color(0xFF4C1D95), Color(0xFF9A3412), Color(0xFF1E1B4B)))
        3 -> Brush.linearGradient(listOf(Color(0xFF0F172A), Color(0xFF1E3A8A), Color(0xFF0284C7)))
        else -> Brush.radialGradient(listOf(Color(0xFF1E293B), Color(0xFF0F172A), Color(0xFF050811)))
    }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(bgBrush)
    ) {
        val density = LocalDensity.current
        val wPx = with(density) { maxWidth.toPx() }
        val hPx = with(density) { maxHeight.toPx() }

        // Proportional 16:9 Arena scaling so TV 1080p/4K and phones keep crisp proportions
        val fitScale = min(wPx / 1280f, hPx / 720f).coerceAtLeast(0.25f)
        val arenaW = 1280f * fitScale
        val arenaH = 720f * fitScale
        val offX = (wPx - arenaW) / 2f
        val offY = (hPx - arenaH) / 2f

        val shakeAmp = (snapshot.screenShake * 16.0).toFloat()
        val shakeX = if (shakeAmp > 0.2f) (sin(elapsed * 55f) * shakeAmp) else 0f
        val shakeY = if (shakeAmp > 0.2f) (cos(elapsed * 48f) * shakeAmp) else 0f

        fun toScreen(ax: Float, ay: Float): Offset =
            Offset(offX + ax * fitScale + shakeX, offY + ay * fitScale + shakeY)

        // Canvas layer: Stadium markings, Mounds, Minicasa, Pickups, Shadows, Projectiles, Shockwaves, Confetti
        Canvas(modifier = Modifier.fillMaxSize()) {
            // Theme-specific desktop/stadium backdrop details
            when (themeIndex) {
                1 -> {
                    // Estadio: alternating turf stripes + halfway line
                    for (stripe in 0 until 8 step 2) {
                        drawRect(
                            color = Color.White.copy(alpha = 0.03f),
                            topLeft = Offset(offX + stripe * (arenaW / 8f), offY + 12f * fitScale),
                            size = Size(arenaW / 8f, arenaH - 24f * fitScale)
                        )
                    }
                    drawLine(
                        color = Color.White.copy(alpha = 0.14f),
                        start = Offset(offX + arenaW / 2f, offY + 12f * fitScale),
                        end = Offset(offX + arenaW / 2f, offY + arenaH - 12f * fitScale),
                        strokeWidth = 2.5f * fitScale
                    )
                }
                2 -> {
                    // Ubuntu Desktop: subtle top GNOME bar + left app dock
                    drawRect(
                        color = Color.Black.copy(alpha = 0.35f),
                        topLeft = Offset(0f, 0f),
                        size = Size(size.width, 26f * fitScale)
                    )
                    drawRect(
                        color = Color.Black.copy(alpha = 0.30f),
                        topLeft = Offset(0f, 26f * fitScale),
                        size = Size(38f * fitScale, size.height - 26f * fitScale)
                    )
                    val dockColors = listOf(Color(0xFFE95420), Color(0xFF38BDF8), Color(0xFFFACC15), Color(0xFF22C55E))
                    dockColors.forEachIndexed { idx, dc ->
                        drawRoundRect(
                            color = dc.copy(alpha = 0.55f),
                            topLeft = Offset(8f * fitScale, (110f + idx * 42f) * fitScale),
                            size = Size(22f * fitScale, 22f * fitScale),
                            cornerRadius = androidx.compose.ui.geometry.CornerRadius(5f * fitScale, 5f * fitScale)
                        )
                    }
                }
                3 -> {
                    // Windows Desktop: subtle bottom taskbar + Start icon
                    val tbH = 34f * fitScale
                    drawRect(
                        color = Color(0xFF020617).copy(alpha = 0.55f),
                        topLeft = Offset(0f, size.height - tbH),
                        size = Size(size.width, tbH)
                    )
                    val sx = size.width / 2f - 48f * fitScale
                    val sy = size.height - tbH + 8f * fitScale
                    for (r in 0..1) {
                        for (c in 0..1) {
                            drawRect(
                                color = Color(0xFF38BDF8).copy(alpha = 0.75f),
                                topLeft = Offset(sx + c * 9f * fitScale, sy + r * 9f * fitScale),
                                size = Size(7.5f * fitScale, 7.5f * fitScale)
                            )
                        }
                    }
                }
            }

            // Subtle Stadium / Arena border + Wall-hit red pulse + Center Pokeball watermark
            val borderCol = if (wallFlash > 0f) Color(0xFFEF4444).copy(alpha = (wallFlash * 2.2f).coerceIn(0f, 0.85f)) else Color.White.copy(alpha = 0.09f)
            drawRect(
                color = borderCol,
                topLeft = Offset(offX + 12f * fitScale, offY + 12f * fitScale),
                size = Size(arenaW - 24f * fitScale, arenaH - 24f * fitScale),
                style = Stroke(width = (if (wallFlash > 0f) 4.5f else 2.5f) * fitScale)
            )
            val center = toScreen(640f, 360f)
            drawArc(
                color = Color(0xFFEF4444).copy(alpha = 0.07f),
                startAngle = 180f,
                sweepAngle = 180f,
                useCenter = true,
                topLeft = Offset(center.x - 110f * fitScale, center.y - 110f * fitScale),
                size = Size(220f * fitScale, 220f * fitScale)
            )
            drawCircle(
                color = Color.White.copy(alpha = if (themeIndex == 1) 0.16f else 0.07f),
                radius = 110f * fitScale,
                center = center,
                style = Stroke(width = 3f * fitScale)
            )
            drawCircle(
                color = Color.White.copy(alpha = if (themeIndex == 1) 0.18f else 0.08f),
                radius = 28f * fitScale,
                center = center,
                style = Stroke(width = 2.5f * fitScale)
            )

            // 1. 4 Color-Coded Dirt Mounds
            for (m in snapshot.mounds) {
                val mp = toScreen(m.x.toFloat(), m.y.toFloat())
                val rimCol = when (m.kind) {
                    "green" -> Color(0xFF22C55E)
                    "red" -> Color(0xFFEF4444)
                    "boss_evo" -> Color(0xFFA855F7)
                    else -> Color(0xFFD97706)
                }
                val alpha = if (m.empty) 0.32f else 0.92f
                drawOval(
                    color = Color(0xFF451A03).copy(alpha = alpha),
                    topLeft = Offset(mp.x - 24f * fitScale, mp.y - 10f * fitScale),
                    size = Size(48f * fitScale, 20f * fitScale)
                )
                drawOval(
                    color = rimCol.copy(alpha = alpha),
                    topLeft = Offset(mp.x - 24f * fitScale, mp.y - 10f * fitScale),
                    size = Size(48f * fitScale, 20f * fitScale),
                    style = Stroke(width = 2.5f * fitScale)
                )
                if (!m.empty) {
                    val pulse = 5f * fitScale + sin(elapsed * 4f) * 1.5f * fitScale
                    drawCircle(color = rimCol, radius = pulse, center = Offset(mp.x, mp.y - 4f * fitScale))
                }
            }

            // 2. Detailed Minicasa ("W" emblem + pitched roof + chimney smoke)
            val houseJitter = if (snapshot.houseShaking) sin(elapsed * 60f) * 5f * fitScale else 0f
            val hp = toScreen(snapshot.houseX.toFloat(), snapshot.houseY.toFloat()) + Offset(houseJitter, 0f)
            val hs = fitScale
            // Chimney & smoke
            drawRect(Color(0xFF78350F), Offset(hp.x + 16f * hs, hp.y - 46f * hs), Size(10f * hs, 18f * hs))
            if (snapshot.houseSleeping) {
                val smokeY = hp.y - 54f * hs - ((elapsed * 18f) % 22f) * hs
                drawCircle(Color.White.copy(alpha = 0.35f), 5f * hs, Offset(hp.x + 21f * hs, smokeY))
                drawCircle(Color.White.copy(alpha = 0.22f), 7f * hs, Offset(hp.x + 24f * hs, smokeY - 10f * hs))
                val wakeR = (52f + sin(elapsed * 4f) * 5f) * hs
                drawCircle(Color(0xFFFACC15).copy(alpha = 0.32f), wakeR, hp, style = Stroke(2f * hs))
            }
            // Walls + Glowing Window + Door + Mailbox Flag
            drawRect(Color(0xFFFEF3C7), Offset(hp.x - 28f * hs, hp.y - 10f * hs), Size(56f * hs, 36f * hs))
            drawRect(Color(0xFFFDE047), Offset(hp.x - 22f * hs, hp.y - 3f * hs), Size(10f * hs, 10f * hs))
            drawRect(Color(0xFF78350F), Offset(hp.x - 9f * hs, hp.y + 4f * hs), Size(18f * hs, 22f * hs))
            drawRect(Color(0xFF334155), Offset(hp.x + 32f * hs, hp.y + 6f * hs), Size(4f * hs, 18f * hs))
            drawRect(Color(0xFFEF4444), Offset(hp.x + 32f * hs, hp.y + 4f * hs), Size(10f * hs, 6f * hs))
            // Pitched Roof
            val roof = Path().apply {
                moveTo(hp.x, hp.y - 42f * hs)
                lineTo(hp.x - 36f * hs, hp.y - 8f * hs)
                lineTo(hp.x + 36f * hs, hp.y - 8f * hs)
                close()
            }
            drawPath(roof, Color(0xFFDC2626))
            drawPath(roof, Color(0xFF7F1D1D), style = Stroke(2f * hs))
            // Yellow W badge on roof
            drawCircle(Color(0xFFFACC15), 9f * hs, Offset(hp.x, hp.y - 21f * hs))

            // 3. Pickups
            for (pk in snapshot.pickups) {
                val pkp = toScreen(pk.x.toFloat(), pk.y.toFloat() + sin(elapsed * 5f + pk.x.toFloat()) * 4f)
                val pkCol = when (pk.kind) {
                    "berry" -> Color(0xFF22C55E)
                    "shield_star" -> Color(0xFF38BDF8)
                    else -> Color(0xFFFACC15)
                }
                drawCircle(pkCol.copy(alpha = 0.28f), 16f * hs, pkp)
                drawCircle(pkCol, 9f * hs, pkp)
                drawCircle(Color.White, 4f * hs, pkp)
            }

            // 4. Player ground shadows, Ult Auras, Shield Domes & Respawn Pokeballs
            for (f in snapshot.players) {
                if (f.state == "ko") continue
                val fp = toScreen(f.x.toFloat(), f.y.toFloat())
                if (f.state == "respawning") {
                    drawCircle(Color(0xFFFACC15).copy(alpha = 0.7f), (22f + sin(elapsed * 8f) * 3f) * hs, fp, style = Stroke(2.5f * hs))
                    drawCircle(Color(0xFFEF4444), 13f * hs, Offset(fp.x, fp.y - 2f * hs))
                    drawCircle(Color.White, 12f * hs, Offset(fp.x, fp.y + 2f * hs))
                    drawCircle(Color(0xFF0F172A), 4f * hs, fp)
                    continue
                }
                if (f.magnetPulled) {
                    drawLine(Color(0xFFC084FC).copy(alpha = 0.5f), center, fp, strokeWidth = 2f * hs)
                }
                if (kotlin.math.abs(f.inputX) > 0.2 || kotlin.math.abs(f.inputY) > 0.2) {
                    drawCircle(
                        color = Color.White.copy(alpha = 0.22f),
                        radius = (5f + sin(elapsed * 20f) * 2f) * hs,
                        center = Offset(fp.x - (f.facingX * 14f * hs).toFloat(), fp.y + 18f * hs)
                    )
                }
                drawOval(
                    color = Color.Black.copy(alpha = 0.35f),
                    topLeft = Offset(fp.x - 20f * hs, fp.y + 18f * hs),
                    size = Size(40f * hs, 12f * hs)
                )
                if (f.rage >= 100) {
                    drawCircle(
                        color = Color(0xFFFACC15).copy(alpha = 0.75f),
                        radius = (34f + sin(elapsed * 10f) * 4f) * hs,
                        center = fp,
                        style = Stroke(3f * hs)
                    )
                }
                if (f.shieldTimer > 0) {
                    drawCircle(Color(0xFF38BDF8).copy(alpha = 0.24f), 36f * hs, fp)
                    drawCircle(Color(0xFF38BDF8).copy(alpha = 0.8f), 36f * hs, fp, style = Stroke(2f * hs))
                }
            }

            // 5. Boss shadow + Giant/Flower aura
            if (snapshot.boss.active && snapshot.boss.hp > 0) {
                val bpGround = toScreen(snapshot.boss.x.toFloat(), snapshot.boss.y.toFloat())
                val bScale = snapshot.boss.scale.toFloat().coerceAtLeast(1f)
                val bp = Offset(bpGround.x, bpGround.y - snapshot.boss.z.toFloat() * hs)
                drawOval(
                    color = Color.Black.copy(alpha = 0.42f),
                    topLeft = Offset(bpGround.x - 28f * bScale * hs, bpGround.y + 20f * bScale * hs),
                    size = Size(56f * bScale * hs, 16f * bScale * hs)
                )
                val auraCol = if (snapshot.boss.enraged) Color(0xFFEF4444) else if (snapshot.boss.flowerActive) Color(0xFFF97316) else Color(0xFFA855F7)
                val auraR = (38f * bScale + sin(elapsed * 10f) * 5f) * hs
                drawCircle(
                    color = auraCol.copy(alpha = 0.75f),
                    radius = auraR,
                    center = bp,
                    style = Stroke(3.5f * hs)
                )
                if (snapshot.autoAimEnabled) {
                    drawCircle(
                        color = Color(0xFF22C55E).copy(alpha = 0.55f),
                        radius = auraR + 10f * hs,
                        center = bp,
                        style = Stroke(2f * hs)
                    )
                }
            }

            // 6. Projectiles with glow halo + Ultimate comet tail
            for (p in snapshot.projectiles) {
                val col = elemColor(p.element)
                val pp = toScreen(p.x.toFloat(), p.y.toFloat())
                val rad = (p.radius.toFloat() * hs).coerceAtLeast(7f)
                if (p.isUlt) {
                    val tail1 = toScreen((p.x - p.vx * 0.035).toFloat(), (p.y - p.vy * 0.035).toFloat())
                    val tail2 = toScreen((p.x - p.vx * 0.07).toFloat(), (p.y - p.vy * 0.07).toFloat())
                    drawCircle(col.copy(alpha = 0.28f), rad * 0.9f, tail1)
                    drawCircle(col.copy(alpha = 0.14f), rad * 0.65f, tail2)
                }
                drawCircle(col.copy(alpha = 0.35f), rad * 1.55f, pp)
                drawCircle(col, rad, pp)
                drawCircle(Color.White.copy(alpha = 0.85f), rad * 0.45f, pp)
            }

            // 7. Shockwaves
            for (s in shockwaves) {
                val frac = (1f - s.age / s.ttl).coerceIn(0f, 1f)
                val sp = toScreen(s.x, s.y)
                drawCircle(
                    color = s.color.copy(alpha = frac * 0.85f),
                    radius = (18f + (1f - frac) * 72f) * hs,
                    center = sp,
                    style = Stroke(3.5f * hs)
                )
            }

            // 8. Confetti
            for (c in confetti) {
                val cp = toScreen(c.x, c.y)
                drawRect(c.color, cp, Size(8f * hs, 8f * hs))
            }
        }

        // Mound labels & Minicasa "wPokemon-Kids" sign + Zzz (centered pill badges, zero overlap)
        val lblW = 84.dp
        val lblWpx = with(density) { lblW.toPx() }.roundToInt()
        for (m in snapshot.mounds) {
            if (m.empty) continue
            val mp = toScreen(m.x.toFloat(), m.y.toFloat())
            val lbl = when (m.kind) {
                "green" -> "+HP"
                "red" -> "EVOLVE"
                "boss_evo" -> "BOSS 4x"
                else -> "+FURY"
            }
            val lblCol = when (m.kind) {
                "green" -> Color(0xFF4ADE80)
                "red" -> Color(0xFFF87171)
                "boss_evo" -> Color(0xFFC084FC)
                else -> Color(0xFFFBBF24)
            }
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .offset { IntOffset((mp.x - lblWpx / 2f).roundToInt(), (mp.y + 13f * fitScale).roundToInt()) }
                    .width(lblW)
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .background(Color(0xCC0F172A))
                        .padding(horizontal = 5.dp, vertical = 1.dp)
                ) {
                    Text(
                        text = lbl,
                        color = lblCol,
                        fontSize = (9.5f * fitScale.coerceIn(0.85f, 1.3f)).sp,
                        fontWeight = FontWeight.Black,
                        maxLines = 1
                    )
                }
            }
        }

        val housePos = toScreen(snapshot.houseX.toFloat(), snapshot.houseY.toFloat())
        val signW = 116.dp
        val signWpx = with(density) { signW.toPx() }.roundToInt()
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .offset { IntOffset((housePos.x - signWpx / 2f).roundToInt(), (housePos.y + 28f * fitScale).roundToInt()) }
                .width(signW)
        ) {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(6.dp))
                    .background(Color(0xCC0F172A))
                    .padding(horizontal = 6.dp, vertical = 1.dp)
            ) {
                Text(
                    text = "wPokemon-Kids",
                    color = Color(0xFFFEF3C7),
                    fontSize = (10f * fitScale.coerceIn(0.85f, 1.3f)).sp,
                    fontWeight = FontWeight.ExtraBold,
                    maxLines = 1
                )
            }
        }
        if (snapshot.houseSleeping) {
            val bobZ = sin(elapsed * 3f) * 5f * fitScale
            Text(
                text = "Zzz",
                color = Color(0xFFFACC15),
                fontSize = (13f * fitScale.coerceIn(0.9f, 1.4f)).sp,
                fontWeight = FontWeight.Black,
                modifier = Modifier.offset { IntOffset((housePos.x + 18f * fitScale).roundToInt(), (housePos.y - 48f * fitScale + bobZ).roundToInt()) }
            )
        }

        // Boss Sprite + Segmented HUD (scaled proportionally up to 4x!)
        if (snapshot.boss.active && snapshot.boss.hp > 0) {
            val bScale = snapshot.boss.scale.toFloat().coerceAtLeast(1f)
            val bossDp = (68f * bScale * fitScale / density.density).coerceIn(52f, 260f).dp
            val boxW = (160f * fitScale / density.density).coerceIn(130f, 240f).dp
            val bx = (offX + snapshot.boss.x.toFloat() * fitScale + shakeX).roundToInt()
            val by = (offY + (snapshot.boss.y.toFloat() - snapshot.boss.z.toFloat()) * fitScale + shakeY).roundToInt()
            val boxWpx = with(density) { boxW.toPx() }.roundToInt()
            val bossPx = with(density) { bossDp.toPx() }.roundToInt()

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .offset { IntOffset(bx - boxWpx / 2, by - bossPx / 2 - 42) }
                    .width(boxW)
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .background(Color(0xDD0F172A))
                        .border(1.5.dp, if (snapshot.boss.enraged) Color(0xFFEF4444) else Color(0xFFA855F7), RoundedCornerShape(10.dp))
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                ) {
                    Text(
                        text = "${if (snapshot.boss.enraged) "🔥 " else "👑 "}${snapshot.boss.specie.uppercase()} (${snapshot.boss.hp}/${snapshot.boss.maxHp})",
                        color = Color.White,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Black,
                        maxLines = 1
                    )
                }
                Spacer(Modifier.height(2.dp))
                LinearProgressIndicator(
                    progress = { (snapshot.boss.hp.toFloat() / snapshot.boss.maxHp.toFloat()).coerceIn(0f, 1f) },
                    color = if (snapshot.boss.enraged) Color(0xFFEF4444) else Color(0xFFA855F7),
                    trackColor = Color(0xFF1E293B),
                    modifier = Modifier.width(108.dp).height(7.dp).clip(RoundedCornerShape(4.dp))
                )
                Spacer(Modifier.height(3.dp))
                AnimatedArenaSprite(
                    specie = snapshot.boss.specie,
                    facingX = 0.0,
                    facingY = 1.0,
                    isMoving = true,
                    animTick = (elapsed * 8f).toInt(),
                    hitFlash = snapshot.boss.hitFlash,
                    modifier = Modifier.size(bossDp)
                )
            }
            // Boss's cute strolling pet companion
            val ppx = (offX + snapshot.boss.petX.toFloat() * fitScale + shakeX).roundToInt()
            val ppy = (offY + snapshot.boss.petY.toFloat() * fitScale + shakeY).roundToInt()
            AnimatedArenaSprite(
                specie = snapshot.boss.petSpecie,
                facingX = 1.0,
                facingY = 0.0,
                isMoving = true,
                animTick = (elapsed * 9f).toInt(),
                modifier = Modifier.offset { IntOffset(ppx - 18, ppy - 18) }.size(34.dp)
            )
        }

        // Player Sprites + Proportional HUDs + Respawn Countdown
        val spriteDp = (64f * fitScale / density.density).coerceIn(40f, 96f).dp
        val spritePx = with(density) { spriteDp.toPx() }.roundToInt()
        val hudW = 136.dp
        val hudWpx = with(density) { hudW.toPx() }.roundToInt()

        for (f in snapshot.players) {
            if (f.state == "ko") continue
            val cx = (offX + f.x.toFloat() * fitScale + shakeX).roundToInt()
            val cy = (offY + f.y.toFloat() * fitScale + shakeY).roundToInt()
            if (f.state == "respawning") {
                Text(
                    text = "RESPAWN ${ceil(f.respawnTimer).toInt().coerceAtLeast(1)}s",
                    color = Color(0xFFFACC15),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black,
                    modifier = Modifier.offset { IntOffset(cx - 42, cy - 36) }
                )
                continue
            }
            val isMoving = kotlin.math.abs(f.inputX) > 0.05 || kotlin.math.abs(f.inputY) > 0.05
            val idleBob = if (!isMoving) (sin(elapsed * 4f + cx * 0.01f) * 2.5f).roundToInt() else 0
            val clampedX = (cx - hudWpx / 2).coerceIn(8, (wPx - hudWpx - 8).roundToInt().coerceAtLeast(8))
            val clampedY = (cy - spritePx / 2 - 40 + idleBob).coerceAtLeast(112)
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.offset { IntOffset(clampedX, clampedY) }.width(hudW)
            ) {
                if (f.combo >= 2) {
                    Text(
                        text = "🔥 ${f.combo}x COMBO!",
                        color = Color(0xFFFACC15),
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Black
                    )
                } else if (f.rage >= 100) {
                    Text(
                        text = "⚡ SUPER READY!",
                        color = Color(0xFFFACC15),
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Black
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(8.dp))
                        .background(Color(0xCC0F172A))
                        .border(1.dp, elemColor(f.element), RoundedCornerShape(8.dp))
                        .padding(horizontal = 6.dp, vertical = 1.dp)
                ) {
                    Text(
                        text = "${elemIcon(f.element)} ${f.name} ${"♥".repeat(f.hearts.coerceAtLeast(0))}",
                        color = Color.White,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold,
                        maxLines = 1
                    )
                }
                LinearProgressIndicator(
                    progress = { (f.hp.toFloat() / f.maxHp.toFloat()).coerceIn(0f, 1f) },
                    color = if (f.hp > 35) Color(0xFF22C55E) else Color(0xFFEF4444),
                    trackColor = Color(0xFF1E293B),
                    modifier = Modifier.width(64.dp).height(5.dp).clip(RoundedCornerShape(2.dp))
                )
                LinearProgressIndicator(
                    progress = { (f.rage.toFloat() / 100f).coerceIn(0f, 1f) },
                    color = Color(0xFFFACC15),
                    trackColor = Color(0xFF0F172A),
                    modifier = Modifier.width(64.dp).height(3.dp).clip(RoundedCornerShape(2.dp))
                )
                Spacer(Modifier.height(2.dp))
                AnimatedArenaSprite(
                    specie = f.specie,
                    facingX = f.facingX,
                    facingY = f.facingY,
                    isMoving = isMoving,
                    animTick = (elapsed * 10f).toInt(),
                    hitFlash = f.hitFlashTimer > 0.0,
                    modifier = Modifier.size(spriteDp)
                )
            }
        }

        // Floating Damage & Event Popups (clamped inside screen bounds)
        val popW = 150.dp
        val popWpx = with(density) { popW.toPx() }.roundToInt()
        for (p in popups) {
            val fp = toScreen(p.x, p.y - p.age * 32f)
            val alpha = (1f - p.age / p.ttl).coerceIn(0f, 1f)
            val pxClamped = (fp.x - popWpx / 2f).roundToInt().coerceIn(8, (wPx - popWpx - 8).roundToInt().coerceAtLeast(8))
            val pyClamped = fp.y.roundToInt().coerceAtLeast(48)
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier.offset { IntOffset(pxClamped, pyClamped) }.width(popW)
            ) {
                Text(
                    text = p.text,
                    color = Color.Black.copy(alpha = alpha * 0.85f),
                    fontSize = (13f * fitScale.coerceIn(0.95f, 1.45f)).sp,
                    fontWeight = FontWeight.Black,
                    maxLines = 1,
                    modifier = Modifier.offset(1.5.dp, 1.5.dp)
                )
                Text(
                    text = p.text,
                    color = p.color.copy(alpha = alpha),
                    fontSize = (13f * fitScale.coerceIn(0.95f, 1.45f)).sp,
                    fontWeight = FontWeight.Black,
                    maxLines = 1
                )
            }
        }

        // Giant Centered Countdown / Victory Splash / Empty Arena Welcome Card
        if (snapshot.phase == "warm_up" && snapshot.players.isEmpty() && !showIpCard) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .align(Alignment.Center)
                    .clip(RoundedCornerShape(22.dp))
                    .background(Color(0xCC0F172A))
                    .border(2.dp, Color(0xFF38BDF8), RoundedCornerShape(22.dp))
                    .padding(horizontal = 24.dp, vertical = 16.dp)
            ) {
                Text(
                    text = "🎮 ¡ARENA LISTA PARA JUGAR!",
                    color = Color(0xFFFACC15),
                    fontSize = if (isTv) 24.sp else 17.sp,
                    fontWeight = FontWeight.Black
                )
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "Conecta los móviles a: $localIp",
                    color = Color.White,
                    fontSize = if (isTv) 20.sp else 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    text = "O pulsa 🤖 +Bot arriba para practicar al instante",
                    color = Color(0xFFBAE6FD),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
            }
        } else if (snapshot.phase == "countdown" && snapshot.countdownSec > 0) {
            Text(
                text = "${snapshot.countdownSec}",
                color = Color(0xFFFACC15),
                fontSize = if (isTv) 96.sp else 72.sp,
                fontWeight = FontWeight.Black,
                modifier = Modifier.align(Alignment.Center)
            )
        } else if (snapshot.phase == "ended" && snapshot.winnerName.isNotBlank()) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .align(Alignment.Center)
                    .clip(RoundedCornerShape(24.dp))
                    .background(Color(0xDD0F172A))
                    .border(2.5.dp, Color(0xFFFACC15), RoundedCornerShape(24.dp))
                    .padding(horizontal = 28.dp, vertical = 18.dp)
            ) {
                SpriteAvatar(specie = snapshot.winnerSpecie, modifier = Modifier.size(if (isTv) 96.dp else 72.dp))
                Spacer(Modifier.height(6.dp))
                Text(
                    text = "🏆 ${snapshot.winnerName.uppercase()} WINS! 🏆",
                    color = Color(0xFFFACC15),
                    fontSize = if (isTv) 28.sp else 20.sp,
                    fontWeight = FontWeight.Black
                )
                if (snapshot.winnerKills > 0 || snapshot.winnerDmg > 0) {
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "KO: ${snapshot.winnerKills}  •  DMG: ${snapshot.winnerDmg}",
                        color = Color.White,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        // Bottom-left Live Mini Scoreboard during battle / TV Hint Bar in warm_up
        val bottomPad = if (themeIndex == 3) safePad + 28.dp else safePad
        if (snapshot.phase == "fighting" && snapshot.players.isNotEmpty()) {
            Column(
                verticalArrangement = Arrangement.spacedBy(3.dp),
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(start = safePad, end = safePad, bottom = bottomPad)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xAA0F172A))
                    .border(1.dp, Color(0xFF334155), RoundedCornerShape(12.dp))
                    .padding(horizontal = 10.dp, vertical = 6.dp)
            ) {
                snapshot.players.sortedByDescending { it.hearts * 1000 + it.hp }.take(3).forEachIndexed { idx, p ->
                    Text(
                        text = "#${idx + 1} ${p.name} • ${"♥".repeat(p.hearts.coerceAtLeast(0))} (${p.kills} KO)",
                        color = if (idx == 0) Color(0xFFFACC15) else Color(0xFFE2E8F0),
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        } else if (snapshot.phase == "warm_up") {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(start = safePad, end = safePad, bottom = bottomPad)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xAA0F172A))
                    .border(1.dp, Color(0xFF38BDF8), RoundedCornerShape(12.dp))
                    .padding(horizontal = 12.dp, vertical = 6.dp)
            ) {
                Text(
                    text = if (isTv) "📺 Usa el mando del Chromecast para elegir modo • Conecta móviles a $localIp:47851"
                    else "📱 Conecta móviles al Hotspot ($localIp:47851) o pulsa 🤖 +Bot para practicar",
                    color = Color(0xFFBAE6FD),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }

        // Epic Centered Co-op Boss Raid HP Bar
        if (snapshot.mode == "boss" && snapshot.boss.active && snapshot.boss.awake && snapshot.phase == "fighting") {
            val bMax = snapshot.boss.maxHp.coerceAtLeast(1)
            val bPct = (snapshot.boss.hp.toFloat() / bMax.toFloat()).coerceIn(0f, 1f)
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = bottomPad)
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color(0xCC0F172A))
                    .border(1.5.dp, if (snapshot.boss.enraged) Color(0xFFEF4444) else Color(0xFFA855F7), RoundedCornerShape(14.dp))
                    .padding(horizontal = 14.dp, vertical = 6.dp)
            ) {
                Text(
                    text = "👹 ${snapshot.boss.specie.uppercase()}  •  ${snapshot.boss.hp} / $bMax HP",
                    color = if (snapshot.boss.enraged) Color(0xFFFCA5A5) else Color(0xFFE9D5FF),
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Black
                )
                Spacer(Modifier.height(3.dp))
                LinearProgressIndicator(
                    progress = { bPct },
                    color = if (snapshot.boss.enraged) Color(0xFFEF4444) else Color(0xFFA855F7),
                    trackColor = Color(0xFF1E293B),
                    modifier = Modifier.width(if (isTv) 280.dp else 200.dp).height(7.dp).clip(RoundedCornerShape(4.dp))
                )
            }
        }

        // Top HUD Bar + TV Remote Focusable Controls (responsive & scrollable on high-DPI small screens)
        val compactHud = maxWidth < 760.dp
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(safePad),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            val status = when (snapshot.phase) {
                "warm_up" -> "${if (isTv) "📺" else "📱"} ${snapshot.players.size}P • $localIp"
                "countdown" -> "¡LISTOS! ${snapshot.countdownSec}"
                "fighting" -> "⚔ ${snapshot.mode.uppercase()} • ${snapshot.timeLeftSec}s"
                "ended" -> "🏆 ${snapshot.winnerName}"
                else -> snapshot.phase
            }
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(14.dp))
                    .background(Color(0xCC0F172A))
                    .border(1.5.dp, Color(0xFFFACC15), RoundedCornerShape(14.dp))
                    .padding(horizontal = if (compactHud) 8.dp else 12.dp, vertical = if (compactHud) 4.dp else 6.dp)
            ) {
                Text(status, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = if (compactHud) 10.sp else 12.sp, maxLines = 1)
            }

            Spacer(Modifier.width(6.dp))

            Row(
                horizontalArrangement = Arrangement.spacedBy(if (compactHud) 4.dp else 6.dp),
                modifier = Modifier.horizontalScroll(rememberScrollState())
            ) {
                TvFocusableArenaButton(
                    text = if (snapshot.mode == "boss") (if (compactHud) "👹" else "👹 BOSS") else (if (compactHud) "⚔" else "⚔ PvP"),
                    containerColor = if (snapshot.mode == "boss") Color(0xFFEA580C) else Color(0xFF2563EB),
                    compact = compactHud,
                    onClick = onToggleMode
                )
                TvFocusableArenaButton(if (compactHud) "🏠" else "🏠 Wake", Color(0xFF9333EA), compactHud, onWakeBoss)
                TvFocusableArenaButton(if (compactHud) "🤖" else "🤖 +Bot", Color(0xFF0D9488), compactHud, onSpawnBot)
                TvFocusableArenaButton(
                    text = if (snapshot.autoAimEnabled) (if (compactHud) "🎯" else "🎯 Auto") else (if (compactHud) "✋" else "🎯 Manual"),
                    containerColor = if (snapshot.autoAimEnabled) Color(0xFF16A34A) else Color(0xFF475569),
                    compact = compactHud,
                    onClick = onToggleAutoAim
                )
                TvFocusableArenaButton(if (compactHud) "🎨" else themeNames[themeIndex], Color(0xFF334155), compactHud) { themeIndex = (themeIndex + 1) % themeNames.size }
                TvFocusableArenaButton(if (audioEnabled) "🔊" else "🔇", Color(0xFF334155), compactHud) { audioEnabled = !audioEnabled }
                TvFocusableArenaButton(if (compactHud) "📡" else "📡 IP", Color(0xFF334155), compactHud) { showIpCard = !showIpCard }
                TvFocusableArenaButton("🔄", Color(0xFF475569), compactHud, onResetRound)
                TvFocusableArenaButton("✕", Color(0xFFEF4444), compactHud, onStopHost)
            }
        }

        if (showIpCard) {
            Box(
                modifier = Modifier
                    .align(Alignment.Center)
                    .clip(RoundedCornerShape(22.dp))
                    .background(Color(0xF20F172A))
                    .border(2.dp, Color(0xFF38BDF8), RoundedCornerShape(22.dp))
                    .padding(24.dp)
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("📡 CONECTAR MÓVILES DE LOS NIÑOS", color = Color(0xFFFACC15), fontWeight = FontWeight.Black, fontSize = 16.sp)
                    Spacer(Modifier.height(8.dp))
                    Text(localIp, color = Color.White, fontWeight = FontWeight.Black, fontSize = 32.sp)
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = "Puerto WebSocket: 47851\nEn iPhone/iPad abre wpokemon-kids.wisrovi.dev/#web-controller con esta IP.",
                        color = Color(0xFFCBD5E1),
                        fontSize = 12.sp
                    )
                    Spacer(Modifier.height(14.dp))
                    TvFocusableArenaButton("OK", Color(0xFF22C55E)) { showIpCard = false }
                }
            }
        }
    }
}
