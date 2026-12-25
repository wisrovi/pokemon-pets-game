package com.wpipe.wpokemon.kids.ui

import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.wpipe.wpokemon.kids.data.DiscoveredHost
import com.wpipe.wpokemon.kids.domain.HeroCatalog
import com.wpipe.wpokemon.kids.domain.PokemonHero

@Composable
fun LobbyScreen(
    playerName: String,
    onNameChange: (String) -> Unit,
    selectedSpecie: String,
    onSelectSpecie: (String) -> Unit,
    unlockedSpecies: Set<String>,
    wins: Int,
    discoveredHost: DiscoveredHost?,
    searchingHost: Boolean,
    isConnecting: Boolean = false,
    lastError: String = "",
    hostOverride: String,
    onHostOverrideChange: (String) -> Unit,
    onRefreshDiscovery: () -> Unit,
    onEnterArena: () -> Unit,
    onStartMobileArena: () -> Unit
) {
    var showSettings by remember { mutableStateOf(false) }
    var lockedHint by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(lockedHint) {
        if (lockedHint != null) {
            kotlinx.coroutines.delay(2500L)
            lockedHint = null
        }
    }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF0F172A), Color(0xFF1E293B), Color(0xFF0F172A))
                )
            )
            .padding(12.dp)
    ) {
        val compactLobby = maxWidth < 720.dp || maxHeight < 420.dp
        val titleSp = if (compactLobby) 16.sp else 22.sp
        val cardW = if (compactLobby) 104.dp else 122.dp
        val cardH = if (compactLobby) 122.dp else 148.dp
        val avatarSize = if (compactLobby) 54.dp else 72.dp
        val hostPillMaxLines = 1
        Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
            // Top bar: Title + Host Status + Settings Gear
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(if (compactLobby) 6.dp else 12.dp)) {
                    Text(
                        text = if (compactLobby) "⚡ wPokemon Kids" else "⚡ wPokemon Kids Arena",
                        color = Color(0xFFFACC15),
                        fontSize = titleSp,
                        fontWeight = FontWeight.ExtraBold,
                        maxLines = 1
                    )
                    Surface(
                        color = Color(0xFF334155),
                        shape = RoundedCornerShape(20.dp)
                    ) {
                        Text(
                            text = "🏆 $wins  ⭐ ${unlockedSpecies.size}/${HeroCatalog.heroes.size}",
                            color = Color.White,
                            fontSize = if (compactLobby) 11.sp else 13.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            modifier = Modifier.padding(horizontal = if (compactLobby) 8.dp else 12.dp, vertical = 5.dp)
                        )
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    val hostLabel = when {
                        discoveredHost != null -> "🟢 ${discoveredHost.hostName} (${discoveredHost.players} en arena)"
                        searchingHost -> "🟡 Buscando Arena..."
                        lastError.isNotBlank() -> "🔴 Sin Arena (${lastError.take(28)})"
                        else -> "🔴 Sin Arena (Toca para reintentar)"
                    }
                    Surface(
                        color = if (discoveredHost != null) Color(0xFF14532D) else Color(0xFF451A03),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier.clickable { onRefreshDiscovery() }
                    ) {
                        Text(
                            text = hostLabel,
                            color = Color.White,
                            fontSize = if (compactLobby) 11.sp else 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            maxLines = hostPillMaxLines,
                            modifier = Modifier.padding(horizontal = if (compactLobby) 8.dp else 12.dp, vertical = 5.dp)
                        )
                    }

                    IconButton(
                        onClick = { showSettings = !showSettings },
                        modifier = Modifier
                            .size(38.dp)
                            .clip(CircleShape)
                            .background(Color(0xFF334155))
                    ) {
                        Text("⚙️", fontSize = 16.sp)
                    }
                }
            }

            // Character Picker Carousel
            LazyRow(
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(horizontal = 4.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                items(HeroCatalog.heroes) { hero: PokemonHero ->
                    val unlocked = hero.specie in unlockedSpecies
                    val isSelected = hero.specie.equals(selectedSpecie, ignoreCase = true)
                    val accent = Color(hero.badgeColorHex)
                    val cardScale by animateFloatAsState(
                        targetValue = if (isSelected) 1.07f else 0.96f,
                        animationSpec = spring(dampingRatio = Spring.DampingRatioMediumBouncy),
                        label = "cardScale"
                    )
                    val elemEmoji = when (hero.element.lowercase()) {
                        "electric" -> "⚡"
                        "fire" -> "🔥"
                        "water" -> "💧"
                        "grass" -> "🌿"
                        "ice" -> "❄️"
                        "psychic" -> "🔮"
                        "dragon" -> "🐉"
                        "dark" -> "🌑"
                        "fighting" -> "🥊"
                        else -> "⭐"
                    }
                    Box(
                        modifier = Modifier
                            .width(cardW)
                            .height(cardH)
                            .scale(cardScale)
                            .clip(RoundedCornerShape(18.dp))
                            .background(if (isSelected) Color(0xFF1E3A8A) else Color(0xFF1E293B))
                            .border(
                                width = if (isSelected) 3.dp else 1.5.dp,
                                color = if (isSelected) Color(0xFFFACC15) else accent.copy(alpha = 0.5f),
                                shape = RoundedCornerShape(18.dp)
                            )
                            .alpha(if (unlocked) 1f else 0.45f)
                            .clickable {
                                if (unlocked) {
                                    lockedHint = null
                                    onSelectSpecie(hero.specie)
                                } else {
                                    lockedHint = "🔒 ¡Juega y gana combates para desbloquear a ${hero.displayName}!"
                                }
                            }
                            .padding(8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            SpriteAvatar(specie = hero.specie, modifier = Modifier.size(avatarSize))
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = if (unlocked) hero.displayName else "🔒 ${hero.displayName}",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                maxLines = 1
                            )
                            Text(
                                text = "$elemEmoji ${hero.element.uppercase()}",
                                color = accent,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 11.sp
                            )
                        }
                    }
                }
            }

            // Kid-Friendly Controls & Mounds Legend (or Locked Hero Hint)
            Text(
                text = lockedHint ?: "🎮 Joystick: Mover  •  ⚔ Atacar  •  ⛏ Excavar (💚Curar ❤️Evol. 🧡Furia)  •  ⚡ ¡Súper 100%!",
                color = if (lockedHint != null) Color(0xFFFACC15) else Color(0xFF94A3B8),
                fontSize = 12.sp,
                fontWeight = if (lockedHint != null) FontWeight.Bold else FontWeight.SemiBold,
                maxLines = 1
            )

            // Bottom: Kid Name + Giant Play Button
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                OutlinedTextField(
                    value = playerName,
                    onValueChange = onNameChange,
                    singleLine = true,
                    label = { Text("Tu Nombre", color = Color(0xFF94A3B8)) },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedTextColor = Color.White,
                        unfocusedTextColor = Color.White,
                        focusedBorderColor = Color(0xFFFACC15),
                        unfocusedBorderColor = Color(0xFF475569)
                    ),
                    modifier = Modifier.weight(0.85f)
                )

                val funNames = remember { listOf("Rayo", "Fuego", "Chispa", "Estrella", "Trueno", "Cometa", "Ninja") }
                IconButton(
                    onClick = { onNameChange(funNames.random()) },
                    modifier = Modifier
                        .size(54.dp)
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color(0xFF334155))
                ) {
                    Text("🎲", fontSize = 24.sp)
                }

                var playBtnFocused by remember { mutableStateOf(false) }
                if (discoveredHost != null) {
                    Button(
                        onClick = onEnterArena,
                        enabled = !isConnecting,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF22C55E)),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier
                            .weight(1.1f)
                            .height(64.dp)
                            .onFocusChanged { playBtnFocused = it.isFocused }
                            .border(
                                width = if (playBtnFocused) 3.dp else 0.dp,
                                color = if (playBtnFocused) Color(0xFFFACC15) else Color.Transparent,
                                shape = RoundedCornerShape(20.dp)
                            )
                    ) {
                        Text(
                            text = if (isConnecting) "⏳ CONECTANDO..." else "⚔ ¡ENTRAR A PELEAR!",
                            color = Color.White,
                            fontSize = 18.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }

                    var arenaBtnFocused by remember { mutableStateOf(false) }
                    Button(
                        onClick = onStartMobileArena,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF7C3AED)),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier
                            .weight(0.75f)
                            .height(64.dp)
                            .onFocusChanged { arenaBtnFocused = it.isFocused }
                            .border(
                                width = if (arenaBtnFocused) 3.dp else 0.dp,
                                color = if (arenaBtnFocused) Color(0xFFFACC15) else Color.Transparent,
                                shape = RoundedCornerShape(20.dp)
                            )
                    ) {
                        Text(
                            text = "📺 MODO ARENA",
                            color = Color.White,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                } else {
                    Button(
                        onClick = onStartMobileArena,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF7C3AED)),
                        shape = RoundedCornerShape(20.dp),
                        modifier = Modifier
                            .weight(1.4f)
                            .height(64.dp)
                            .onFocusChanged { playBtnFocused = it.isFocused }
                            .border(
                                width = if (playBtnFocused) 3.dp else 0.dp,
                                color = if (playBtnFocused) Color(0xFFFACC15) else Color.Transparent,
                                shape = RoundedCornerShape(20.dp)
                            )
                    ) {
                        Text(
                            text = "📺 USAR COMO ARENA (TV / MÓVIL)",
                            color = Color.White,
                            fontSize = 15.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                    }
                }
            }
        }

        if (showSettings) {
            AlertDialog(
                onDismissRequest = { showSettings = false },
                title = { Text("Ajustes de Red (Padres / QA)") },
                text = {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("IP manual del ordenador (opcional si hay auto-descubrimiento):")
                        OutlinedTextField(
                            value = hostOverride,
                            onValueChange = onHostOverrideChange,
                            placeholder = { Text("ej. 192.168.1.50") },
                            singleLine = true
                        )
                    }
                },
                confirmButton = {
                    TextButton(onClick = {
                        showSettings = false
                        onRefreshDiscovery()
                    }) { Text("Guardar y Buscar") }
                }
            )
        }
    }
}
