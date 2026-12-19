package com.wpipe.wpokemon.kids.data

import com.wpipe.wpokemon.kids.domain.ArenaStateView
import com.wpipe.wpokemon.kids.domain.PlayerStateView
import kotlinx.coroutines.*
import org.json.JSONArray
import org.json.JSONObject
import java.io.InputStream
import java.io.OutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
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
    var kills: Int = 0
)

data class MobileProjectile(
    val ownerId: String,
    val element: String,
    var x: Double,
    var y: Double,
    val vx: Double,
    val vy: Double,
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
    val awake: Boolean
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
    val boss: MobileBoss
)

/**
 * Embedded LAN Arena Host for Android when no PC host is available (e.g. Wi-Fi Hotspot).
 */
class MobileArenaHost(private val hostName: String = "Mobile Arena") {
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private var serverSocket: ServerSocket? = null
    private var udpSocket: DatagramSocket? = null
    private val wsOutputs = CopyOnWriteArrayList<OutputStream>()

    private val players = ConcurrentHashMap<String, MobileFighter>()
    private val projectiles = CopyOnWriteArrayList<MobileProjectile>()

    @Volatile var running = false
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

    fun toggleMode() {
        mode = if (mode == "pvp") "boss" else "pvp"
        if (mode == "boss") {
            val used = players.values.map { it.specie.lowercase() }.toSet()
            val avail = bossChains.keys.filter { k -> k !in used && (bossChains[k] !in used) }
            bossSpecie = (if (avail.isNotEmpty()) avail else bossChains.keys.toList()).random()
            bossEvolved = false
            bossX = 640.0
            bossY = 260.0
            bossMaxHp = 500 + players.size * 300
            bossHp = bossMaxHp
            bossAwake = true
            bossAttackCd = 1.5
        }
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

        // 1. UDP Discovery responder (:47850)
        scope.launch {
            try {
                val sock = DatagramSocket(47850)
                sock.broadcast = true
                udpSocket = sock
                val buf = ByteArray(512)
                while (running) {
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
                    } catch (_: Exception) {
                        if (!running) break
                    }
                }
            } catch (_: Exception) {
            }
        }

        // 2. HTTP + WebSocket server (:47851)
        scope.launch {
            try {
                val ss = ServerSocket(47851)
                serverSocket = ss
                while (running) {
                    val client = ss.accept()
                    scope.launch { handleClient(client) }
                }
            } catch (_: Exception) {
            }
        }

