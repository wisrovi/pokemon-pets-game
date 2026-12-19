package com.wpipe.wpokemon.kids.ui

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
import androidx.compose.ui.graphics.Brush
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
    hostOverride: String,
    onHostOverrideChange: (String) -> Unit,
    onRefreshDiscovery: () -> Unit,
    onEnterArena: () -> Unit
) {
    var showSettings by remember { mutableStateOf(false) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF0F172A), Color(0xFF1E293B), Color(0xFF0F172A))
                )
            )
            .padding(16.dp)
    ) {
        Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
            // Top bar: Title + Host Status + Settings Gear
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Text(
                        text = "⚡ wPokemon Kids Arena",
                        color = Color(0xFFFACC15),
                        fontSize = 22.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
                    Surface(
                        color = Color(0xFF334155),
                        shape = RoundedCornerShape(20.dp)
                    ) {
                        Text(
                            text = "🏆 $wins   ⭐ ${unlockedSpecies.size}/${HeroCatalog.heroes.size}",
                            color = Color.White,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                        )
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    val hostLabel = when {
                        discoveredHost != null -> "🟢 ${discoveredHost.hostName} (${discoveredHost.players} en arena)"
                        searchingHost -> "🟡 Buscando Arena..."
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
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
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
                    Box(
                        modifier = Modifier
                            .width(120.dp)
                            .height(145.dp)
                            .clip(RoundedCornerShape(18.dp))
                            .background(if (isSelected) Color(0xFF1E3A8A) else Color(0xFF1E293B))
                            .border(
                                width = if (isSelected) 3.dp else 1.5.dp,
                                color = if (isSelected) Color(0xFFFACC15) else accent.copy(alpha = 0.5f),
                                shape = RoundedCornerShape(18.dp)
                            )
                            .alpha(if (unlocked) 1f else 0.45f)
                            .clickable(enabled = unlocked) { onSelectSpecie(hero.specie) }
                            .padding(8.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            SpriteAvatar(specie = hero.specie, modifier = Modifier.size(72.dp))
                            Spacer(Modifier.height(4.dp))
                            Text(
                                text = if (unlocked) hero.displayName else "🔒 ${hero.displayName}",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp,
                                maxLines = 1
                            )
                            Text(
                                text = hero.element.uppercase(),
                                color = accent,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 11.sp
                            )
                        }
                    }
                }
            }

            // Bottom: Kid Name + Giant Play Button
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(16.dp)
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
                    modifier = Modifier.weight(1f)
                )

                Button(
                    onClick = onEnterArena,
                    enabled = discoveredHost != null,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color(0xFF22C55E),
                        disabledContainerColor = Color(0xFF334155)
                    ),
                    shape = RoundedCornerShape(20.dp),
                    modifier = Modifier
                        .weight(1.4f)
                        .height(64.dp)
                ) {
                    Text(
                        text = if (discoveredHost != null) "⚔ ¡ENVIAR A LA ARENA!" else "BUSCANDO ARENA...",
                        color = Color.White,
                        fontSize = 20.sp,
                        fontWeight = FontWeight.ExtraBold
                    )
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
