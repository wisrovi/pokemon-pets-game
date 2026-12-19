package com.wpipe.wpokemon.kids.ui

import android.graphics.BitmapFactory
import android.media.AudioManager
import android.media.ToneGenerator
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

@Composable
fun SplashScreen(onFinished: () -> Unit) {
    val context = LocalContext.current
    var started by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(
        targetValue = if (started) 1f else 0.85f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "splashScale"
    )
    val alpha by animateFloatAsState(
        targetValue = if (started) 1f else 0f,
        animationSpec = tween(durationMillis = 500),
        label = "splashAlpha"
    )
    val loadProgress by animateFloatAsState(
        targetValue = if (started) 1f else 0.05f,
        animationSpec = tween(durationMillis = 1650, easing = FastOutSlowInEasing),
        label = "loadProgress"
    )

    val inf = rememberInfiniteTransition(label = "splashInf")
    val hopY by inf.animateFloat(
        initialValue = 0f,
        targetValue = -14f,
        animationSpec = infiniteRepeatable(
            animation = tween(380, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "hopY"
    )
    val pulseRadius by inf.animateFloat(
        initialValue = 0.7f,
        targetValue = 1.25f,
        animationSpec = infiniteRepeatable(
            animation = tween(1200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "pulseRadius"
    )

    val logoBmp = remember {
        try {
            context.assets.open("logo_wpokemon_kids.jpg").use { BitmapFactory.decodeStream(it) }
        } catch (_: Exception) {
            null
        }
    }

    LaunchedEffect(Unit) {
        started = true
        try {
            val tone = ToneGenerator(AudioManager.STREAM_MUSIC, 65)
            tone.startTone(ToneGenerator.TONE_PROP_BEEP2, 160)
            delay(200L)
            tone.release()
        } catch (_: Exception) {
        }
        delay(1750L)
        onFinished()
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    listOf(Color(0xFF1D3557), Color(0xFF0B132B), Color(0xFF050811))
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        // Animated arcade energy rings
        Canvas(modifier = Modifier.fillMaxSize()) {
            val maxR = size.minDimension * 0.45f * pulseRadius
            drawCircle(
                color = Color(0xFFFACC15).copy(alpha = (1.3f - pulseRadius).coerceIn(0f, 0.35f)),
                radius = maxR,
                style = Stroke(width = 4f)
            )
            drawCircle(
                color = Color(0xFF38BDF8).copy(alpha = (1.3f - pulseRadius).coerceIn(0f, 0.25f)),
                radius = maxR * 0.72f,
                style = Stroke(width = 3f)
            )
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier
                .scale(scale)
                .alpha(alpha)
                .padding(16.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(18.dp)
            ) {
                SpriteAvatar(
                    specie = "pikachu",
                    modifier = Modifier
                        .size(72.dp)
                        .offset(y = hopY.dp)
                )

                if (logoBmp != null) {
                    Box(
                        modifier = Modifier
                            .height(185.dp)
                            .clip(RoundedCornerShape(24.dp))
                            .border(
                                width = 3.dp,
                                brush = Brush.linearGradient(listOf(Color(0xFFFACC15), Color(0xFF38BDF8))),
                                shape = RoundedCornerShape(24.dp)
                            )
                    ) {
                        Image(
                            bitmap = logoBmp.asImageBitmap(),
                            contentDescription = "wPokemon Kids Arena",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.fillMaxHeight()
                        )
                    }
                } else {
                    Text(
                        text = "⚡ wPokemon Kids Arena",
                        color = Color(0xFFFACC15),
                        fontSize = 30.sp,
                        fontWeight = FontWeight.Black
                    )
                }

                SpriteAvatar(
                    specie = "charizard",
                    modifier = Modifier
                        .size(76.dp)
                        .offset(y = (-hopY).dp)
                )
            }

            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(Color(0xCC0F172A))
                    .border(1.5.dp, Color(0xFFFACC15), RoundedCornerShape(50))
                    .padding(horizontal = 18.dp, vertical = 5.dp)
            ) {
                Text(
                    text = "⚡ ¡TU MÓVIL ES EL MANDO! ⚡",
                    color = Color(0xFFFACC15),
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.8.sp
                )
            }

            LinearProgressIndicator(
                progress = { loadProgress },
                color = Color(0xFF22C55E),
                trackColor = Color(0xFF1E293B),
                modifier = Modifier
                    .width(240.dp)
                    .height(8.dp)
                    .clip(RoundedCornerShape(4.dp))
            )
        }
    }
}
