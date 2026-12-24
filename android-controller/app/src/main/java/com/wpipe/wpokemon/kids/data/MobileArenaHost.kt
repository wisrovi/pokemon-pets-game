package com.wpipe.wpokemon.kids.data

import com.wpipe.wpokemon.kids.domain.ArenaStateView
import com.wpipe.wpokemon.kids.domain.PlayerStateView
import kotlinx.coroutines.*
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.channels.Channel
import org.json.JSONArray
import org.json.JSONObject
import java.io.InputStream
import java.io.OutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin
import kotlin.random.Random

data class MobileFighter(
    val id: String,
    var name: String,
    var specie: String,
    var element: String,
    var x: Double,
    var y: Double,
    var vx: Double = 0.0,
    var vy: Double = 0.0,
    var facingX: Double = 1.0,
    var facingY: Double = 0.0,
    var inputX: Double = 0.0,
    var inputY: Double = 0.0,
    var hp: Int = 100,
    val maxHp: Int = 100,
    var hearts: Int = 3,
    val maxHearts: Int = 3,
    var rage: Int = 0,
    var state: String = "idle",
    var attackCd: Double = 0.0,
    var shieldTimer: Double = 0.0,
    var respawnTimer: Double = 0.0,
    var kills: Int = 0,
    var damageDealt: Int = 0,
    var hitFlashTimer: Double = 0.0,
    var digCd: Double = 0.0,
    var nearMoundKind: String = "",
    var isBot: Boolean = false,
    var idleCombatSec: Double = 0.0,
    var magnetPulled: Boolean = false,
    var combo: Int = 0,
    var comboTimer: Double = 0.0
)

data class MobileMound(
    val id: String,
    val x: Double,
    val y: Double,
    val kind: String,
    val empty: Boolean = false,
    val digging: Boolean = false
)

data class MobilePickup(
    val id: String,
    val kind: String,
    val x: Double,
    val y: Double
)

data class MobileArenaEvent(
    val id: Long,
    val kind: String,
    val text: String,
    val element: String,
    val x: Double,
    val y: Double
)

data class MobileProjectile(
    val ownerId: String,
    val element: String,
    var x: Double,
    var y: Double,
    var vx: Double,
    var vy: Double,
    val radius: Double,
    val damage: Int,
    var life: Double,
    val isUlt: Boolean
)

data class MobileBoss(
    val active: Boolean,
    val specie: String,
    val x: Double,
    val y: Double,
    val hp: Int,
    val maxHp: Int,
    val awake: Boolean,
    val scale: Double = 1.0,
    val enraged: Boolean = false,
    val flowerActive: Boolean = false,
    val hitFlash: Boolean = false,
    val z: Double = 0.0,
    val petSpecie: String = "eevee",
    val petX: Double = 640.0,
    val petY: Double = 260.0
)

data class MobileSnapshot(
    val mode: String,
    val phase: String,
    val timeLeftSec: Int,
    val countdownSec: Int,
    val winnerId: String,
    val winnerName: String,
    val winnerSpecie: String,
    val players: List<MobileFighter>,
    val projectiles: List<MobileProjectile>,
    val houseX: Double,
    val houseY: Double,
    val boss: MobileBoss,
    val mounds: List<MobileMound> = emptyList(),
    val pickups: List<MobilePickup> = emptyList(),
    val events: List<MobileArenaEvent> = emptyList(),
    val houseSleeping: Boolean = true,
    val houseShaking: Boolean = false,
    val magnetActive: Boolean = false,
    val autoAimEnabled: Boolean = true,
    val screenShake: Double = 0.0,
    val winnerKills: Int = 0,
    val winnerDmg: Int = 0
)

/**
 * Embedded LAN Arena Host for Android when no PC host is available (e.g. Wi-Fi Hotspot).
 */
class MobileArenaHost(private val hostName: String = "Mobile Arena") {
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private var serverSocket: ServerSocket? = null
    private var udpSocket: DatagramSocket? = null
    private val wsOutputs = CopyOnWriteArrayList<OutputStream>()
    private val wsChannels = CopyOnWriteArrayList<Channel<String>>()

    private val players = ConcurrentHashMap<String, MobileFighter>()
    private val projectiles = CopyOnWriteArrayList<MobileProjectile>()
    private val pickups = CopyOnWriteArrayList<MobilePickup>()
    private val events = CopyOnWriteArrayList<MobileArenaEvent>()
    private var nextEventId = 1L
    private var nextPickupId = 1L
    private var pickupTimer = 6.0
    private var screenShake = 0.0
    private var houseShakeTimer = 0.0
    private var bossScale = 1.0
    private var bossFlowerTimer = 0.0
    private var bossMushroomTimer = 0.0
    private var bossHitFlashTimer = 0.0
    private var bossZ = 0.0
    private var bossVz = 0.0
    private var bossPetX = 600.0
    private var bossPetY = 260.0
    private var winnerKills = 0
    private var winnerDmg = 0
    private val moundOffsets = listOf(
        Triple("m1", -225.0 to -34.0, "brown"),
        Triple("m2", -140.0 to -96.0, "green"),
        Triple("m3", -205.0 to 28.0, "red"),
        Triple("m4", -12.0 to -128.0, "boss_evo")
    )
    private val moundCooldowns = ConcurrentHashMap<String, Double>()
    private val playerEvoMap = mapOf(
        "pikachu" to "raichu",
        "charmander" to "charizard",
        "squirtle" to "blastoise",
        "bulbasaur" to "venusaur",
        "eevee" to "sylveon",
        "riolu" to "lucario",
        "chimchar" to "infernape",
        "piplup" to "empoleon"
    )

