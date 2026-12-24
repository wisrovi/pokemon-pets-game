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

    @Test
    fun mobileArenaHostHandlesOkHttpPingAndBossAttackWithoutDisconnect() {
        val host = MobileArenaHost("PingQA")
        var latestSnap: com.wpipe.wpokemon.kids.data.MobileSnapshot? = null
        host.start { latestSnap = it }
        Thread.sleep(350)
        val client = okhttp3.OkHttpClient.Builder()
            .pingInterval(1, java.util.concurrent.TimeUnit.SECONDS)
            .build()
        val req = okhttp3.Request.Builder().url("ws://127.0.0.1:47851/ws?role=android_controller").build()
        var disconnected = false
        val opened = java.util.concurrent.CountDownLatch(1)
        val ws = client.newWebSocket(req, object : okhttp3.WebSocketListener() {
            override fun onOpen(webSocket: okhttp3.WebSocket, response: okhttp3.Response) {
                opened.countDown()
            }
            override fun onFailure(webSocket: okhttp3.WebSocket, t: Throwable, response: okhttp3.Response?) {
                disconnected = true
            }
            override fun onClosed(webSocket: okhttp3.WebSocket, code: Int, reason: String) {
                disconnected = true
            }
        })
        assertTrue("WS should open", opened.await(3, java.util.concurrent.TimeUnit.SECONDS))
        ws.send("""{"type":"JOIN_ARENA","playerId":"p1","playerName":"Leo","specie":"pikachu","element":"electric"}""")
        Thread.sleep(150)
        host.wakeBoss()
        // Send attacks & wait >2.5s across multiple 1s OkHttp PING/PONG frames
        repeat(6) {
            ws.send("""{"type":"INPUT_ATTACK","playerId":"p1"}""")
            Thread.sleep(450)
        }
        assertTrue("Player must NOT disconnect on Boss attack or PING", !disconnected)
        assertTrue("Boss HP should be >= 1500 for long kid battles", (latestSnap?.boss?.maxHp ?: 0) >= 1500)
        assertTrue("Center magnet must be disabled", latestSnap?.magnetActive == false)
        assertTrue("Kid-friendly Auto-Aim must be ON by default", host.autoAimEnabled)
        host.toggleAutoAim()
        assertTrue("Auto-Aim must be configurable to Manual", !host.autoAimEnabled)
        ws.close(1000, "done")
        host.stop()
    }
}
