package com.wpipe.wpokemon.kids.ui

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext

@Composable
fun SpriteAvatar(
    specie: String,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val bmp = remember(specie) {
        try {
            val clean = specie.lowercase().trim().replace(" ", "_")
            context.assets.open("sprites/pokemons/$clean.png").use { stream ->
                val sheet = BitmapFactory.decodeStream(stream)
                if (sheet != null) {
                    var fw = (sheet.width / 4).coerceAtLeast(1)
                    var fh = fw
                    if (sheet.height % 8 == 0 && sheet.width * 12 != sheet.height * 4) {
                        fh = (sheet.height / 8).coerceAtLeast(1)
                        val cols = (sheet.width / fh).coerceAtLeast(1)
                        fw = (sheet.width / cols).coerceAtLeast(1)
                    }
                    Bitmap.createBitmap(sheet, 0, 0, fw.coerceAtMost(sheet.width), fh.coerceAtMost(sheet.height))
                } else null
            }
        } catch (_: Exception) {
            null
        }
    }

    if (bmp != null) {
        Image(
            bitmap = bmp.asImageBitmap(),
            contentDescription = specie,
            filterQuality = FilterQuality.None,
            modifier = modifier
        )
    }
}