    @Volatile var running = false
        private set
    @Volatile var autoAimEnabled = true
        private set

    private var mode = "pvp"
    private var phase = "warm_up"
    private var phaseTimer = 0.0
    private var matchNumber = 0
    private var winnerId = ""
    private var winnerName = ""
    private var winnerSpecie = ""
    private var houseX = 1160.0
    private var houseY = 620.0
    private var bossX = 640.0
    private var bossY = 260.0
    private var bossHp = 800
    private var bossMaxHp = 800
    private var bossAwake = false
    private var bossAttackCd = 1.6

    private var bossSpecie = "charmander"
    private var bossEvolved = false
    private val bossChains = mapOf(
        "charmander" to "charizard",
        "pikachu" to "raichu",
        "bulbasaur" to "venusaur",
        "squirtle" to "blastoise",
        "gastly" to "gengar",
        "riolu" to "lucario"
    )

    private fun emitEvent(kind: String, text: String, element: String, x: Double, y: Double) {
        events.add(MobileArenaEvent(nextEventId++, kind, text, element, x, y))
        while (events.size > 16) events.removeAt(0)
    }

    private fun elemMult(atk: String, def: String): Double {
        val a = atk.lowercase()
        val d = def.lowercase()
        return if ((a == "electric" && d == "water") ||
            (a == "water" && d == "fire") ||
            (a == "fire" && d == "grass") ||
            (a == "grass" && d == "electric")
        ) 1.25 else 1.0
    }

    fun wakeBoss() {
        if (mode != "boss") {
            mode = "boss"
        }
        val used = players.values.map { it.specie.lowercase() }.toSet()
        val avail = bossChains.keys.filter { k -> k !in used && (bossChains[k] !in used) }
        bossSpecie = (if (avail.isNotEmpty()) avail else bossChains.keys.toList()).random()
        bossEvolved = false
        bossX = houseX - 75.0
        bossY = houseY - 45.0
        bossVz = 280.0
        bossMaxHp = 1200 + players.size * 600
        bossHp = bossMaxHp
        bossAwake = true
        bossScale = 1.0
        bossMushroomTimer = 0.0
        bossFlowerTimer = 0.0
        bossAttackCd = 1.5
        houseShakeTimer = 0.5
        screenShake = 0.35
        if (phase == "warm_up") {
            phase = "fighting"
            phaseTimer = 90.0
            players.values.forEach { it.state = "active" }
        }
        emitEvent("ultimate", "WHO WOKE ME UP?!", "dragon", houseX, houseY - 40)
    }

    fun spawnBot() {
        val starters = listOf("pikachu", "charmander", "squirtle", "bulbasaur", "eevee", "riolu")
        val elems = mapOf(
            "pikachu" to "electric", "charmander" to "fire", "squirtle" to "water",
            "bulbasaur" to "grass", "eevee" to "normal", "riolu" to "fighting"
        )
        val idx = players.size
        val sp = starters[idx % starters.size]
        val id = "bot_${idx + 1}"
        val ang = (2.0 * Math.PI * (idx % 6)) / 6.0
        players[id] = MobileFighter(
            id = id,
            name = sp.replaceFirstChar { it.uppercase() } + "Bot",
            specie = sp,
            element = elems[sp] ?: "electric",
            x = 640.0 + cos(ang) * 220.0,
            y = 360.0 + sin(ang) * 140.0,
            state = "active",
            isBot = true
        )
        emitEvent("spawn", "BOT JOINED!", elems[sp] ?: "electric", 640.0, 360.0)
    }

    fun resetRound() {
        phase = "warm_up"
        phaseTimer = 0.0
        winnerId = ""
        winnerName = ""
        winnerSpecie = ""
        projectiles.clear()
        pickups.clear()
        mode = "pvp"
        bossAwake = false
        bossScale = 1.0
        players.entries.removeIf { it.value.isBot }
        players.values.forEach {
            it.hp = it.maxHp
            it.hearts = it.maxHearts
            it.rage = 0
            it.combo = 0
            it.state = "active"
        }
    }

    fun toggleMode() {
        if (mode == "pvp") wakeBoss() else {
            mode = "pvp"
            bossAwake = false
        }
    }

    fun toggleAutoAim() {
        autoAimEnabled = !autoAimEnabled
    }

    fun localIpAddress(): String {
        return try {
            val all = NetworkInterface.getNetworkInterfaces().toList()
                .flatMap { it.inetAddresses.toList() }
                .filterIsInstance<Inet4Address>()
                .filter { !it.isLoopbackAddress && it.hostAddress != null }
                .mapNotNull { it.hostAddress }
            all.firstOrNull { it.startsWith("192.168.43.") || it.startsWith("192.168.49.") }
                ?: all.firstOrNull { it.startsWith("192.168.") }
                ?: all.firstOrNull()
                ?: "192.168.43.1"
        } catch (_: Exception) {
            "192.168.43.1"
        }
    }

