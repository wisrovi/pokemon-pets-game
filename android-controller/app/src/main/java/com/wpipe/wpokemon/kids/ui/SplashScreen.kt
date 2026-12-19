package com.wpipe.wpokemon.kids.ui

import android.graphics.BitmapFactory
import android.media.AudioManager
import android.media.ToneGenerator
import androidx.compose.animation.core.*
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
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
        targetValue = if (started) 1f else 0.84f,
        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy),
        label = "splashScale"
    )
    val alpha by animateFloatAsState(
        targetValue = if (started) 1f else 0f,
        animationSpec = tween(durationMillis = 600),
        label = "splashAlpha"
    )

    val inf = rememberInfiniteTransition(label = "mascotHop")
    val hopY by inf.animateFloat(
        initialValue = 0f,
        targetValue = -18f,
        animationSpec = infiniteRepeatable(
            animation = tween(360, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "hopY"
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
            tone.startTone(ToneGenerator.TONE_PROP_BEEP2, 180)
            delay(220L)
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
                Brush.verticalGradient(
                    listOf(Color(0xFF090D16), Color(0xFF0F172A), Color(0xFF1E293B))
                )
            ),
        contentAlignment = Alignment.Center
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier
                .scale(scale)
                .alpha(alpha)
                .padding(18.dp)
        ) {
            if (logoBmp != null) {
                Image(
                    bitmap = logoBmp.asImageBitmap(),
                    contentDescription = "wPokemon Kids Arena",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .width(320.dp)
                        .height(145.dp)
                        .clip(RoundedCornerShape(22.dp))
                )
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                SpriteAvatar(
                    specie = "pikachu",
                    modifier = Modifier
                        .size(56.dp)
                        .offset(y = hopY.dp)
                )
                Text(
                    text = "¡Tu móvil es el mando, tu pantalla la arena!",
                    color = Color(0xFFFACC15),
                    fontSize = 16.sp,
                    fontWeight = FontWeight.ExtraBold
                )
                SpriteAvatar(
                    specie = "charizard",
                    modifier = Modifier
                        .size(56.dp)
                        .offset(y = (-hopY).dp)
                )
            }
            LinearProgressIndicator(
                color = Color(0xFF22C55E),
                trackColor = Color(0xFF334155),
                modifier = Modifier
                    .width(220.dp)
                    .height(7.dp)
                    .clip(RoundedCornerShape(4.dp))
            )
        }
    }
}
