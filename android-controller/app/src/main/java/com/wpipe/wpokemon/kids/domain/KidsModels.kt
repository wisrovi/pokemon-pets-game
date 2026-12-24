package com.wpipe.wpokemon.kids.domain

import org.json.JSONObject

data class PokemonHero(
    val specie: String,
    val displayName: String,
    val element: String,
    val badgeColorHex: Long
)

data class PlayerStateView(
    val id: String,
    val name: String,
    val specie: String,
    val element: String,
    val hp: Int,
    val maxHp: Int,
    val hearts: Int,
    val maxHearts: Int,
    val rage: Int,
    val state: String,
    val ultReady: Boolean,
    val kills: Int,
    val nearMoundKind: String = ""
)

data class ArenaStateView(
    val hostName: String = "",
    val mode: String = "pvp",
    val phase: String = "warm_up",
    val timeLeftSec: Int = 0,
    val countdownSec: Int = 0,
    val winnerId: String = "",
    val winnerName: String = "",
    val winnerSpecie: String = "",
    val matchNumber: Int = 0,
    val bossAwake: Boolean = false,
    val bossSpecie: String = "",
    val bossHp: Int = 0,
    val bossMaxHp: Int = 1,
    val players: List<PlayerStateView> = emptyList()
)

object HeroCatalog {
    val heroes: List<PokemonHero> = listOf(
        PokemonHero("pikachu", "Pikachu", "electric", 0xFFFACC15),
        PokemonHero("charmander", "Charmander", "fire", 0xFFFF6B35),
        PokemonHero("squirtle", "Squirtle", "water", 0xFF3498DB),
        PokemonHero("bulbasaur", "Bulbasaur", "grass", 0xFF2ECC71),
        PokemonHero("eevee", "Eevee", "normal", 0xFFD4A373),
        PokemonHero("riolu", "Riolu", "fighting", 0xFFEF4444),
        PokemonHero("charizard", "Charizard", "fire", 0xFFFF6B35),
        PokemonHero("blastoise", "Blastoise", "water", 0xFF3498DB),
        PokemonHero("venusaur", "Venusaur", "grass", 0xFF2ECC71),
        PokemonHero("torchic", "Torchic", "fire", 0xFFFF6B35),
        PokemonHero("mudkip", "Mudkip", "water", 0xFF3498DB),
        PokemonHero("treecko", "Treecko", "grass", 0xFF2ECC71),
        PokemonHero("shinx", "Shinx", "electric", 0xFFFACC15),
        PokemonHero("glaceon", "Glaceon", "ice", 0xFF74B9FF),
        PokemonHero("zoroark_hisui", "Zoroark", "dark", 0xFF94A3B8),
        PokemonHero("sylveon", "Sylveon", "psychic", 0xFFA855F7),
        PokemonHero("blaziken", "Blaziken", "fire", 0xFFFF6B35),
        PokemonHero("empoleon", "Empoleon", "water", 0xFF3498DB),
        PokemonHero("sceptile", "Sceptile", "grass", 0xFF2ECC71),
        PokemonHero("luxray", "Luxray", "electric", 0xFFFACC15),
        PokemonHero("typhlosion", "Typhlosion", "fire", 0xFFFF6B35),
        PokemonHero("samurott", "Samurott", "water", 0xFF3498DB),
        PokemonHero("torterra", "Torterra", "grass", 0xFF2ECC71),
        PokemonHero("gastly", "Gastly", "dark", 0xFF94A3B8),
        PokemonHero("togepi", "Togepi", "psychic", 0xFFA855F7),
        PokemonHero("raichu", "Raichu", "electric", 0xFFFACC15),
        PokemonHero("vaporeon", "Vaporeon", "water", 0xFF3498DB)
    )

    val starterSpecies: Set<String> = setOf(
        "pikachu", "charmander", "squirtle", "bulbasaur", "eevee", "riolu"
    )

    fun findBySpecie(specie: String): PokemonHero {
        return heroes.firstOrNull { it.specie.equals(specie, ignoreCase = true) }
            ?: heroes.first()
    }

    fun parseArenaState(raw: String): ArenaStateView? {
        return try {
            val obj = JSONObject(raw)
            if (obj.optString("type") != "ARENA_STATE") return null
            val arr = obj.optJSONArray("players")
            val list = mutableListOf<PlayerStateView>()
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    val p = arr.getJSONObject(i)
                    list.add(
                        PlayerStateView(
                            id = p.optString("id"),
                            name = p.optString("name"),
                            specie = p.optString("specie"),
                            element = p.optString("element"),
                            hp = p.optInt("hp", 100),
                            maxHp = p.optInt("maxHp", 100),
                            hearts = p.optInt("hearts", 3),
                            maxHearts = p.optInt("maxHearts", 3),
                            rage = p.optInt("rage", 0),
                            state = p.optString("state", "idle"),
                            ultReady = p.optBoolean("ultReady", false),
                            kills = p.optInt("kills", 0),
                            nearMoundKind = p.optString("nearMoundKind", "")
                        )
                    )
                }
            }
            ArenaStateView(
                hostName = obj.optString("hostName", "Kids Arena"),
                mode = obj.optString("mode", "pvp"),
                phase = obj.optString("phase", "warm_up"),
                timeLeftSec = obj.optInt("timeLeftSec", 0),
                countdownSec = obj.optInt("countdownSec", 0),
                winnerId = obj.optString("winnerId", ""),
                winnerName = obj.optString("winnerName", ""),
                winnerSpecie = obj.optString("winnerSpecie", ""),
                matchNumber = obj.optInt("matchNumber", 0),
                bossAwake = obj.optBoolean("bossAwake", false),
                bossSpecie = obj.optString("bossSpecie", ""),
                bossHp = obj.optInt("bossHp", 0),
                bossMaxHp = obj.optInt("bossMaxHp", 1).coerceAtLeast(1),
                players = list
            )
        } catch (_: Exception) {
            null
        }
    }
}
