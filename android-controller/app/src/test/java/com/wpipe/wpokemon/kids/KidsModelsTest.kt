package com.wpipe.wpokemon.kids

import com.wpipe.wpokemon.kids.data.MobileArenaHost
import com.wpipe.wpokemon.kids.domain.HeroCatalog
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class KidsModelsTest {
    @Test
    fun heroCatalogHasStartersAndElements() {
        assertTrue(HeroCatalog.heroes.size >= 20)
        assertTrue("pikachu" in HeroCatalog.starterSpecies)
        val charizard = HeroCatalog.findBySpecie("charizard")
        assertEquals("fire", charizard.element)
    }

    @Test
    fun parseArenaStateReadsPlayersAndRage() {
        val raw = """
            {
              "type": "ARENA_STATE",
              "hostName": "KidsHost",
              "phase": "fighting",
              "timeLeftSec": 72,
              "matchNumber": 2,
              "players": [
                {
                  "id": "p1",
                  "name": "Leo",
                  "specie": "pikachu",
                  "element": "electric",
                  "hp": 86,
                  "maxHp": 100,
                  "hearts": 3,
                  "maxHearts": 3,
                  "rage": 100,
                  "state": "active",
                  "ultReady": true,
                  "kills": 1
                }
              ]
            }
        """.trimIndent()
        val parsed = HeroCatalog.parseArenaState(raw)
        assertNotNull(parsed)
        assertEquals("fighting", parsed!!.phase)
        assertEquals(72, parsed.timeLeftSec)
        assertEquals(1, parsed.players.size)
        assertTrue(parsed.players[0].ultReady)
    }

    @Test
    fun mobileArenaHostSupportsBotBossWakeAndReset() {
        val host = MobileArenaHost("QA-Mobile-Arena")
        host.spawnBot()
        host.wakeBoss()
        host.resetRound()
        assertTrue(host.localIpAddress().isNotBlank())
    }
}