        // 3. 30 FPS simulation loop
        scope.launch {
            var lastMs = System.currentTimeMillis()
            var tick = 0
            while (running) {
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
                delay(33L)
            }
        }
    }

    private fun handleClient(socket: Socket) {
        var playerId: String? = null
        var outRef: OutputStream? = null
        try {
            val inp = socket.getInputStream()
            val out = socket.getOutputStream()
            val headerBytes = readHttpHeaders(inp)
            val headerStr = String(headerBytes, Charsets.UTF_8)
            val lines = headerStr.split("\r\n")
            val firstLine = lines.firstOrNull() ?: return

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
                sendWsText(out, snapshotToJson(buildSnapshot()))

                while (running) {
                    val text = readWsTextFrame(inp) ?: break
                    val msg = JSONObject(text)
                    val pid = msg.optString("playerId")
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
                    }
                }
            }
        } catch (_: Exception) {
        } finally {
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
        if (phase == "warm_up" && players.size >= 2) {
            startCountdown()
        }
    }

    private fun leavePlayer(id: String) {
        players.remove(id)
        if (players.size < 2 && phase != "warm_up") {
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
        f.attackCd = 0.35
        projectiles.add(
            MobileProjectile(
                ownerId = f.id,
                element = f.element,
                x = f.x + f.facingX * 36,
                y = f.y + f.facingY * 36,
                vx = f.facingX * 520,
                vy = f.facingY * 520,
                radius = 15.0,
                damage = 14,
                life = 1.3,
                isUlt = false
            )
        )
    }

    private fun triggerUltimate(id: String) {
        val f = players[id] ?: return
        if (f.rage < 100 || f.state == "ko") return
        f.rage = 0
        projectiles.add(
            MobileProjectile(
                ownerId = f.id,
                element = f.element,
                x = f.x + f.facingX * 42,
                y = f.y + f.facingY * 42,
                vx = f.facingX * 620,
                vy = f.facingY * 620,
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
            if (f.state == "ko") continue
            if (f.state == "respawning") {
                f.respawnTimer -= dt
                if (f.respawnTimer <= 0) {
                    f.state = "active"
                    f.hp = f.maxHp
                    f.shieldTimer = 2.0
                }
                continue
            }
            f.x = (f.x + f.inputX * 265.0 * dt).coerceIn(36.0, 1244.0)
            f.y = (f.y + f.inputY * 265.0 * dt).coerceIn(36.0, 684.0)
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
            p.x += p.vx * dt
            p.y += p.vy * dt
            p.life -= dt
            if (p.life <= 0 || p.x < 0 || p.x > 1280 || p.y < 0 || p.y > 720) {
                toRemove.add(p)
                continue
            }
            if (mode == "boss" && bossAwake && p.ownerId != "boss" && hypot(bossX - p.x, bossY - p.y) <= 56.0) {
                if (phase == "fighting") {
                    bossHp = (bossHp - p.damage).coerceAtLeast(0)
                    players[p.ownerId]?.let { o -> o.rage = min(100, o.rage + 24) }
                    if (!bossEvolved && bossHp in 1..(bossMaxHp / 2)) {
                        bossEvolved = true
                        bossSpecie = bossChains[bossSpecie] ?: bossSpecie
                        bossHp = min(bossMaxHp, bossHp + 60)
                    }
                    if (bossHp <= 0) {
                        phase = "ended"
                        phaseTimer = 5.0
                        winnerId = p.ownerId
                        winnerName = players[p.ownerId]?.name ?: "Héroe"
                        winnerSpecie = players[p.ownerId]?.specie ?: "pikachu"
                        bossHp = bossMaxHp
                    }
                }
                if (!p.isUlt) toRemove.add(p)
                continue
            }
            for (t in players.values) {
                if (t.id == p.ownerId || t.state == "ko" || t.state == "respawning") continue
                if (hypot(t.x - p.x, t.y - p.y) <= 44.0) {
                    if (phase == "fighting" && t.shieldTimer <= 0) {
                        t.hp -= p.damage
                        t.rage = min(100, t.rage + 8)
                        players[p.ownerId]?.let { o -> if (!p.isUlt) o.rage = min(100, o.rage + 24) }
                        if (t.hp <= 0) {
                            t.hp = 0
                            t.hearts--
                            if (t.hearts <= 0) t.state = "ko" else {
                                t.state = "respawning"
                                t.respawnTimer = 2.5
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
            if ((players.size >= 2 && alive.size <= 1) || phaseTimer <= 0) {
                val win = alive.maxByOrNull { it.hearts * 1000 + it.hp }
                phase = "ended"
                phaseTimer = 5.0
                winnerId = win?.id ?: ""
                winnerName = win?.name ?: ""
                winnerSpecie = win?.specie ?: ""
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
            awake = bossAwake
        )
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
                    .put("kills", p.kills)
            )
        }
        return JSONObject()
            .put("type", "ARENA_STATE")
            .put("hostName", hostName)
            .put("phase", s.phase)
            .put("timeLeftSec", s.timeLeftSec)
            .put("countdownSec", s.countdownSec)
            .put("winnerId", s.winnerId)
            .put("winnerName", s.winnerName)
            .put("winnerSpecie", s.winnerSpecie)
            .put("matchNumber", matchNumber)
            .put("players", arr)
            .toString()
    }

    private fun broadcastJSON(json: String) {
        for (out in wsOutputs) {
            try {
                sendWsText(out, json)
            } catch (_: Exception) {
                wsOutputs.remove(out)
            }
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

    @Synchronized
    private fun sendWsText(out: OutputStream, text: String) {
        val payload = text.toByteArray(Charsets.UTF_8)
        val header = when {
            payload.size < 126 -> byteArrayOf(0x81.toByte(), payload.size.toByte())
            payload.size < 65536 -> byteArrayOf(
                0x81.toByte(), 126.toByte(),
                ((payload.size shr 8) and 0xFF).toByte(), (payload.size and 0xFF).toByte()
            )
            else -> return
        }
        out.write(header + payload)
        out.flush()
    }

    private fun readWsTextFrame(inp: InputStream): String? {
        val b1 = inp.read()
        val b2 = inp.read()
        if (b1 == -1 || b2 == -1) return null
        if ((b1 and 0x0F) == 0x08) return null
        val masked = (b2 and 0x80) != 0
        var len = b2 and 0x7F
        if (len == 126) {
            len = ((inp.read() and 0xFF) shl 8) or (inp.read() and 0xFF)
        } else if (len == 127) {
            return null
        }
        val mask = if (masked) ByteArray(4) { inp.read().toByte() } else null
        val data = ByteArray(len)
        var read = 0
        while (read < len) {
            val r = inp.read(data, read, len - read)
            if (r <= 0) return null
            read += r
        }
        if (mask != null) {
            for (i in 0 until len) data[i] = (data[i].toInt() xor mask[i % 4].toInt()).toByte()
        }
        return String(data, Charsets.UTF_8)
    }

    fun stop() {
        running = false
        try { serverSocket?.close() } catch (_: Exception) {}
        try { udpSocket?.close() } catch (_: Exception) {}
        wsOutputs.clear()
        players.clear()
        projectiles.clear()
    }
}