    fun start(onSnapshot: (MobileSnapshot) -> Unit) {
        if (running) return
        running = true

        // 1. UDP Discovery responder (:47850) with auto-rebind watchdog
        scope.launch {
            val buf = ByteArray(512)
            while (running) {
                try {
                    val sock = DatagramSocket(null).apply {
                        reuseAddress = true
                        broadcast = true
                        bind(InetSocketAddress(47850))
                    }
                    udpSocket = sock
                    while (running && !sock.isClosed) {
                        try {
                            val pkt = DatagramPacket(buf, buf.size)
                            sock.receive(pkt)
                            val msg = String(pkt.data, 0, pkt.length)
                            if (msg == "WPOKEMON_KIDS_DISCOVER") {
                                val beacon = JSONObject()
                                    .put("type", "WPOKEMON_KIDS_HOST")
                                    .put("hostType", "mobile_arena")
                                    .put("hostName", hostName)
                                    .put("wsPort", 47851)
                                    .put("players", players.size)
                                    .put("phase", phase)
                                    .toString()
                                    .toByteArray()
                                sock.send(DatagramPacket(beacon, beacon.size, pkt.address, pkt.port))
                            }
                        } catch (e: Exception) {
                            if (!running || sock.isClosed) break
                            runCatching { android.util.Log.w("MobileArenaHost", "UDP recv err: ${e.message}") }
                        }
                    }
                } catch (e: Exception) {
                    runCatching { android.util.Log.w("MobileArenaHost", "UDP bind err: ${e.message}") }
                    if (running) delay(1000L)
                }
            }
        }

        // 2. HTTP + WebSocket server (:47851) with auto-rebind watchdog
        scope.launch {
            while (running) {
                try {
                    val ss = ServerSocket().apply {
                        reuseAddress = true
                        bind(InetSocketAddress(47851))
                    }
                    serverSocket = ss
                    while (running && !ss.isClosed) {
                        val client = ss.accept()
                        scope.launch { handleClient(client) }
                    }
                } catch (e: Exception) {
                    runCatching { android.util.Log.w("MobileArenaHost", "TCP accept/bind err: ${e.message}") }
                    if (running) delay(1000L)
                }
            }
        }

        // 3. 30 FPS simulation loop
        scope.launch {
            var lastMs = System.currentTimeMillis()
            var tick = 0
            while (running) {
                try {
                    val now = System.currentTimeMillis()
                    val dt = ((now - lastMs).coerceIn(1L, 100L)) / 1000.0
                    lastMs = now
                    step(dt)
                    tick++
                    val snap = buildSnapshot()
                    onSnapshot(snap)
                    if (tick % 2 == 0) {
                        broadcastJSON(snapshotToJson(snap))
                    }
                } catch (_: Exception) {
                }
                delay(33L)
            }
        }
    }

