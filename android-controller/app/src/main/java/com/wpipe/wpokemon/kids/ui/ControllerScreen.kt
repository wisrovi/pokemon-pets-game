package com.wpipe.wpokemon.kids.ui

import android.media.AudioManager
import android.media.ToneGenerator
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wpipe.wpokemon.kids.domain.ArenaStateView
import com.wpipe.wpokemon.kids.domain.PlayerStateView
import kotlin.math.hypot

@Composable
fun ControllerScreen(
    myPlayerId: String,
    mySpecie: String,
    myName: String,
    arenaState: ArenaStateView,
    newlyUnlockedSpecie: String?,
    isReconnecting: Boolean = false,
    onMove: (Float, Float, Boolean) -> Unit,
    onAttack: () -> Unit,
    onUltimate: () -> Unit,
    onExitArena: () -> Unit
) {
    val haptic = LocalHapticFeedback.current
    BackHandler(onBack = onExitArena)
    val toneGen = remember {
        try {
            ToneGenerator(AudioManager.STREAM_MUSIC, 45)
        } catch (_: Exception) {
            null
        }
    }
    DisposableEffect(Unit) {
        onDispose {
            try { toneGen?.release() } catch (_: Exception) {}
        }
    }
    val me: PlayerStateView? = arenaState.players.firstOrNull { it.id == myPlayerId }
    val hp = me?.hp ?: 100
    val maxHp = (me?.maxHp ?: 100).coerceAtLeast(1)
    val hearts = me?.hearts ?: 3
    val rage = me?.rage ?: 0
    val ultReady = me?.ultReady ?: false
    val nearMoundKind = me?.nearMoundKind ?: ""

    val inf = rememberInfiniteTransition(label = "ultPulse")
    val ultPulse by inf.animateFloat(
        initialValue = 1.0f,
        targetValue = 1.11f,
        animationSpec = infiniteRepeatable(
            animation = tween(420, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "ultScale"
    )
    val winnerHop by inf.animateFloat(
        initialValue = 0f,
        targetValue = -14f,
        animationSpec = infiniteRepeatable(
            animation = tween(380, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "winnerHop"
    )

    // Vibrate when ultimate becomes ready, when taking damage, or on victory
    var prevUltReady by remember { mutableStateOf(false) }
    var prevHp by remember { mutableIntStateOf(hp) }
    LaunchedEffect(ultReady) {
        if (ultReady && !prevUltReady) {
            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        }
        prevUltReady = ultReady
    }
    LaunchedEffect(hp) {
        if (hp < prevHp && arenaState.phase == "fighting") {
            haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
        }
        prevHp = hp
    }
    LaunchedEffect(arenaState.phase, arenaState.winnerId) {
        if (arenaState.phase == "ended" && arenaState.winnerId == myPlayerId) {
            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
            try { toneGen?.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 180) } catch (_: Exception) {}
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF0F172A), Color(0xFF1E293B))
                )
            )
            .padding(14.dp)
    ) {
        Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
            // Top HUD Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color(0xFF0B1220))
                    .padding(horizontal = 14.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    SpriteAvatar(specie = mySpecie, modifier = Modifier.size(44.dp))
                    Column {
                        Text(
                            text = "$myName  ${"♥".repeat(hearts.coerceAtLeast(0))}",
                            color = Color.White,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 15.sp
                        )
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            LinearProgressIndicator(
                                progress = { (hp.toFloat() / maxHp.toFloat()).coerceIn(0f, 1f) },
                                color = if (hp > 35) Color(0xFF22C55E) else Color(0xFFEF4444),
                                trackColor = Color(0xFF334155),
                                modifier = Modifier.width(120.dp).height(8.dp).clip(RoundedCornerShape(4.dp))
                            )
                            LinearProgressIndicator(
                                progress = { (rage / 100f).coerceIn(0f, 1f) },
                                color = Color(0xFFFACC15),
                                trackColor = Color(0xFF334155),
                                modifier = Modifier.width(90.dp).height(8.dp).clip(RoundedCornerShape(4.dp))
                            )
                        }
                    }
                }

                val phaseText = when (arenaState.phase) {
                    "warm_up" -> "CALENTAMIENTO (${arenaState.players.size} en arena)"
                    "countdown" -> "¡LISTOS! ${arenaState.countdownSec}"
                    "fighting" -> if (arenaState.mode == "boss" && arenaState.bossAwake) "👹 BOSS • ${arenaState.timeLeftSec}s" else "⚔ PELEA • ${arenaState.timeLeftSec}s"
                    "ended" -> "🏆 ${arenaState.winnerName}"
                    else -> arenaState.phase.uppercase()
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(
                        text = if (isReconnecting) "🔄 Reconectando..." else phaseText,
                        color = if (isReconnecting) Color(0xFFFCA5A5) else if (arenaState.mode == "boss") Color(0xFFE9D5FF) else Color(0xFFFACC15),
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 15.sp
                    )
                    if (arenaState.mode == "boss" && arenaState.bossAwake && arenaState.phase == "fighting") {
                        val bPct = (arenaState.bossHp.toFloat() / arenaState.bossMaxHp.coerceAtLeast(1).toFloat()).coerceIn(0f, 1f)
                        LinearProgressIndicator(
                            progress = { bPct },
                            color = Color(0xFFA855F7),
                            trackColor = Color(0xFF334155),
                            modifier = Modifier.width(130.dp).height(6.dp).clip(RoundedCornerShape(3.dp))
                        )
                    } else if (me?.state == "ko") {
                        Text(
                            text = "💫 ¡SIN CORAZONES! Anima a tu equipo",
                            color = Color(0xFFFCA5A5),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }

                Button(
                    onClick = onExitArena,
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF475569)),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 6.dp)
                ) {
                    Text("Salir", color = Color.White, fontWeight = FontWeight.Bold)
                }
            }

            // Main Controls: Left Joystick | Right Attack & Ultimate (responsive for small phones & tablets)
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(top = 10.dp)
            ) {
                val compactCtrl = maxWidth < 680.dp || maxHeight < 280.dp
                val joySize = if (compactCtrl) 172.dp else 220.dp
                val atkSize = if (compactCtrl) 104.dp else 132.dp
                val ultSize = if (compactCtrl) 112.dp else 142.dp
                val btnIconSp = if (compactCtrl) 28.sp else 34.sp
                val ultIconSp = if (compactCtrl) 30.sp else 36.sp
                val btnTextSp = if (compactCtrl) 13.sp else 15.sp

                Row(
                    modifier = Modifier.fillMaxSize(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    // Virtual Joystick
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight(),
                        contentAlignment = Alignment.Center
                    ) {
                        VirtualJoystick(
                            sizeDp = joySize,
                            onMove = { dx, dy, force -> onMove(dx, dy, force) }
                        )
                    }

                    // Action Buttons
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceEvenly
                    ) {
                        // Dynamic Basic Attack / Excavate Button
                        val actionBg = when (nearMoundKind) {
                            "green" -> Color(0xFF16A34A)
                            "red" -> Color(0xFFDC2626)
                            "brown" -> Color(0xFFB45309)
                            else -> Color(0xFFEA580C)
                        }
                        val actionIcon = if (nearMoundKind.isNotEmpty()) "⛏" else "⚔"
                        val actionLabel = when (nearMoundKind) {
                            "green" -> "CURAR"
                            "red" -> "EVOL."
                            "brown" -> "FURIA"
                            else -> "ATACAR"
                        }
                        Button(
                            onClick = {
                                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
                                try { toneGen?.startTone(ToneGenerator.TONE_PROP_BEEP, 45) } catch (_: Exception) {}
                                onAttack()
                            },
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(containerColor = actionBg),
                            modifier = Modifier
                                .size(atkSize)
                                .border(4.dp, Color(0xFFFED7AA), CircleShape)
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text(actionIcon, fontSize = btnIconSp)
                                Text(actionLabel, color = Color.White, fontWeight = FontWeight.ExtraBold, fontSize = btnTextSp)
                            }
                        }

                        // Ultimate / Rage Button (Pulses golden when 100% ready!)
                        Button(
                            onClick = {
                                if (ultReady) {
                                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                    try { toneGen?.startTone(ToneGenerator.TONE_PROP_BEEP2, 95) } catch (_: Exception) {}
                                    onUltimate()
                                }
                            },
                            enabled = ultReady,
                            shape = CircleShape,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color(0xFFEAB308),
                                disabledContainerColor = Color(0xFF334155)
                            ),
                            modifier = Modifier
                                .size(ultSize)
                                .scale(if (ultReady) ultPulse else 1.0f)
                                .border(
                                    width = if (ultReady) 5.dp else 2.dp,
                                    color = if (ultReady) Color.White else Color(0xFF64748B),
                                    shape = CircleShape
                                )
                        ) {
                            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                Text("⚡", fontSize = ultIconSp)
                                Text(
                                    text = if (ultReady) "¡SÚPER!" else "FURIA $rage%",
                                    color = if (ultReady) Color(0xFF0F172A) else Color(0xFFCBD5E1),
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = btnTextSp
                                )
                            }
                        }
                    }
                }
            }
        }

        // Match End Celebration Modal
        if (arenaState.phase == "ended") {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xBB000000)),
                contentAlignment = Alignment.Center
            ) {
                if (arenaState.winnerId == myPlayerId) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val cols = listOf(Color(0xFFFACC15), Color(0xFF4ADE80), Color(0xFF38BDF8), Color(0xFFF472B6), Color.White)
                        for (i in 0 until 24) {
                            val angle = (i * 15f + (winnerHop * -4f)) * (Math.PI / 180.0)
                            val radius = (size.minDimension * 0.28f) + (i % 4) * 38f
                            drawCircle(
                                color = cols[i % cols.size].copy(alpha = 0.75f),
                                radius = 7f + (i % 3) * 3f,
                                center = Offset(
                                    x = size.width / 2f + kotlin.math.cos(angle).toFloat() * radius,
                                    y = size.height / 2f + kotlin.math.sin(angle).toFloat() * radius
                                )
                            )
                        }
                    }
                }
                Surface(
                    shape = RoundedCornerShape(24.dp),
                    color = Color(0xFF1E293B),
                    modifier = Modifier.border(3.dp, Color(0xFFFACC15), RoundedCornerShape(24.dp))
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier.padding(26.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text("⭐⭐⭐", fontSize = 30.sp)
                        Text(
                            text = if (arenaState.winnerId == myPlayerId) "🏆 ¡GANASTE! 🏆" else "🎉 ¡BUEN COMBATE!",
                            color = Color(0xFFFACC15),
                            fontSize = 26.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        if (arenaState.winnerSpecie.isNotBlank()) {
                            SpriteAvatar(
                                specie = arenaState.winnerSpecie,
                                modifier = Modifier.size(64.dp).offset(y = winnerHop.dp)
                            )
                        }
                        if (arenaState.winnerName.isNotBlank()) {
                            Text(
                                text = "Ganador: ${arenaState.winnerName}",
                                color = Color.White,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold
                            )
                        }
                        if (newlyUnlockedSpecie != null) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                SpriteAvatar(specie = newlyUnlockedSpecie, modifier = Modifier.size(48.dp))
                                Text(
                                    text = "¡Nuevo sprite desbloqueado: ${newlyUnlockedSpecie.uppercase()}!",
                                    color = Color(0xFF4ADE80),
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                        Text(
                            text = "¡Siguiente ronda en segundos!",
                            color = Color(0xFF94A3B8),
                            fontSize = 13.sp
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun VirtualJoystick(
    sizeDp: androidx.compose.ui.unit.Dp = 220.dp,
    onMove: (Float, Float, Boolean) -> Unit
) {
    var knobOffset by remember { mutableStateOf(Offset.Zero) }
    val maxRadiusPx = 110f

    Box(
        modifier = Modifier
            .size(sizeDp)
            .clip(CircleShape)
            .background(Color(0xFF0F172A).copy(alpha = 0.7f))
            .border(3.dp, Color(0xFF38BDF8).copy(alpha = 0.7f), CircleShape)
            .pointerInput(Unit) {
                detectDragGestures(
                    onDragEnd = {
                        knobOffset = Offset.Zero
                        onMove(0f, 0f, true)
                    },
                    onDragCancel = {
                        knobOffset = Offset.Zero
                        onMove(0f, 0f, true)
                    },
                    onDrag = { change, dragAmount ->
                        change.consume()
                        val next = knobOffset + dragAmount
                        val dist = hypot(next.x, next.y)
                        val clamped = if (dist > maxRadiusPx) {
                            Offset(next.x / dist * maxRadiusPx, next.y / dist * maxRadiusPx)
                        } else {
                            next
                        }
                        knobOffset = clamped
                        onMove(clamped.x / maxRadiusPx, clamped.y / maxRadiusPx, false)
                    }
                )
            },
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val center = Offset(size.width / 2f, size.height / 2f)
            drawCircle(
                color = Color(0xFF1E293B),
                radius = size.minDimension / 2.2f,
                center = center
            )
            drawCircle(
                color = Color(0xFF38BDF8),
                radius = 44f,
                center = center + knobOffset
            )
            drawCircle(
                color = Color.White.copy(alpha = 0.6f),
                radius = 18f,
                center = center + knobOffset
            )
        }
    }
}
