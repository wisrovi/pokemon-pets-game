package com.wpipe.wpokemon.kids

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.*
import com.wpipe.wpokemon.kids.data.ArenaHostService
import com.wpipe.wpokemon.kids.data.CollectionStore
import com.wpipe.wpokemon.kids.data.DiscoveredHost
import com.wpipe.wpokemon.kids.data.LanClient
import com.wpipe.wpokemon.kids.data.MobileArenaHost
import com.wpipe.wpokemon.kids.data.MobileBoss
import com.wpipe.wpokemon.kids.data.MobileSnapshot
import com.wpipe.wpokemon.kids.domain.ArenaStateView
import com.wpipe.wpokemon.kids.domain.HeroCatalog
import com.wpipe.wpokemon.kids.ui.ControllerScreen
import com.wpipe.wpokemon.kids.ui.LobbyScreen
import com.wpipe.wpokemon.kids.ui.MobileArenaScreen
import com.wpipe.wpokemon.kids.ui.SplashScreen
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private lateinit var lanClient: LanClient
    private val mobileHost = MobileArenaHost()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lanClient = LanClient(applicationContext)
        val store = CollectionStore(applicationContext)

        // Optional QA intent extras for automated multi-emulator testing
        intent?.getStringExtra("host_ip")?.let { if (it.isNotBlank()) store.hostIpOverride = it }
        intent?.getStringExtra("player_name")?.let { if (it.isNotBlank()) store.playerName = it }
        intent?.getStringExtra("specie")?.let { if (it.isNotBlank()) store.selectedSpecie = it }
        val autoJoin = intent?.getBooleanExtra("auto_join", false) ?: false
        val autoArena = intent?.getBooleanExtra("auto_arena", false) ?: false

        setContent {
            MaterialTheme {
                val scope = rememberCoroutineScope()
                var playerName by remember { mutableStateOf(store.playerName) }
                var selectedSpecie by remember { mutableStateOf(store.selectedSpecie) }
                var hostOverride by remember { mutableStateOf(store.hostIpOverride) }
                var unlockedSpecies by remember { mutableStateOf(store.unlockedSpecies()) }
                var wins by remember { mutableIntStateOf(store.wins) }

                var showSplash by remember { mutableStateOf(!autoJoin && !autoArena) }
                var hostingMobileArena by remember { mutableStateOf(false) }
                var mobileSnapshot by remember {
                    mutableStateOf(
                        MobileSnapshot("pvp", "warm_up", 0, 0, "", "", "", emptyList(), emptyList(), 1160.0, 620.0, MobileBoss(false, "charmander", 640.0, 260.0, 350, 350, false))
                    )
                }
                var discoveredHost by remember { mutableStateOf<DiscoveredHost?>(null) }
                var searchingHost by remember { mutableStateOf(true) }
                var inArena by remember { mutableStateOf(false) }
                var isConnecting by remember { mutableStateOf(false) }
                var manualExit by remember { mutableStateOf(false) }
                var reconnectAttempts by remember { mutableIntStateOf(0) }
                var lastDisconnectReason by remember { mutableStateOf("") }
                var arenaState by remember { mutableStateOf(ArenaStateView()) }
                var lastEndedMatch by remember { mutableIntStateOf(-1) }
                var newlyUnlockedSpecie by remember { mutableStateOf<String?>(null) }

                LaunchedEffect(hostingMobileArena, inArena) {
                    if (hostingMobileArena || inArena) {
                        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    } else {
                        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    }
                }

                fun runDiscovery() {
                    scope.launch {
                        searchingHost = true
                        discoveredHost = lanClient.discoverHost(hostOverride)
                        searchingHost = false
                    }
                }

                fun enterArena() {
                    if (isConnecting) return
                    val host = discoveredHost ?: return
                    val hero = HeroCatalog.findBySpecie(selectedSpecie)
                    isConnecting = true
                    manualExit = false
                    lanClient.connect(
                        hostIp = host.hostIp,
                        wsPort = host.wsPort,
                        onState = { nextState ->
                            runOnUiThread {
                                arenaState = nextState
                                if (nextState.phase == "ended" && nextState.matchNumber != lastEndedMatch) {
                                    lastEndedMatch = nextState.matchNumber
                                    val won = nextState.winnerId == store.playerId
                                    val unlocked = store.recordBattleAndUnlock(won)
                                    unlockedSpecies = store.unlockedSpecies()
                                    wins = store.wins
                                    newlyUnlockedSpecie = unlocked
                                } else if (nextState.phase != "ended") {
                                    newlyUnlockedSpecie = null
                                }
                            }
                        },
                        onConnected = {
                            runOnUiThread {
                                isConnecting = false
                                reconnectAttempts = 0
                                lastDisconnectReason = ""
                                lanClient.joinArena(
                                    playerId = store.playerId,
                                    playerName = playerName.trim().ifBlank { hero.displayName },
                                    specie = hero.specie,
                                    element = hero.element
                                )
                                inArena = true
                            }
                        },
                        onDisconnected = { reason ->
                            android.util.Log.w("wPokemonKids", "WS disconnected: $reason")
                            runOnUiThread {
                                isConnecting = false
                                lastDisconnectReason = reason
                                if (manualExit || !inArena) {
                                    inArena = false
                                } else if (reconnectAttempts < 15) {
                                    reconnectAttempts++
                                    scope.launch {
                                        delay(1000L)
                                        if (!manualExit && inArena) enterArena()
                                    }
                                } else {
                                    reconnectAttempts = 0
                                    inArena = false
                                }
                            }
                        }
                    )
                }

                LaunchedEffect(autoArena) {
                    if (autoArena && !hostingMobileArena) {
                        hostingMobileArena = true
                        ArenaHostService.start(applicationContext)
                        mobileHost.start { snap ->
                            runOnUiThread { mobileSnapshot = snap }
                        }
                    }
                }

                LaunchedEffect(Unit) {
                    while (true) {
                        if (!inArena && !hostingMobileArena) {
                            discoveredHost = lanClient.discoverHost(hostOverride)
                            searchingHost = false
                            if (autoJoin && discoveredHost != null) {
                                enterArena()
                            }
                        } else if (inArena) {
                            lanClient.sendPing()
                        }
                        delay(2500L)
                    }
                }

                if (showSplash) {
                    SplashScreen(onFinished = { showSplash = false })
                } else if (hostingMobileArena) {
                    MobileArenaScreen(
                        snapshot = mobileSnapshot,
                        localIp = mobileHost.localIpAddress(),
                        onToggleMode = { mobileHost.toggleMode() },
                        onStopHost = {
                            mobileHost.stop()
                            ArenaHostService.stop(applicationContext)
                            hostingMobileArena = false
                        },
                        onWakeBoss = { mobileHost.wakeBoss() },
                        onSpawnBot = { mobileHost.spawnBot() },
                        onResetRound = { mobileHost.resetRound() },
                        onToggleAutoAim = { mobileHost.toggleAutoAim() }
                    )
                } else if (!inArena) {
                    LobbyScreen(
                        playerName = playerName,
                        onNameChange = {
                            playerName = it
                            store.playerName = it
                        },
                        selectedSpecie = selectedSpecie,
                        onSelectSpecie = {
                            selectedSpecie = it
                            store.selectedSpecie = it
                        },
                        unlockedSpecies = unlockedSpecies,
                        wins = wins,
                        discoveredHost = discoveredHost,
                        searchingHost = searchingHost,
                        isConnecting = isConnecting,
                        lastError = lastDisconnectReason,
                        hostOverride = hostOverride,
                        onHostOverrideChange = {
                            hostOverride = it
                            store.hostIpOverride = it
                        },
                        onRefreshDiscovery = { runDiscovery() },
                        onEnterArena = { enterArena() },
                        onStartMobileArena = {
                            hostingMobileArena = true
                            ArenaHostService.start(applicationContext)
                            mobileHost.start { snap ->
                                runOnUiThread { mobileSnapshot = snap }
                            }
                        }
                    )
                } else {
                    ControllerScreen(
                        myPlayerId = store.playerId,
                        mySpecie = selectedSpecie,
                        myName = playerName.trim().ifBlank { HeroCatalog.findBySpecie(selectedSpecie).displayName },
                        arenaState = arenaState,
                        newlyUnlockedSpecie = newlyUnlockedSpecie,
                        isReconnecting = reconnectAttempts > 0,
                        onMove = { dx, dy, force -> lanClient.sendMove(store.playerId, dx, dy, force) },
                        onAttack = { lanClient.sendAttack(store.playerId) },
                        onUltimate = { lanClient.sendUltimate(store.playerId) },
                        onExitArena = {
                            manualExit = true
                            reconnectAttempts = 0
                            lanClient.leaveArena(store.playerId)
                            lanClient.disconnect()
                            inArena = false
                        }
                    )
                }
            }
        }
    }

    override fun onDestroy() {
        lanClient.disconnect()
        mobileHost.stop()
        ArenaHostService.stop(applicationContext)
        super.onDestroy()
    }
}