    private fun handleClient(socket: Socket) {
        var playerId: String? = null
        var outRef: OutputStream? = null
        var txChannel: Channel<String>? = null
        var writerJob: Job? = null
        try {
            socket.tcpNoDelay = true
            socket.keepAlive = true
            val inp = socket.getInputStream()
            val out = socket.getOutputStream()
            val headerBytes = readHttpHeaders(inp)
            val headerStr = String(headerBytes, Charsets.UTF_8)
            val lines = headerStr.split("\r\n")
            val firstLine = lines.firstOrNull() ?: return

            if (firstLine.startsWith("GET / ")) {
                val ip = localIpAddress()
                val html = """<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>wPokemon Kids TV Arena</title><style>body{font-family:system-ui,sans-serif;background:#090d16;color:#f8fafc;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center}.card{background:#111827;border:2px solid #facc15;border-radius:20px;padding:28px;max-width:420px}.btn{display:inline-block;margin-top:14px;background:#facc15;color:#0f172a;padding:12px 20px;border-radius:12px;font-weight:800;text-decoration:none}</style></head><body><div class="card"><h1>📺 wPokemon Kids TV Arena</h1><p>IP: <strong>$ip:47851</strong> • Players: <strong>${players.size}</strong></p><a class="btn" href="https://wpokemon-kids.wisrovi.dev/?ip=$ip#web-controller">📱 Open Web Controller</a></div></body></html>"""
                val bytes = html.toByteArray(Charsets.UTF_8)
                out.write(("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n").toByteArray(Charsets.UTF_8))
                out.write(bytes)
                out.flush()
                return
            }
            if (firstLine.startsWith("GET /health")) {
                val body = JSONObject()
                    .put("ok", true)
                    .put("mode", "kids-arena-host")
                    .put("hostType", "mobile_arena")
                    .put("hostName", hostName)
                    .put("players", players.size)
                    .put("phase", phase)
                    .toString()
                writeHttpJson(out, body)
                socket.close()
                return
            }

            if (firstLine.startsWith("GET /ws")) {
                val wsKey = lines.firstOrNull { it.lowercase().startsWith("sec-websocket-key:") }
                    ?.substringAfter(":")?.trim() ?: return
                val accept = Base64.getEncoder().encodeToString(
                    MessageDigest.getInstance("SHA-1")
                        .digest((wsKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").toByteArray())
                )
                val handshake = "HTTP/1.1 101 Switching Protocols\r\n" +
                    "Upgrade: websocket\r\n" +
                    "Connection: Upgrade\r\n" +
                    "Sec-WebSocket-Accept: $accept\r\n\r\n"
                out.write(handshake.toByteArray())
                out.flush()

                outRef = out
                wsOutputs.add(out)
                val ch = Channel<String>(capacity = 4, onBufferOverflow = BufferOverflow.DROP_OLDEST)
                txChannel = ch
                wsChannels.add(ch)
                writerJob = scope.launch {
                    try {
                        for (payload in ch) {
                            sendWsText(out, payload)
                        }
                    } catch (e: Exception) {
                        runCatching { android.util.Log.w("MobileArenaHost", "WS writer err ($playerId): ${e.message}") }
                        try { socket.close() } catch (_: Exception) {}
                    }
                }
                ch.trySend(snapshotToJson(buildSnapshot()))

                while (running) {
                    val text = readWsTextFrame(inp, out) ?: break
                    try {
                        val msg = JSONObject(text)
                        val pid = msg.optString("playerId").ifBlank { playerId ?: "" }
                        when (msg.optString("type")) {
                            "JOIN_ARENA" -> {
                                playerId = pid
                                joinPlayer(
                                    pid,
                                    msg.optString("playerName", "Kid"),
                                    msg.optString("specie", "pikachu"),
                                    msg.optString("element", "electric")
                                )
                            }
                            "INPUT_MOVE" -> setMove(pid, msg.optDouble("dx", 0.0), msg.optDouble("dy", 0.0))
                            "INPUT_ATTACK" -> triggerAttack(pid)
                            "INPUT_ULTIMATE" -> triggerUltimate(pid)
                            "LEAVE_ARENA" -> leavePlayer(pid)
                            "PING" -> sendWsText(out, JSONObject().put("type", "PONG").put("ts", msg.optLong("ts", 0L)).toString())
                        }
                    } catch (_: Exception) {
                        // Ignore malformed frames without dropping the player's WebSocket
                    }
                }
            }
        } catch (e: Exception) {
            runCatching { android.util.Log.w("MobileArenaHost", "handleClient err ($playerId): ${e.message}") }
        } finally {
            txChannel?.let {
                wsChannels.remove(it)
                it.close()
            }
            writerJob?.cancel()
            outRef?.let { wsOutputs.remove(it) }
            playerId?.let { leavePlayer(it) }
            try { socket.close() } catch (_: Exception) {}
        }
    }

    private fun joinPlayer(id: String, name: String, specie: String, element: String) {
        if (id.isBlank()) return
        val idx = players.size
        val ang = (2.0 * Math.PI * (idx % 6)) / 6.0
        players[id] = MobileFighter(
            id = id,
            name = name,
            specie = specie,
            element = element,
            x = 640.0 + cos(ang) * 240.0,
            y = 360.0 + sin(ang) * 160.0,
            state = if (phase == "fighting") "active" else "idle",
            shieldTimer = if (phase == "fighting") 2.0 else 0.0
        )
        if (mode == "boss") {
            val targetMax = 1200 + players.size * 600
            if (targetMax > bossMaxHp) {
                val delta = targetMax - bossMaxHp
                bossMaxHp = targetMax
                bossHp += delta
            }
        }
        if (phase == "warm_up" && players.size >= 2) {
            startCountdown()
        }
    }

    private fun leavePlayer(id: String) {
        players.remove(id)
        if (players.isEmpty() && phase != "warm_up") {
            phase = "warm_up"
        }
    }

    private fun setMove(id: String, dx: Double, dy: Double) {
        val f = players[id] ?: return
        val mag = hypot(dx, dy)
        if (mag > 0.05) {
            val scale = if (mag > 1.0) 1.0 / mag else 1.0
            f.inputX = dx * scale
            f.inputY = dy * scale
            f.facingX = dx / mag
            f.facingY = dy / mag
            if (f.state == "idle") f.state = "active"
        } else {
            f.inputX = 0.0
            f.inputY = 0.0
        }
    }

    private fun triggerAttack(id: String) {
        val f = players[id] ?: return
        if (f.state == "ko" || f.state == "respawning" || f.attackCd > 0) return

        // Check nearby player mound for digging!
        if (f.digCd <= 0) {
            for ((mid, off, kind) in moundOffsets) {
                if (kind == "boss_evo" || (moundCooldowns[mid] ?: 0.0) > 0.0) continue
                val mx = houseX + off.first
                val my = houseY + off.second
                if (hypot(f.x - mx, f.y - my) <= 46.0) {
                    f.digCd = 0.8
                    moundCooldowns[mid] = 8.0
                    when (kind) {
                        "green" -> {
                            f.hp = min(f.maxHp, f.hp + 35)
                            emitEvent("pickup", "+35 HP!", "grass", f.x, f.y - 30)
                        }
                        "brown" -> {
                            f.rage = min(100, f.rage + 45)
                            emitEvent("pickup", "+45 FURY!", "electric", f.x, f.y - 30)
                        }
                        "red" -> {
                            val nextSp = playerEvoMap[f.specie.lowercase()]
                            if (nextSp != null) {
                                f.specie = nextSp
                                f.hp = f.maxHp
                                emitEvent("ultimate", "EVOLVED ${nextSp.uppercase()}!", f.element, f.x, f.y - 36)
                            } else {
                                f.shieldTimer = 4.0
                                emitEvent("pickup", "SHIELD!", "ice", f.x, f.y - 30)
                            }
                        }
                    }
                    return
                }
            }
        }

        val (aimX, aimY) = findBestAimVector(f)
        f.facingX = aimX
        f.facingY = aimY
        f.attackCd = if (f.isBot) 1.15 else 0.35
        projectiles.add(
            MobileProjectile(
                ownerId = f.id,
                element = f.element,
                x = f.x + aimX * 36,
                y = f.y + aimY * 36,
                vx = aimX * 520,
                vy = aimY * 520,
                radius = 15.0,
                damage = 14,
                life = 1.3,
                isUlt = false
            )
        )
    }

    private fun findBestAimVector(f: MobileFighter): Pair<Double, Double> {
        if (!autoAimEnabled) return f.facingX to f.facingY
        val targetCoords: Pair<Double, Double>? = if (mode == "boss" && bossAwake) {
            bossX to bossY
        } else {
            players.values
                .filter { it.id != f.id && it.state != "ko" && it.state != "respawning" }
                .minByOrNull { hypot(it.x - f.x, it.y - f.y) }
                ?.let { it.x to it.y }
        }
        if (targetCoords == null) return f.facingX to f.facingY
        val dx = targetCoords.first - f.x
        val dy = targetCoords.second - f.y
        val d = hypot(dx, dy)
        return if (d > 1.0) (dx / d) to (dy / d) else f.facingX to f.facingY
    }

    private fun triggerUltimate(id: String) {
        val f = players[id] ?: return
        if (f.rage < 100 || f.state == "ko") return
        f.rage = 0
        val (aimX, aimY) = findBestAimVector(f)
        f.facingX = aimX
        f.facingY = aimY
        projectiles.add(
            MobileProjectile(
                ownerId = f.id,
                element = f.element,
                x = f.x + aimX * 42,
                y = f.y + aimY * 42,
                vx = aimX * 620,
                vy = aimY * 620,
                radius = 32.0,
                damage = 38,
                life = 1.5,
                isUlt = true
            )
        )
    }

    private fun startCountdown() {
        phase = "countdown"
        phaseTimer = 3.0
        winnerId = ""
        winnerName = ""
        winnerSpecie = ""
        projectiles.clear()
        players.values.forEachIndexed { idx, f ->
            val ang = (2.0 * Math.PI * (idx % 6)) / 6.0
            f.x = 640.0 + cos(ang) * 240.0
            f.y = 360.0 + sin(ang) * 160.0
            f.hp = f.maxHp
            f.hearts = f.maxHearts
            f.rage = 0
            f.state = "idle"
        }
    }

    private fun step(dt: Double) {
        if (screenShake > 0) screenShake = (screenShake - dt).coerceAtLeast(0.0)
        if (houseShakeTimer > 0) houseShakeTimer = (houseShakeTimer - dt).coerceAtLeast(0.0)
        if (bossHitFlashTimer > 0) bossHitFlashTimer = (bossHitFlashTimer - dt).coerceAtLeast(0.0)
        if (bossMushroomTimer > 0) {
            bossMushroomTimer -= dt
            if (bossMushroomTimer <= 0) bossScale = 1.0
        }
        if (bossFlowerTimer > 0) bossFlowerTimer -= dt
        if (bossZ > 0 || bossVz != 0.0) {
            bossZ += bossVz * dt
            bossVz -= 980.0 * dt
            if (bossZ <= 0) {
                bossZ = 0.0
                bossVz = 0.0
                screenShake = 0.25
                emitEvent("ultimate", "STOMP!", "dragon", bossX, bossY)
            }
        }
        for ((k, v) in moundCooldowns) {
            if (v > 0) moundCooldowns[k] = (v - dt).coerceAtLeast(0.0)
        }

        pickupTimer -= dt
        if (pickupTimer <= 0 && pickups.size < 3 && phase == "fighting") {
            pickupTimer = 10.0
            val kinds = listOf("berry", "rage_orb", "shield_star")
            pickups.add(
                MobilePickup(
                    id = "pk_${nextPickupId++}",
                    kind = kinds.random(),
                    x = 180.0 + Random.nextDouble() * 920.0,
                    y = 120.0 + Random.nextDouble() * 480.0
                )
            )
        }

        when (phase) {
            "warm_up" -> if (players.size >= 2) startCountdown()
            "countdown" -> {
                phaseTimer -= dt
                if (phaseTimer <= 0) {
                    phase = "fighting"
                    phaseTimer = 90.0
                    matchNumber++
                    players.values.forEach { it.state = "active" }
                }
                return
            }
            "ended" -> {
                phaseTimer -= dt
                if (phaseTimer <= 0) {
                    if (mode == "boss") {
                        mode = "pvp"
                        bossAwake = false
                        bossHp = bossMaxHp
                    }
                    if (players.size >= 2) startCountdown() else phase = "warm_up"
                }
                return
            }
            "fighting" -> phaseTimer -= dt
        }

        for (f in players.values) {
            if (f.attackCd > 0) f.attackCd -= dt
            if (f.shieldTimer > 0) f.shieldTimer -= dt
            if (f.hitFlashTimer > 0) f.hitFlashTimer -= dt
            if (f.digCd > 0) f.digCd -= dt
            if (f.comboTimer > 0) {
                f.comboTimer -= dt
                if (f.comboTimer <= 0) f.combo = 0
            }
            if (f.state == "ko") continue
            if (f.state == "respawning") {
                f.respawnTimer -= dt
                if (f.respawnTimer <= 0) {
                    f.state = "active"
                    f.hp = f.maxHp
                    f.shieldTimer = 2.0
                    emitEvent("spawn", "${f.name} BACK!", f.element, f.x, f.y - 24)
                }
                continue
            }
            if (f.isBot && f.state == "active") {
                val tx: Double
                val ty: Double
                val hasTarget: Boolean
                if (mode == "boss" && bossAwake) {
                    tx = bossX; ty = bossY; hasTarget = true
                } else {
                    val other = players.values.filter { it.id != f.id && it.state == "active" }
                        .minByOrNull { hypot(it.x - f.x, it.y - f.y) }
                    tx = other?.x ?: 640.0; ty = other?.y ?: 360.0
                    hasTarget = other != null
                }
                if (hasTarget) {
                    val dx = tx - f.x; val dy = ty - f.y
                    val d = hypot(dx, dy).coerceAtLeast(1.0)
                    f.facingX = dx / d; f.facingY = dy / d
                    if (d > 190.0) { f.inputX = dx / d; f.inputY = dy / d }
                    else if (d < 110.0) { f.inputX = -dx / d; f.inputY = -dy / d }
                    else { f.inputX = -dy / d * 0.5; f.inputY = dx / d * 0.5 }
                    if (f.attackCd <= 0 && (phase == "fighting" || mode == "boss")) {
                        if (f.rage >= 100) triggerUltimate(f.id) else triggerAttack(f.id)
                    }
                }
            }
            val nextX = f.x + f.inputX * 265.0 * dt
            val nextY = f.y + f.inputY * 265.0 * dt
            if ((nextX <= 36.0 || nextX >= 1244.0 || nextY <= 36.0 || nextY >= 684.0) && f.hitFlashTimer <= 0) {
                emitEvent("wall_hit", "", f.element, nextX.coerceIn(36.0, 1244.0), nextY.coerceIn(36.0, 684.0))
            }
            f.x = nextX.coerceIn(36.0, 1244.0)
            f.y = nextY.coerceIn(36.0, 684.0)

            // No center gravity attraction magnet: characters stay where kids place them
            f.idleCombatSec = 0.0
            f.magnetPulled = false

            // Update nearMoundKind
            f.nearMoundKind = ""
            if (f.digCd <= 0) {
                for ((mid, off, kind) in moundOffsets) {
                    if (kind == "boss_evo" || (moundCooldowns[mid] ?: 0.0) > 0.0) continue
                    if (hypot(f.x - (houseX + off.first), f.y - (houseY + off.second)) <= 46.0) {
                        f.nearMoundKind = kind
                        break
                    }
                }
            }

            // Pickups check
            val pkRem = mutableListOf<MobilePickup>()
            for (pk in pickups) {
                if (hypot(f.x - pk.x, f.y - pk.y) <= 42.0) {
                    when (pk.kind) {
                        "berry" -> { f.hp = min(f.maxHp, f.hp + 30); emitEvent("pickup", "+30 HP", "grass", f.x, f.y - 24) }
                        "rage_orb" -> { f.rage = min(100, f.rage + 50); emitEvent("pickup", "+50 FURY", "electric", f.x, f.y - 24) }
                        "shield_star" -> { f.shieldTimer = 4.0; emitEvent("pickup", "SHIELD!", "ice", f.x, f.y - 24) }
                    }
                    pkRem.add(pk)
                }
            }
            if (pkRem.isNotEmpty()) pickups.removeAll(pkRem.toSet())
        }

        if (mode == "boss" && bossAwake && players.isNotEmpty()) {
            val target = players.values.filter { it.state != "ko" }.minByOrNull { hypot(it.x - bossX, it.y - bossY) }
            if (target != null) {
                val dx = target.x - bossX
                val dy = target.y - bossY
                val d = hypot(dx, dy).coerceAtLeast(1.0)
                if (d > 140.0) {
                    bossX = (bossX + (dx / d) * 115.0 * dt).coerceIn(80.0, 1200.0)
                    bossY = (bossY + (dy / d) * 115.0 * dt).coerceIn(80.0, 640.0)
                }
                bossAttackCd -= dt
                if (bossAttackCd <= 0.0 && phase == "fighting") {
                    bossAttackCd = 1.8
                    projectiles.add(
                        MobileProjectile(
                            ownerId = "boss",
                            element = "fire",
                            x = bossX,
                            y = bossY,
                            vx = (dx / d) * 410.0,
                            vy = (dy / d) * 410.0,
                            radius = 24.0,
                            damage = 18,
                            life = 1.6,
                            isUlt = false
                        )
                    )
                }
            }
        }

        val it = projectiles.iterator()
        val toRemove = mutableListOf<MobileProjectile>()
        while (it.hasNext()) {
            val p = it.next()
            if (autoAimEnabled && p.ownerId != "boss") {
                val targetPos: Pair<Double, Double>? = if (mode == "boss" && bossAwake) {
                    bossX to bossY
                } else {
                    players.values
                        .filter { t -> t.id != p.ownerId && t.state != "ko" && t.state != "respawning" }
                        .minByOrNull { t -> hypot(t.x - p.x, t.y - p.y) }
                        ?.let { t -> t.x to t.y }
                }
                if (targetPos != null) {
                    val tx = targetPos.first - p.x
                    val ty = targetPos.second - p.y
                    val td = hypot(tx, ty)
                    val spd = hypot(p.vx, p.vy)
                    if (td > 12.0 && td < 520.0 && spd > 1.0) {
                        val steer = (if (p.isUlt) 5.5 else 3.2) * dt
                        val nvx = p.vx + ((tx / td) * spd - p.vx) * steer.coerceAtMost(0.45)
                        val nvy = p.vy + ((ty / td) * spd - p.vy) * steer.coerceAtMost(0.45)
                        val nspd = hypot(nvx, nvy).coerceAtLeast(1.0)
                        p.vx = (nvx / nspd) * spd
                        p.vy = (nvy / nspd) * spd
                    }
                }
            }
            p.x += p.vx * dt
            p.y += p.vy * dt
            p.life -= dt
            if (p.life <= 0 || p.x < 0 || p.x > 1280 || p.y < 0 || p.y > 720) {
                toRemove.add(p)
                continue
            }
            if (mode == "pvp" && !bossAwake && p.ownerId != "boss" && hypot(houseX - p.x, houseY - p.y) <= 58.0) {
                wakeBoss()
                toRemove.add(p)
                continue
            }
            if (mode == "boss" && bossAwake && p.ownerId != "boss" && hypot(bossX - p.x, bossY - p.y) <= (46.0 * bossScale).coerceAtLeast(52.0)) {
                if (phase == "fighting" || phase == "warm_up") {
                    var dmg = p.damage
                    if (bossMushroomTimer > 0) {
                        dmg = (dmg * 0.45).toInt().coerceAtLeast(1) // 55% Giant Mushroom armor
                    }
                    if (Random.nextDouble() < 0.15) {
                        dmg = (dmg * 1.5).toInt()
                        emitEvent("damage", "CRIT -$dmg!", p.element, bossX, bossY - 48)
                    } else {
                        emitEvent("damage", "-$dmg", p.element, bossX, bossY - 42)
                    }
                    bossHp = (bossHp - dmg).coerceAtLeast(0)
                    bossHitFlashTimer = 0.16
                    players[p.ownerId]?.let { o ->
                        o.rage = min(100, o.rage + 24)
                        o.damageDealt += dmg
                    }
                    if (!bossEvolved && bossHp in 1..(bossMaxHp / 2)) {
                        bossEvolved = true
                        bossSpecie = bossChains[bossSpecie] ?: bossSpecie
                        bossHp = min(bossMaxHp, bossHp + 80)
                        bossScale = 4.0
                        bossMushroomTimer = 12.0
                        bossFlowerTimer = 10.0
                        emitEvent("ultimate", "GIANT 4x ${bossSpecie.uppercase()}!", "dragon", bossX, bossY - 60)
                    }
                    if (bossHp <= 0) {
                        bossHp = 0
                        phase = "ended"
                        phaseTimer = 5.0
                        winnerId = p.ownerId
                        winnerName = players[p.ownerId]?.name ?: "Héroe"
                        winnerSpecie = players[p.ownerId]?.specie ?: "pikachu"
                        winnerKills = players[p.ownerId]?.kills ?: 1
                        winnerDmg = players[p.ownerId]?.damageDealt ?: bossMaxHp
                        emitEvent("match_end", "$winnerName WINS!", p.element, 640.0, 360.0)
                    }
                }
                if (!p.isUlt) toRemove.add(p)
                continue
            }
            if (mode == "boss" && bossAwake && p.ownerId != "boss") {
                continue // Co-op Boss Raid: no friendly fire between kids!
            }
            for (t in players.values) {
                if (t.id == p.ownerId || t.state == "ko" || t.state == "respawning") continue
                if (hypot(t.x - p.x, t.y - p.y) <= 44.0) {
                    if (phase == "fighting" && t.shieldTimer <= 0) {
                        var dmg = p.damage
                        val mult = elemMult(p.element, t.element)
                        if (mult > 1.0) {
                            dmg = (dmg * mult).toInt()
                            emitEvent("damage", "SUPER -$dmg!", p.element, t.x - 12, t.y - 38)
                        } else if (Random.nextDouble() < 0.15) {
                            dmg = (dmg * 1.5).toInt()
                            emitEvent("damage", "CRIT -$dmg!", p.element, t.x + 12, t.y - 38)
                        } else {
                            emitEvent("damage", "-$dmg", p.element, t.x, t.y - 28)
                        }
                        t.hp -= dmg
                        t.hitFlashTimer = 0.18
                        t.rage = min(100, t.rage + 8)
                        players[p.ownerId]?.let { o ->
                            if (!p.isUlt) o.rage = min(100, o.rage + 24)
                            o.damageDealt += dmg
                            o.combo++
                            o.comboTimer = 3.0
                        }
                        if (t.hp <= 0) {
                            t.hp = 0
                            t.hearts--
                            players[p.ownerId]?.let { o -> o.kills++ }
                            if (t.hearts <= 0) {
                                t.state = "ko"
                                emitEvent("ko", "${t.name} KO!", p.element, t.x, t.y)
                            } else {
                                t.state = "respawning"
                                t.respawnTimer = 2.5
                                emitEvent("ko", "${t.name} ♥${t.hearts}", p.element, t.x, t.y)
                            }
                        }
                    }
                    if (!p.isUlt) toRemove.add(p)
                    break
                }
            }
        }
        projectiles.removeAll(toRemove.toSet())

        if (phase == "fighting") {
            val alive = players.values.filter { it.state != "ko" }
            val pvpEnd = mode == "pvp" && players.size >= 2 && alive.size <= 1
            val bossEnd = mode == "boss" && players.isNotEmpty() && alive.isEmpty()
            if (pvpEnd || bossEnd || phaseTimer <= 0) {
                val win = alive.maxByOrNull { it.hearts * 1000 + it.hp }
                phase = "ended"
                phaseTimer = 5.0
                if (bossEnd) {
                    winnerId = "boss"
                    winnerName = "👹 ${bossSpecie.uppercase()}"
                    winnerSpecie = bossSpecie
                    winnerKills = players.size
                    winnerDmg = bossMaxHp - bossHp
                } else {
                    winnerId = win?.id ?: ""
                    winnerName = win?.name ?: ""
                    winnerSpecie = win?.specie ?: ""
                    winnerKills = win?.kills ?: 0
                    winnerDmg = win?.damageDealt ?: 0
                }
            }
        }
    }

    private fun buildSnapshot(): MobileSnapshot = MobileSnapshot(
        mode = mode,
        phase = phase,
        timeLeftSec = if (phase == "fighting") ceil(phaseTimer).toInt().coerceAtLeast(0) else 0,
        countdownSec = if (phase == "countdown") ceil(phaseTimer).toInt().coerceAtLeast(0) else 0,
        winnerId = winnerId,
        winnerName = winnerName,
        winnerSpecie = winnerSpecie,
        players = players.values.toList(),
        projectiles = projectiles.toList(),
        houseX = houseX,
        houseY = houseY,
        boss = MobileBoss(
            active = mode == "boss",
            specie = bossSpecie,
            x = bossX,
            y = bossY,
            hp = bossHp,
            maxHp = bossMaxHp,
            awake = bossAwake,
            scale = bossScale,
            enraged = bossHp > 0 && bossHp * 100 <= bossMaxHp * 35,
            flowerActive = bossFlowerTimer > 0,
            hitFlash = bossHitFlashTimer > 0,
            z = bossZ,
            petSpecie = "eevee",
            petX = bossX - 64.0,
            petY = bossY + 34.0
        ),
        mounds = moundOffsets.map { (mid, off, kind) ->
            MobileMound(
                id = mid,
                x = houseX + off.first,
                y = houseY + off.second,
                kind = kind,
                empty = (moundCooldowns[mid] ?: 0.0) > 0.0
            )
        },
        pickups = pickups.toList(),
        events = events.toList(),
        houseSleeping = !bossAwake,
        houseShaking = houseShakeTimer > 0,
        magnetActive = false,
        autoAimEnabled = autoAimEnabled,
        screenShake = screenShake,
        winnerKills = winnerKills,
        winnerDmg = winnerDmg
    )

    private fun snapshotToJson(s: MobileSnapshot): String {
        val arr = JSONArray()
        for (p in s.players) {
            arr.put(
                JSONObject()
                    .put("id", p.id)
                    .put("name", p.name)
                    .put("specie", p.specie)
                    .put("element", p.element)
                    .put("hp", p.hp)
                    .put("maxHp", p.maxHp)
                    .put("hearts", p.hearts)
                    .put("maxHearts", p.maxHearts)
                    .put("rage", p.rage)
                    .put("state", p.state)
                    .put("ultReady", p.rage >= 100)
                    .put("nearMoundKind", p.nearMoundKind)
                    .put("kills", p.kills)
            )
        }
        return JSONObject()
            .put("type", "ARENA_STATE")
            .put("hostName", hostName)
            .put("mode", s.mode)
            .put("phase", s.phase)
            .put("timeLeftSec", s.timeLeftSec)
            .put("countdownSec", s.countdownSec)
            .put("winnerId", s.winnerId)
            .put("winnerName", s.winnerName)
            .put("winnerSpecie", s.winnerSpecie)
            .put("matchNumber", matchNumber)
            .put("bossAwake", s.boss.awake)
            .put("bossSpecie", s.boss.specie)
            .put("bossHp", s.boss.hp)
            .put("bossMaxHp", s.boss.maxHp)
            .put("players", arr)
            .toString()
    }

    private fun broadcastJSON(json: String) {
        for (ch in wsChannels) {
            ch.trySend(json)
        }
    }

    private fun readHttpHeaders(inp: InputStream): ByteArray {
        val buf = mutableListOf<Byte>()
        while (buf.size < 8192) {
            val b = inp.read()
            if (b == -1) break
            buf.add(b.toByte())
            val n = buf.size
            if (n >= 4 && buf[n - 4] == 13.toByte() && buf[n - 3] == 10.toByte() &&
                buf[n - 2] == 13.toByte() && buf[n - 1] == 10.toByte()
            ) break
        }
        return buf.toByteArray()
    }

    private fun writeHttpJson(out: OutputStream, body: String) {
        val bytes = body.toByteArray(Charsets.UTF_8)
        val resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n"
        out.write(resp.toByteArray() + bytes)
        out.flush()
    }

    private fun sendWsFrame(out: OutputStream, opcodeByte: Int, payload: ByteArray) {
        val header = when {
            payload.size < 126 -> byteArrayOf(opcodeByte.toByte(), payload.size.toByte())
            payload.size < 65536 -> byteArrayOf(
                opcodeByte.toByte(), 126.toByte(),
                ((payload.size shr 8) and 0xFF).toByte(), (payload.size and 0xFF).toByte()
            )
            else -> return
        }
        synchronized(out) {
            out.write(header + payload)
            out.flush()
        }
    }

    private fun sendWsText(out: OutputStream, text: String) {
        sendWsFrame(out, 0x81, text.toByteArray(Charsets.UTF_8))
    }

    private fun readExact(inp: InputStream, buf: ByteArray): Boolean {
        var read = 0
        while (read < buf.size) {
            val r = inp.read(buf, read, buf.size - read)
            if (r <= 0) return false
            read += r
        }
        return true
    }

    private fun readWsTextFrame(inp: InputStream, out: OutputStream): String? {
        while (true) {
            val b1 = inp.read()
            val b2 = inp.read()
            if (b1 == -1 || b2 == -1) return null
            val opcode = b1 and 0x0F
            if (opcode == 0x08) return null // CLOSE
            val masked = (b2 and 0x80) != 0
            var len = b2 and 0x7F
            if (len == 126) {
                val l1 = inp.read()
                val l2 = inp.read()
                if (l1 == -1 || l2 == -1) return null
                len = ((l1 and 0xFF) shl 8) or (l2 and 0xFF)
            } else if (len == 127) {
                return null
            }
            val mask = if (masked) {
                ByteArray(4).also { if (!readExact(inp, it)) return null }
            } else null
            val data = ByteArray(len)
            if (len > 0 && !readExact(inp, data)) return null
            if (mask != null) {
                for (i in 0 until len) data[i] = (data[i].toInt() xor mask[i % 4].toInt()).toByte()
            }
            if (opcode == 0x09) {
                // WebSocket PING -> reply with PONG (0x8A) and keep socket alive!
                sendWsFrame(out, 0x8A, data)
                continue
            }
            if (opcode == 0x0A || (opcode != 0x01 && opcode != 0x00)) {
                continue
            }
            val text = String(data, Charsets.UTF_8)
            if (text.isBlank()) continue
            return text
        }
    }

    fun stop() {
        running = false
        try { serverSocket?.close() } catch (_: Exception) {}
        try { udpSocket?.close() } catch (_: Exception) {}
        wsChannels.forEach { it.close() }
        wsChannels.clear()
        wsOutputs.clear()
        players.clear()
        projectiles.clear()
    }
}
