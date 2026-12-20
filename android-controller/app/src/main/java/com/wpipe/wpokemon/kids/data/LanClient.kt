package com.wpipe.wpokemon.kids.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import com.wpipe.wpokemon.kids.domain.ArenaStateView
import com.wpipe.wpokemon.kids.domain.HeroCatalog
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.NetworkInterface
import java.util.concurrent.TimeUnit

data class DiscoveredHost(
    val hostIp: String,
    val wsPort: Int,
    val hostName: String,
    val players: Int
)

class LanClient(private val context: Context? = null) {
    private val http = OkHttpClient.Builder()
        .connectTimeout(900, TimeUnit.MILLISECONDS)
        .readTimeout(1500, TimeUnit.MILLISECONDS)
        .build()

    private val wsClient = OkHttpClient.Builder()
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .writeTimeout(8, TimeUnit.SECONDS)
        .pingInterval(25, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()

    private fun findWifiNetwork(): android.net.Network? {
        val ctx = context ?: return null
        return try {
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return null
            cm.allNetworks.firstOrNull { net ->
                val caps = cm.getNetworkCapabilities(net)
                caps != null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun wifiBoundHttpClient(hostIp: String): OkHttpClient {
        if (hostIp == "127.0.0.1" || hostIp == "localhost") return http
        val wifiNet = findWifiNetwork() ?: return http
        return try {
            http.newBuilder().socketFactory(wifiNet.socketFactory).build()
        } catch (_: Exception) {
            http
        }
    }

    private fun wifiBoundWsClient(hostIp: String): OkHttpClient {
        if (hostIp == "127.0.0.1" || hostIp == "localhost") return wsClient
        val wifiNet = findWifiNetwork() ?: return wsClient
        return try {
            wsClient.newBuilder().socketFactory(wifiNet.socketFactory).build()
        } catch (_: Exception) {
            wsClient
        }
    }

    private var webSocket: WebSocket? = null
    private var lastMoveSentMs = 0L

    private fun getWifiGatewayIp(): String? {
        val ctx = context ?: return null
        return try {
            val cm = ctx.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            val wifiNet = findWifiNetwork()
            if (cm != null && wifiNet != null) {
                val lp = cm.getLinkProperties(wifiNet)
                val gw = lp?.routes?.firstOrNull { it.isDefaultRoute && it.gateway is java.net.Inet4Address }?.gateway?.hostAddress
                if (!gw.isNullOrBlank() && gw != "0.0.0.0") return gw
            }
            val wm = ctx.applicationContext.getSystemService(Context.WIFI_SERVICE) as? android.net.wifi.WifiManager
            @Suppress("DEPRECATION")
            val ipInt = wm?.dhcpInfo?.gateway ?: 0
            if (ipInt != 0) {
                "${ipInt and 0xff}.${(ipInt shr 8) and 0xff}.${(ipInt shr 16) and 0xff}.${(ipInt shr 24) and 0xff}"
            } else null
        } catch (_: Exception) {
            null
        }
    }

    /**
     * Hybrid LAN discovery:
     * 1) Probes override/Wi-Fi gateway/Hotspot/Docker/emulator candidates via HTTP /health
     * 2) Sends UDP broadcast on :47850 for real Wi-Fi LAN hosts
     */
    suspend fun discoverHost(customIp: String = ""): DiscoveredHost? = withContext(Dispatchers.IO) {
        val candidates = buildList {
            if (customIp.isNotBlank()) add(customIp.trim())
            getWifiGatewayIp()?.let { add(it) }
            add("192.168.43.1") // Android Wi-Fi Hotspot host gateway
            add("192.168.49.1") // Android Wi-Fi Direct gateway
            add("ubuntu-desktop-host")
            add("10.0.2.2")
            add("127.0.0.1")
        }.distinct()

        for (ip in candidates) {
            probeHttpHost(ip, 47851)?.let { return@withContext it }
        }

        // UDP Broadcast discovery for physical Wi-Fi LAN (global + per-interface subnet broadcast)
        try {
            DatagramSocket().use { sock ->
                findWifiNetwork()?.let { net ->
                    try { net.bindSocket(sock) } catch (_: Exception) {}
                }
                sock.broadcast = true
                sock.soTimeout = 1200
                val msg = "WPOKEMON_KIDS_DISCOVER".toByteArray()
                val targets = linkedSetOf(InetAddress.getByName("255.255.255.255"))
                try {
                    NetworkInterface.getNetworkInterfaces()?.toList()?.forEach { iface ->
                        if (iface.isUp && !iface.isLoopback) {
                            iface.interfaceAddresses.forEach { ia ->
                                ia.broadcast?.let { targets.add(it) }
                            }
                        }
                    }
                } catch (_: Exception) {}
                for (addr in targets) {
                    try {
                        sock.send(DatagramPacket(msg, msg.size, addr, 47850))
                    } catch (_: Exception) {}
                }
                val buf = ByteArray(1024)
                val resp = DatagramPacket(buf, buf.size)
                sock.receive(resp)
                val json = JSONObject(String(resp.data, 0, resp.length))
                if (json.optString("type") == "WPOKEMON_KIDS_HOST") {
                    return@withContext DiscoveredHost(
                        hostIp = resp.address.hostAddress ?: "",
                        wsPort = json.optInt("wsPort", 47851),
                        hostName = json.optString("hostName", "Kids Arena"),
                        players = json.optInt("players", 0)
                    )
                }
            }
        } catch (_: Exception) {
        }
        null
    }

    private fun probeHttpHost(host: String, port: Int): DiscoveredHost? {
        return try {
            val req = Request.Builder().url("http://$host:$port/health").get().build()
            wifiBoundHttpClient(host).newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return null
                val body = resp.body?.string() ?: return null
                val json = JSONObject(body)
                if (json.optString("mode") == "kids-arena-host") {
                    DiscoveredHost(
                        hostIp = host,
                        wsPort = port,
                        hostName = json.optString("hostName", "Kids Arena"),
                        players = json.optInt("players", 0)
                    )
                } else null
            }
        } catch (_: Exception) {
            null
        }
    }

    fun connect(
        hostIp: String,
        wsPort: Int = 47851,
        onState: (ArenaStateView) -> Unit,
        onConnected: () -> Unit,
        onDisconnected: (String) -> Unit
    ) {
        disconnect()
        val req = Request.Builder()
            .url("ws://$hostIp:$wsPort/ws?role=android_controller")
            .build()

        webSocket = wifiBoundWsClient(hostIp).newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (webSocket === this@LanClient.webSocket) onConnected()
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                if (webSocket === this@LanClient.webSocket) {
                    try {
                        HeroCatalog.parseArenaState(text)?.let(onState)
                    } catch (_: Exception) {
                    }
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (webSocket === this@LanClient.webSocket) onDisconnected(t.message ?: "Connection lost")
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (webSocket === this@LanClient.webSocket) onDisconnected(reason.ifEmpty { "Disconnected" })
            }
        })
    }

    fun joinArena(playerId: String, playerName: String, specie: String, element: String) {
        val obj = JSONObject()
            .put("type", "JOIN_ARENA")
            .put("clientType", "android_controller")
            .put("playerId", playerId)
            .put("playerName", playerName)
            .put("specie", specie)
            .put("element", element)
        webSocket?.send(obj.toString())
    }

    fun sendMove(playerId: String, dx: Float, dy: Float, force: Boolean = false) {
        val now = System.currentTimeMillis()
        if (!force && now - lastMoveSentMs < 35L) return
        lastMoveSentMs = now
        val obj = JSONObject()
            .put("type", "INPUT_MOVE")
            .put("playerId", playerId)
            .put("dx", dx.toDouble())
            .put("dy", dy.toDouble())
        webSocket?.send(obj.toString())
    }

    fun sendAttack(playerId: String) {
        val obj = JSONObject()
            .put("type", "INPUT_ATTACK")
            .put("playerId", playerId)
        webSocket?.send(obj.toString())
    }

    fun sendUltimate(playerId: String) {
        val obj = JSONObject()
            .put("type", "INPUT_ULTIMATE")
            .put("playerId", playerId)
        webSocket?.send(obj.toString())
    }

    fun sendPing() {
        val obj = JSONObject()
            .put("type", "PING")
            .put("ts", System.currentTimeMillis())
        webSocket?.send(obj.toString())
    }

    fun leaveArena(playerId: String) {
        val obj = JSONObject()
            .put("type", "LEAVE_ARENA")
            .put("playerId", playerId)
        webSocket?.send(obj.toString())
    }

    fun disconnect() {
        webSocket?.close(1000, "bye")
        webSocket = null
    }
}
