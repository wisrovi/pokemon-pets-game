package com.wpipe.wpokemon.kids.data

import android.content.Context
import com.wpipe.wpokemon.kids.domain.HeroCatalog
import java.util.UUID

class CollectionStore(context: Context) {
    private val prefs = context.getSharedPreferences("wpokemon_kids_prefs", Context.MODE_PRIVATE)

    var playerId: String
        get() {
            val existing = prefs.getString("player_id", null)
            if (!existing.isNullOrBlank()) return existing
            val created = "kid_" + UUID.randomUUID().toString().take(8)
            prefs.edit().putString("player_id", created).apply()
            return created
        }
        set(value) {
            prefs.edit().putString("player_id", value).apply()
        }

    var playerName: String
        get() = prefs.getString("player_name", "Player") ?: "Player"
        set(value) {
            prefs.edit().putString("player_name", value.trim().ifEmpty { "Player" }).apply()
        }

    var selectedSpecie: String
        get() = prefs.getString("selected_specie", "pikachu") ?: "pikachu"
        set(value) {
            prefs.edit().putString("selected_specie", value).apply()
        }

    var hostIpOverride: String
        get() = prefs.getString("host_ip_override", "") ?: ""
        set(value) {
            prefs.edit().putString("host_ip_override", value.trim()).apply()
        }

    var battlesPlayed: Int
        get() = prefs.getInt("battles_played", 0)
        set(value) {
            prefs.edit().putInt("battles_played", value).apply()
        }

    var wins: Int
        get() = prefs.getInt("wins", 0)
        set(value) {
            prefs.edit().putInt("wins", value).apply()
        }

    fun unlockedSpecies(): Set<String> {
        val saved = prefs.getStringSet("unlocked_species", null)
        return (saved ?: emptySet()) + HeroCatalog.starterSpecies
    }

    /**
     * Unlocks the next locked hero sprite after a battle so every kid progresses!
     * Returns the newly unlocked specie name, or null if all are unlocked.
     */
    fun recordBattleAndUnlock(won: Boolean): String? {
        battlesPlayed += 1
        if (won) wins += 1

        val current = unlockedSpecies().toMutableSet()
        val locked = HeroCatalog.heroes.firstOrNull { it.specie !in current }
        if (locked != null) {
            current.add(locked.specie)
            prefs.edit().putStringSet("unlocked_species", current).apply()
            return locked.specie
        }
        return null
    }
}
