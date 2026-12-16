import * as THREE from 'three'
import CANNON from 'cannon'

/**
 * 16 Grand-Tour Archways spanning the entire 180m × 180m 7-District Open Park!
 */
const RALLY_GATES = [
    { x: 0,   y: -9,  rotZ: 0,             label: '中央发车门',   zone: '中央发车广场' },
    { x: 0,   y: -23, rotZ: 0,             label: '十字环岛北门', zone: '十字环岛枢纽' },
    { x: 20,  y: -30, rotZ: Math.PI * 0.5, label: '东区大道入口', zone: '东区荣誉殿堂' },
    { x: 42,  y: -30, rotZ: Math.PI * 0.5, label: '多米诺殿堂门', zone: '东区荣誉殿堂' },
    { x: 60,  y: -30, rotZ: Math.PI * 0.5, label: '巨型保龄终端', zone: '东区巨型保龄' },
    { x: 46,  y: -6,  rotZ: 0,             label: '东北环线走廊', zone: '东北景观大道' },
    { x: 46,  y: 24,  rotZ: 0,             label: '东北秘林折返', zone: '北境秘林广场' },
    { x: 18,  y: 38,  rotZ: Math.PI * 0.5, label: '北境林荫大道', zone: '北境秘林广场' },
    { x: 0,   y: 34,  rotZ: 0,             label: '造型工坊拱门', zone: '北境造型工坊' },
    { x: -18, y: 30,  rotZ: Math.PI * 0.5, label: '纪念碑广场门', zone: '西北纪念碑区' },
    { x: -38, y: 34,  rotZ: Math.PI * 0.5, label: '西北峡谷高坡', zone: '西北特技峡谷' },
    { x: -46, y: 12,  rotZ: 0,             label: '西境纵贯高速', zone: '西境环城高速' },
    { x: -38, y: -20, rotZ: Math.PI * 0.5, label: '西南三连砖墙', zone: '西南飞跃公园' },
    { x: -38, y: -52, rotZ: 0,             label: '西南外环连接', zone: '西南海岸走廊' },
    { x: 0,   y: -82, rotZ: 0,             label: '南境灯塔回旋', zone: '南区绕桩赛场' },
    { x: 0,   y: -48, rotZ: 0,             label: '金卡纳北冲刺', zone: '南区绕桩赛场' }
]

/**
 * 10 Precision Gymkhana Cone-Slalom Checkpoints along South Boulevard (0, -40 -> 0, -86 -> 0, -44)
 */
const SLALOM_GATES = [
    { x: 2.3,  y: -43, rotZ: 0.18,  label: '绕桩 1 号右门', zone: '南区绕桩赛场' },
    { x: -2.3, y: -49, rotZ: -0.18, label: '绕桩 2 号左门', zone: '南区绕桩赛场' },
    { x: 2.4,  y: -55, rotZ: 0.18,  label: '绕桩 3 号右门', zone: '南区绕桩赛场' },
    { x: -2.4, y: -61, rotZ: -0.18, label: '绕桩 4 号左门', zone: '南区绕桩赛场' },
    { x: 2.4,  y: -67, rotZ: 0.18,  label: '绕桩 5 号右门', zone: '南区绕桩赛场' },
    { x: -2.4, y: -73, rotZ: -0.18, label: '绕桩 6 号左门', zone: '南区绕桩赛场' },
    { x: 2.3,  y: -79, rotZ: 0.18,  label: '绕桩 7 号右门', zone: '南区绕桩赛场' },
    { x: 0,    y: -87, rotZ: Math.PI * 0.5, label: '南端灯塔掉头弯', zone: '南区绕桩赛场' },
    { x: -2.3, y: -64, rotZ: 0,     label: '返程高速切弯', zone: '南区绕桩赛场' },
    { x: 0,    y: -40, rotZ: 0,     label: '金卡纳冲线门', zone: '南区绕桩赛场' }
]

/**
 * 10 On-Track Turbo Chevron Boost Pads across the 7 Districts
 */
const TURBO_PADS = [
    { x: 0,   y: -18, dirX: 0,  dirY: -1, rotZ: -Math.PI * 0.5 },
    { x: 24,  y: -30, dirX: 1,  dirY: 0,  rotZ: 0 },
    { x: 46,  y: -14, dirX: 0,  dirY: 1,  rotZ: Math.PI * 0.5 },
    { x: 28,  y: 38,  dirX: -1, dirY: 0,  rotZ: Math.PI },
    { x: 0,   y: 16,  dirX: 0,  dirY: 1,  rotZ: Math.PI * 0.5 },
    { x: -26, y: 28,  dirX: -1, dirY: 0,  rotZ: Math.PI },
    { x: -46, y: 4,   dirX: 0,  dirY: -1, rotZ: -Math.PI * 0.5 },
    { x: -24, y: -20, dirX: -1, dirY: 0,  rotZ: Math.PI },
    { x: -24, y: -74, dirX: 1,  dirY: 0,  rotZ: 0 },
    { x: 0,   y: -41, dirX: 0,  dirY: -1, rotZ: -Math.PI * 0.5 }
]

/**
 * 40 Sculpted Golden Matcap Coins distributed across all 7 Districts
 */
const COIN_COORDS = [
    // Central & North Boulevard
    { x: 0, y: -11 }, { x: 0, y: -15 }, { x: 0, y: 11 }, { x: 0, y: 20 }, { x: 0, y: 29 }, { x: 0, y: 38 },
    // Crossroads Roundabout
    { x: 4.6, y: -28 }, { x: 4.6, y: -32 }, { x: -4.6, y: -32 }, { x: -4.6, y: -28 },
    // East Distinction Plaza & Mega-Bowling
    { x: 15, y: -30 }, { x: 30, y: -30 }, { x: 38, y: -25 }, { x: 38, y: -35 }, { x: 52, y: -30 }, { x: 63, y: -26 },
    // North-East Scenic Loop & Woods
    { x: 46, y: -2 }, { x: 46, y: 12 }, { x: 46, y: 28 }, { x: 34, y: 38 }, { x: 16, y: 38 }, { x: 9, y: 42 },
    // North-West Monument & 2nd Playground
    { x: -10, y: 34 }, { x: -18, y: 24 }, { x: -30, y: 34 }, { x: -42, y: 38 }, { x: -52, y: 28 }, { x: -46, y: 16 },
    // West Highway & South-West Playground
    { x: -46, y: -4 }, { x: -24, y: -20 }, { x: -34, y: -20 }, { x: -46, y: -26 }, { x: -32, y: -30 }, { x: -38, y: -46 },
    // South-West Ring & South Gymkhana Promenade
    { x: -30, y: -74 }, { x: -14, y: -74 }, { x: 0, y: -52 }, { x: 0, y: -64 }, { x: 0, y: -76 }, { x: 0, y: -86 }
]

const MODE_CONFIGS = {
    rally: {
        id: 'rally',
        label: '环城拉力',
        duration: 120,
        hint: '按 W / 方向键穿越 16 座白框拱门，环游七大街区 (+5s/门)',
        spawn: { x: 0, y: 0, z: 2.0, angle: -Math.PI * 0.5 }
    },
    slalom: {
        id: 'slalom',
        label: '桩桶绕桩',
        duration: 75,
        hint: '精准穿过南区 10 道金卡纳绕桩门，撞倒路锥将扣减 -1.5s',
        spawn: { x: 0, y: -36, z: 2.0, angle: -Math.PI * 0.5 }
    },
    derby: {
        id: 'derby',
        label: '狂暴拆迁',
        duration: 75,
        hint: '撞碎全图积木墙、多米诺奖牌与 35 支保龄球瓶 (皮卡按 B 发射巨球)',
        spawn: { x: 12, y: -30, z: 2.0, angle: 0 }
    },
    roam: {
        id: 'roam',
        label: '寻宝漫游',
        duration: 0,
        hint: '无时限自由探索七大街区：收集 8 枚隐藏彩蛋、40 金币与车顶头饰',
        spawn: { x: 0, y: 0, z: 2.0, angle: -Math.PI * 0.5 }
    }
}

const BEST_SCORE_PREFIX = 'folio2019_best_v3_'

export default class StuntGame
{
    constructor(_options)
    {
        this.time = _options.time
        this.camera = _options.camera
        this.resources = _options.resources
        this.materials = _options.materials
        this.shadows = _options.shadows
        this.objects = _options.objects
        this.walls = _options.walls
        this.tiles = _options.tiles
        this.areas = _options.areas
        this.sounds = _options.sounds
        this.physics = _options.physics
        this.controls = _options.controls
        this.sections = _options.sections
        this.car = _options.car
        this.easterEggs = _options.easterEggs

        this.container = new THREE.Object3D()

        this.mode = 'rally'    // 'rally' | 'slalom' | 'derby' | 'roam'
        this.state = 'waiting' // 'waiting' | 'ready' | 'playing' | 'finished'
        this.timeLeft = MODE_CONFIGS.rally.duration
        this.score = 0
        this.combo = 1
        this.maxCombo = 1
        this.comboTimer = 0
        this.lap = 1

        this.gatesPassed = 0
        this.currentGateIndex = 0
        this.coinsCollected = 0
        this.eggsCollected = 0
        this.totalEggs = 8
        this.pinsKnocked = 0
        this.totalPins = 35
        this.conesHit = 0
        this.bricksSmashed = 0
        this.pendingBrickCount = 0
        this.brickPopupCooldown = 0
        this.airTime = 0
        this.wasAirborne = false
        this.westStrikeAwarded = false
        this.nwStrikeAwarded = false
        this.eastStrikeAwarded = false

        this.particles = []
        this.extraWalls = []
        this.extraResetables = []
        this.coneObjects = []
        this.hitConeSet = new Set()
        this.eastPins = null

        this.knockedPinSet = new Set()
        this.smashedBrickSet = new Set()
        this.turboCooldowns = new Map()
        this.audioCtx = null

        this.tuneCarPhysics()
        this.bindDom()
        this.buildExpandedWorldDistricts()
        this.buildGaragePad()
        this.buildSculptedGates()
        this.buildSlalomMarkers()
        this.buildTurboPads()
        this.buildSculptedCoins()
        this.bindEasterEggCallbacks()
        this.bindEvents()
        this.refreshModeVisuals()
        this.updateHud()
    }

    getBestScore(mode = this.mode)
    {
        try { return Number(window.localStorage.getItem(BEST_SCORE_PREFIX + mode) || 0) }
        catch(_e) { return 0 }
    }

    saveBestScore(mode, val)
    {
        try { window.localStorage.setItem(BEST_SCORE_PREFIX + mode, String(val)) }
        catch(_e) {}
    }

    tuneCarPhysics()
    {
        if(!this.physics || !this.physics.car || !this.physics.car.options) return
        const opt = this.physics.car.options
        opt.controlsAcceleratinMaxSpeed = 0.074 * 3 / 17
        opt.controlsAcceleratinMaxSpeedBoost = 0.136 * 3 / 17
        opt.controlsAcceleratingSpeed = 2.6 * 4 * 2
        opt.controlsAcceleratingSpeedBoost = 4.3 * 4 * 2
        opt.controlsSteeringMax = Math.PI * 0.185
    }

    bindDom()
    {
        this.$hud = document.getElementById('stunt-hud')
        this.$timer = document.getElementById('stunt-timer')
        this.$timerLabel = document.getElementById('stunt-timer-label')
        this.$score = document.getElementById('stunt-score')
        this.$combo = document.getElementById('stunt-combo')
        this.$cpCount = document.getElementById('stunt-cp')
        this.$cpLabel = document.getElementById('stunt-cp-label')
        this.$starCount = document.getElementById('stunt-stars')
        this.$pinCount = document.getElementById('stunt-pins')
        this.$brickCount = document.getElementById('stunt-bricks')
        this.$eggCount = document.getElementById('stunt-eggs')
        this.$compass = document.getElementById('stunt-compass')
        this.$compassArrow = document.getElementById('stunt-compass-arrow')
        this.$compassText = document.getElementById('stunt-compass-text')
        this.$zoneName = document.getElementById('stunt-zone-name')
        this.$speed = document.getElementById('stunt-speed')
        this.$boostBar = document.getElementById('stunt-boost-bar')
        this.$worldPopups = document.getElementById('stunt-world-popups')
        this.$radar = document.getElementById('stunt-radar')
        this.$radarCtx = this.$radar ? this.$radar.getContext('2d') : null
        this.$modeBtns = Array.from(document.querySelectorAll('[data-stunt-mode]'))
        this.$vehicleBtn = document.getElementById('stunt-vehicle-btn')
        this.$vehicleLabel = document.getElementById('stunt-vehicle-label')
        this.$wigBtn = document.getElementById('stunt-wig-btn')
        this.$restartBtn = document.getElementById('stunt-restart-btn')
        this.$resultModal = document.getElementById('stunt-result')
        this.$resultRank = document.getElementById('stunt-result-rank')
        this.$resultTitle = document.getElementById('stunt-result-title')
        this.$resultScore = document.getElementById('stunt-result-score')
        this.$resultBest = document.getElementById('stunt-result-best')
        this.$resultStats = document.getElementById('stunt-result-stats')
        this.$resultRetry = document.getElementById('stunt-result-retry')
        this.$resultRoam = document.getElementById('stunt-result-roam')
        this.$startHint = document.getElementById('stunt-start-hint')
        this.$startHintText = document.getElementById('stunt-start-hint-text')
    }

    activate()
    {
        this.state = 'ready'
        if(this.$hud) this.$hud.classList.add('is-visible')
        if(this.$startHint) this.$startHint.classList.add('is-visible')
        this.updateHud()
    }

    playTone(freqs, duration = 0.14, type = 'triangle', gainPeak = 0.075)
    {
        try
        {
            const AudioCtx = window.AudioContext || window.webkitAudioContext
            if(!AudioCtx) return
            if(!this.audioCtx) this.audioCtx = new AudioCtx()
            if(this.audioCtx.state === 'suspended') this.audioCtx.resume()

            const now = this.audioCtx.currentTime
            freqs.forEach((f, idx) =>
            {
                const osc = this.audioCtx.createOscillator()
                const gain = this.audioCtx.createGain()
                osc.type = type
                osc.frequency.setValueAtTime(f, now + idx * 0.052)
                gain.gain.setValueAtTime(0.0001, now + idx * 0.052)
                gain.gain.linearRampToValueAtTime(gainPeak, now + idx * 0.052 + 0.012)
                gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.052 + duration)
                osc.connect(gain)
                gain.connect(this.audioCtx.destination)
                osc.start(now + idx * 0.052)
                osc.stop(now + idx * 0.052 + duration + 0.02)
            })
        }
        catch(_e) {}
    }

    /**
     * Build the 3.5× Larger 7-District Open Park using all native Bruno Simon 3D GLBs & paved road networks!
     */
    buildExpandedWorldDistricts()
    {
        if(!this.resources || !this.objects || !this.walls || !this.tiles) return

        const brickOptions = {
            base: this.resources.items.brickBase.scene,
            collision: this.resources.items.brickCollision.scene,
            offset: new THREE.Vector3(0, 0, 0.1),
            rotation: new THREE.Euler(0, 0, 0),
            duplicated: true,
            shadow: { sizeX: 1.2, sizeY: 1.8, offsetZ: -0.15, alpha: 0.35 },
            mass: 0.45,
            soundName: 'brick'
        }
        const brickAcrossRoad = {
            ...brickOptions,
            rotation: new THREE.Euler(0, 0, Math.PI * 0.5)
        }

        // --- PAVED ROAD NETWORK CONNECTING ALL 7 DISTRICTS (360° Ring + Central Cross) ---
        const roadSegments = [
            // North Boulevard: Spawn (0, 7) -> North Wig Studio (0, 40)
            { start: new THREE.Vector2(0, 7.5),   delta: new THREE.Vector2(0, 31) },
            // North-East Avenue: (4, 38) -> (44, 38) -> South to East Plaza (46, -24)
            { start: new THREE.Vector2(4, 38),    delta: new THREE.Vector2(40, 0) },
            { start: new THREE.Vector2(46, 35),   delta: new THREE.Vector2(0, -56) },
            // East Grand Avenue: Crossroads East (21, -30) -> Mega-Bowling (62, -30)
            { start: new THREE.Vector2(21, -30),  delta: new THREE.Vector2(40, 0) },
            // North-West Avenue: ( -4, 36) -> (-36, 34) + West Highway (-46, 20) -> (-46, -18)
            { start: new THREE.Vector2(-4, 35),   delta: new THREE.Vector2(-32, 0) },
            { start: new THREE.Vector2(-46, 20),  delta: new THREE.Vector2(0, -36) },
            // South-West Coastal Ring: (-38, -44) -> (-38, -74) -> (-4, -74)
            { start: new THREE.Vector2(-38, -44), delta: new THREE.Vector2(0, -28) },
            { start: new THREE.Vector2(-35, -74), delta: new THREE.Vector2(30, 0) },
            // South Gymkhana Boulevard: (0, -35.5) -> (0, -88)
            { start: new THREE.Vector2(0, -35.5), delta: new THREE.Vector2(0, -52) }
        ]
        for(const seg of roadSegments)
        {
            this.tiles.add(seg)
        }

        // --- DISTRICT 1: Starter Smash Wall at (0, -14.5) ---
        this.extraWalls.push(
            this.walls.add({
                object: brickAcrossRoad,
                shape: {
                    type: 'brick',
                    equilibrateLastLine: true,
                    widthCount: 4,
                    heightCount: 3,
                    position: new THREE.Vector3(0, -14.5, 0),
                    offsetWidth: new THREE.Vector3(1.05, 0, 0),
                    offsetHeight: new THREE.Vector3(0, 0, 0.45),
                    randomOffset: new THREE.Vector3(0, 0, 0),
                    randomRotation: new THREE.Vector3(0, 0, 0.2)
                }
            })
        )

        // --- DISTRICT 5 (NORTH): Secret Woods & Information Park Plaza (16, 40) ---
        if(this.resources.items.informationStaticBase)
        {
            this.objects.add({
                base: this.resources.items.informationStaticBase.scene,
                collision: this.resources.items.informationStaticCollision.scene,
                floorShadowTexture: this.resources.items.informationStaticFloorShadowTexture,
                offset: new THREE.Vector3(18, 42, 0),
                mass: 0
            })
        }
        if(this.resources.items.informationBaguetteBase)
        {
            const bagA = this.objects.add({
                base: this.resources.items.informationBaguetteBase.scene,
                collision: this.resources.items.informationBaguetteCollision.scene,
                offset: new THREE.Vector3(12, 38, 0.2),
                rotation: new THREE.Euler(0, 0, 0.4),
                duplicated: true,
                shadow: { sizeX: 2.0, sizeY: 0.8, offsetZ: -0.15, alpha: 0.35 },
                mass: 0.7,
                soundName: 'woodHit'
            })
            this.extraResetables.push(bagA)
        }

        // --- DISTRICT 4 (NORTH-WEST): Distinction C Monument Plaza (-18, 26) + Giant Trophy ---
        if(this.resources.items.distinctionCStaticBase)
        {
            this.objects.add({
                base: this.resources.items.distinctionCStaticBase.scene,
                collision: this.resources.items.distinctionCStaticCollision.scene,
                floorShadowTexture: this.resources.items.distinctionCStaticFloorShadowTexture,
                offset: new THREE.Vector3(-18, 26, 0),
                mass: 0
            })
        }
        if(this.resources.items.awwwardsTrophyBase)
        {
            const nwTrophy = this.objects.add({
                base: this.resources.items.awwwardsTrophyBase.scene,
                collision: this.resources.items.awwwardsTrophyCollision.scene,
                offset: new THREE.Vector3(-18, 21, 0),
                rotation: new THREE.Euler(0, 0, 0),
                duplicated: true,
                shadow: { sizeX: 2, sizeY: 2, offsetZ: -0.4, alpha: 0.45 },
                mass: 3.5,
                soundName: 'woodHit'
            })
            this.extraResetables.push(nwTrophy)
        }
        // CSSDA Domino Wall in North-West Plaza
        if(this.resources.items.projectsDistinctionsCSSDABase)
        {
            this.extraWalls.push(
                this.walls.add({
                    object: {
                        base: this.resources.items.projectsDistinctionsCSSDABase.scene,
                        collision: this.resources.items.projectsDistinctionsCSSDACollision.scene,
                        offset: new THREE.Vector3(0, 0, 0.1),
                        rotation: new THREE.Euler(0, 0, 0),
                        duplicated: true,
                        shadow: { sizeX: 1.2, sizeY: 1.8, offsetZ: -0.15, alpha: 0.35 },
                        mass: 0.5,
                        soundName: 'brick'
                    },
                    shape: {
                        type: 'brick',
                        widthCount: 5,
                        heightCount: 5,
                        position: new THREE.Vector3(-18, 32, 0),
                        offsetWidth: new THREE.Vector3(1.35, 0, 0),
                        offsetHeight: new THREE.Vector3(0, 0, 0.55),
                        randomOffset: new THREE.Vector3(0, 0, 0),
                        randomRotation: new THREE.Vector3(0, 0, 0.25)
                    }
                })
            )
        }

        // --- DISTRICT 6 (EAST): Distinction B Hall of Fame (40, -30) + Domino Walls + 15-Pin Mega-Bowling (63, -30) ---
        if(this.resources.items.distinctionBStaticBase)
        {
            this.objects.add({
                base: this.resources.items.distinctionBStaticBase.scene,
                collision: this.resources.items.distinctionBStaticCollision.scene,
                floorShadowTexture: this.resources.items.distinctionBStaticFloorShadowTexture,
                offset: new THREE.Vector3(38, -30, 0),
                mass: 0
            })
        }
        if(this.resources.items.projectsDistinctionsAwwwardsBase)
        {
            this.extraWalls.push(
                this.walls.add({
                    object: {
                        base: this.resources.items.projectsDistinctionsAwwwardsBase.scene,
                        collision: this.resources.items.projectsDistinctionsAwwwardsCollision.scene,
                        offset: new THREE.Vector3(0, 0, 0.1),
                        rotation: new THREE.Euler(0, 0, Math.PI * 0.5),
                        duplicated: true,
                        shadow: { sizeX: 1.2, sizeY: 1.8, offsetZ: -0.15, alpha: 0.35 },
                        mass: 0.5,
                        soundName: 'brick'
                    },
                    shape: {
                        type: 'brick',
                        widthCount: 5,
                        heightCount: 5,
                        position: new THREE.Vector3(38, -22, 0),
                        offsetWidth: new THREE.Vector3(1.3, 0, 0),
                        offsetHeight: new THREE.Vector3(0, 0, 0.58),
                        randomOffset: new THREE.Vector3(0, 0, 0),
                        randomRotation: new THREE.Vector3(0, 0, 0.25)
                    }
                })
            )
        }
        if(this.resources.items.projectsDistinctionsFWABase)
        {
            this.extraWalls.push(
                this.walls.add({
                    object: {
                        base: this.resources.items.projectsDistinctionsFWABase.scene,
                        collision: this.resources.items.projectsDistinctionsFWACollision.scene,
                        offset: new THREE.Vector3(0, 0, 0.1),
                        rotation: new THREE.Euler(0, 0, Math.PI * 0.5),
                        duplicated: true,
                        shadow: { sizeX: 1.2, sizeY: 1.8, offsetZ: -0.15, alpha: 0.35 },
                        mass: 0.5,
                        soundName: 'brick'
                    },
                    shape: {
                        type: 'brick',
                        widthCount: 4,
                        heightCount: 6,
                        position: new THREE.Vector3(38, -38, 0),
                        offsetWidth: new THREE.Vector3(1.65, 0, 0),
                        offsetHeight: new THREE.Vector3(0, 0, 0.46),
                        randomOffset: new THREE.Vector3(0, 0, 0),
                        randomRotation: new THREE.Vector3(0, 0, 0.25)
                    }
                })
            )
        }

        // East 15-Pin Mega-Bowling at (63, -30)
        this.eastPins = this.walls.add({
            object: {
                base: this.resources.items.bowlingPinBase.scene,
                collision: this.resources.items.bowlingPinCollision.scene,
                offset: new THREE.Vector3(0, 0, 0.1),
                rotation: new THREE.Euler(0, 0, 0),
                duplicated: true,
                shadow: { sizeX: 1.4, sizeY: 1.4, offsetZ: -0.15, alpha: 0.35 },
                mass: 0.1,
                soundName: 'bowlingPin'
            },
            shape: {
                type: 'triangle',
                widthCount: 5,
                position: new THREE.Vector3(63, -30, 0),
                offsetWidth: new THREE.Vector3(0, 1.04, 0),
                offsetHeight: new THREE.Vector3(-0.7, 0, 0),
                randomOffset: new THREE.Vector3(0, 0, 0),
                randomRotation: new THREE.Vector3(0, 0, 0)
            }
        })

        for(const by of [-29.0, -31.0])
        {
            const ball = this.objects.add({
                base: this.resources.items.bowlingBallBase.scene,
                collision: this.resources.items.bowlingBallCollision.scene,
                offset: new THREE.Vector3(53.5, by, 0),
                rotation: new THREE.Euler(Math.PI * 0.5, 0, 0),
                duplicated: true,
                shadow: { sizeX: 1.5, sizeY: 1.5, offsetZ: -0.15, alpha: 0.35 },
                mass: 1.0,
                soundName: 'bowlingBall'
            })
            this.extraResetables.push(ball)
        }

        // --- DISTRICT 7 (SOUTH): Distinction A Chicane + 20 Physical Cone Gymkhana Course (0, -40 -> 0, -88) ---
        if(this.resources.items.distinctionAStaticBase)
        {
            this.objects.add({
                base: this.resources.items.distinctionAStaticBase.scene,
                collision: this.resources.items.distinctionAStaticCollision.scene,
                floorShadowTexture: this.resources.items.distinctionAStaticFloorShadowTexture,
                offset: new THREE.Vector3(10, -62, 0),
                mass: 0
            })
        }

        if(this.resources.items.coneBase && this.resources.items.coneCollision)
        {
            const coneCoords = [
                // Center slalom spine cones + outer lane boundary cones
                [0, -43], [4.6, -43],
                [0, -49], [-4.6, -49],
                [0, -55], [4.7, -55],
                [0, -61], [-4.7, -61],
                [0, -67], [4.7, -67],
                [0, -73], [-4.7, -73],
                [0, -79], [4.6, -79],
                // Turnaround hairpin cones around (0, -87)
                [-3.6, -85], [3.6, -85], [-4.4, -89], [0, -90.5], [4.4, -89], [0, -85]
            ]
            coneCoords.forEach(([cx, cy], idx) =>
            {
                const coneObj = this.objects.add({
                    base: this.resources.items.coneBase.scene,
                    collision: this.resources.items.coneCollision.scene,
                    offset: new THREE.Vector3(cx, cy, 0),
                    rotation: new THREE.Euler(0, 0, 0),
                    duplicated: true,
                    shadow: { sizeX: 1.6, sizeY: 1.6, offsetZ: -0.35, alpha: 0.42 },
                    mass: 0.55,
                    soundName: 'woodHit'
                })
                this.coneObjects.push({ idx, obj: coneObj })
                this.extraResetables.push(coneObj)
            })
        }

        // South Turnaround Webby Trophy & Bouncing Lemons
        if(this.resources.items.webbyTrophyBase)
        {
            const trophy = this.objects.add({
                base: this.resources.items.webbyTrophyBase.scene,
                collision: this.resources.items.webbyTrophyCollision.scene,
                offset: new THREE.Vector3(0, -92.5, 0),
                rotation: new THREE.Euler(0, 0, 0),
                duplicated: true,
                shadow: { sizeX: 1.8, sizeY: 1.8, offsetZ: -0.15, alpha: 0.4 },
                mass: 0.9,
                soundName: 'horn'
            })
            this.extraResetables.push(trophy)
        }

        const lemonSpots = [
            new THREE.Vector3(-6.2, -55, 0.2),
            new THREE.Vector3(6.2, -67, 0.2),
            new THREE.Vector3(-22, -74, 0.2),
            new THREE.Vector3(46, 18, 0.2)
        ]
        lemonSpots.forEach((lp, idx) =>
        {
            const lem = this.objects.add({
                base: this.resources.items.lemonBase.scene,
                collision: this.resources.items.lemonCollision.scene,
                offset: lp,
                rotation: new THREE.Euler(0, 0, idx * 0.8),
                duplicated: true,
                shadow: { sizeX: 1.3, sizeY: 1.3, offsetZ: -0.15, alpha: 0.35 },
                mass: 0.4,
                soundName: 'brick'
            })
            this.extraResetables.push(lem)
        })

        // Count total bowling pins across SW Playground (10) + NW Playground (10) + East Mega-Bowling (15) = 35!
        const swCount = (this.sections?.playground?.bowling) ? this.sections.playground.bowling.pins.items.length : 10
        const nwCount = (this.sections?.northWestPlayground?.bowling) ? this.sections.northWestPlayground.bowling.pins.items.length : 10
        const eastCount = this.eastPins ? this.eastPins.items.length : 15
        this.totalPins = swCount + nwCount + eastCount
    }

    /**
     * Native Bruno-Simon 3D White-Border Floor Area Pad at (10, -7) for instant Jeep <-> CyberTruck swap!
     */
    buildGaragePad()
    {
        if(!this.areas || !this.car) return

        this.garageArea = this.areas.add({
            position: new THREE.Vector2(10, -7),
            halfExtents: new THREE.Vector2(2.4, 2.0)
        })
        this.garageArea.on('interact', () =>
        {
            this.toggleVehicle()
        })

        // Place a clean 3D display pedestal next to Garage Pad
        const ringGeo = new THREE.BoxGeometry(0.45, 0.45, 0.85)
        const matWhite = this.materials.items.white
        const matOrange = this.materials.items.orange
        for(const [px, py] of [[7.3, -4.8], [12.7, -4.8], [7.3, -9.2], [12.7, -9.2]])
        {
            const post = new THREE.Mesh(ringGeo, px > 10 ? matOrange : matWhite)
            post.position.set(px, py, 0.42)
            this.container.add(post)
        }
    }

    toggleVehicle()
    {
        if(!this.car || typeof this.car.swapVehicle !== 'function') return
        const isCyber = this.car.swapVehicle()
        const cp = this.physics.car.chassis.body.position
        this.spawnBurst(cp.x, cp.y, 1.3, isCyber ? 'metal' : 'orange')
        this.playTone(isCyber ? [392, 523, 784] : [523, 659, 784], 0.14, 'triangle', 0.08)
        this.spawnWorldPopup(
            cp.x, cp.y, 2.3,
            isCyber ? '已切换：赛博皮卡 (按 B 发射保龄巨球)' : '已切换：经典越野吉普'
        )
        this.updateHud()
    }

    bindEasterEggCallbacks()
    {
        if(!this.easterEggs) return

        if(this.easterEggs.eggs && this.easterEggs.eggs.items)
        {
            this.totalEggs = this.easterEggs.eggs.items.length
        }

        this.easterEggs.onEggCollected = (egg) =>
        {
            this.eggsCollected += 1
            const p = egg.object.collision.body.position
            this.spawnBurst(p.x, p.y, 1.2, 'emeraldGreen')
            this.playTone([587, 784, 1046, 1318], 0.18, 'triangle', 0.085)
            this.addScore(600, `发现彩蛋 ${this.eggsCollected}/${this.totalEggs} · ${egg.name}`, true, p)
        }

        this.easterEggs.onWigChanged = () =>
        {
            const cp = this.physics.car.chassis.body.position
            this.spawnBurst(cp.x, cp.y, 1.6, 'purple')
            this.playTone([523, 698, 880], 0.13, 'sine', 0.075)
            this.addScore(150, '车顶造型焕新', false, cp)
        }
    }

    /**
     * Sculpted Minimalist Bruno-Simon White & Warm-Orange Racing Archways
     */
    buildSculptedGates()
    {
        this.gateItems = []

        const matWhite = this.materials.items.white
        const matOrange = this.materials.items.orange
        const matYellow = this.materials.items.yellow
        const matEmerald = this.materials.items.emeraldGreen
        const matMetal = this.materials.items.metal

        const plinthGeo = new THREE.BoxGeometry(0.82, 0.82, 0.45)
        const pillarSegGeo = new THREE.CylinderGeometry(0.26, 0.3, 1.25, 14)
        pillarSegGeo.rotateX(Math.PI * 0.5)
        const crossbarGeo = new THREE.BoxGeometry(6.8, 0.46, 0.5)
        const stripeGeo = new THREE.BoxGeometry(1.05, 0.52, 0.54)
        const crownGeo = new THREE.OctahedronGeometry(0.62, 0)

        RALLY_GATES.forEach((g, index) =>
        {
            const root = new THREE.Group()
            root.position.set(g.x, g.y, 0)
            root.rotation.z = g.rotZ

            const dynamicMeshes = []
            for(const side of [-3.1, 3.1])
            {
                const plinth = new THREE.Mesh(plinthGeo, matWhite)
                plinth.position.set(side, 0, 0.22)
                root.add(plinth)

                for(let seg = 0; seg < 3; seg++)
                {
                    const m = new THREE.Mesh(pillarSegGeo, seg % 2 === 0 ? matOrange : matWhite)
                    m.position.set(side, 0, 0.85 + seg * 1.22)
                    root.add(m)
                    if(seg % 2 === 0) dynamicMeshes.push(m)
                }
            }

            const bar = new THREE.Mesh(crossbarGeo, matWhite)
            bar.position.set(0, 0, 4.32)
            root.add(bar)

            for(const sx of [-2.1, 0, 2.1])
            {
                const st = new THREE.Mesh(stripeGeo, matEmerald)
                st.position.set(sx, 0, 4.32)
                root.add(st)
                dynamicMeshes.push(st)
            }

            const crown = new THREE.Mesh(crownGeo, matYellow)
            crown.position.set(0, 0, 5.45)
            root.add(crown)

            this.container.add(root)
            this.gateItems.push({
                index,
                data: g,
                root,
                crown,
                dynamicMeshes,
                matEmerald,
                matYellow,
                matMetal,
                matOrange,
                matWhite
            })
        })
    }

    /**
     * Minimalist White/Emerald Ground Beacon Rings for Slalom Mode
     */
    buildSlalomMarkers()
    {
        this.slalomItems = []
        const matWhite = this.materials.items.white
        const matEmerald = this.materials.items.emeraldGreen
        const matYellow = this.materials.items.yellow

        const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 1.6, 12)
        postGeo.rotateX(Math.PI * 0.5)
        const beaconGeo = new THREE.OctahedronGeometry(0.42, 0)

        SLALOM_GATES.forEach((sg, index) =>
        {
            const root = new THREE.Group()
            root.position.set(sg.x, sg.y, 0)
            root.rotation.z = sg.rotZ

            const leftPost = new THREE.Mesh(postGeo, matWhite)
            leftPost.position.set(-1.85, 0, 0.8)
            const rightPost = new THREE.Mesh(postGeo, matWhite)
            rightPost.position.set(1.85, 0, 0.8)

            const beacon = new THREE.Mesh(beaconGeo, matYellow)
            beacon.position.set(0, 0, 2.15)

            root.add(leftPost, rightPost, beacon)
            root.visible = false
            this.container.add(root)

            this.slalomItems.push({
                index,
                data: sg,
                root,
                leftPost,
                rightPost,
                beacon,
                matWhite,
                matEmerald,
                matYellow
            })
        })
    }

    getActiveGateList()
    {
        return this.mode === 'slalom' ? this.slalomItems : this.gateItems
    }

    refreshModeVisuals()
    {
        const isSlalom = this.mode === 'slalom'
        const showRally = this.mode === 'rally' || this.mode === 'roam' || this.mode === 'derby'

        // Rally Archways
        const nextRally = (this.currentGateIndex + 1) % this.gateItems.length
        this.gateItems.forEach((item, idx) =>
        {
            item.root.visible = showRally
            if(this.mode === 'rally' && idx === this.currentGateIndex)
            {
                item.crown.visible = true
                item.dynamicMeshes.forEach((m) => { m.material = item.matEmerald })
            }
            else if(this.mode === 'rally' && idx === nextRally)
            {
                item.crown.visible = false
                item.dynamicMeshes.forEach((m) => { m.material = item.matOrange })
            }
            else
            {
                item.crown.visible = false
                item.dynamicMeshes.forEach((m) => { m.material = item.matMetal })
            }
        })

        // Slalom Markers
        const nextSlalom = (this.currentGateIndex + 1) % this.slalomItems.length
        this.slalomItems.forEach((item, idx) =>
        {
            item.root.visible = isSlalom
            if(!isSlalom) return
            if(idx === this.currentGateIndex)
            {
                item.beacon.visible = true
                item.leftPost.material = item.matEmerald
                item.rightPost.material = item.matEmerald
            }
            else if(idx === nextSlalom)
            {
                item.beacon.visible = false
                item.leftPost.material = item.matYellow
                item.rightPost.material = item.matYellow
            }
            else
            {
                item.beacon.visible = false
                item.leftPost.material = item.matWhite
                item.rightPost.material = item.matWhite
            }
        })
    }

    buildTurboPads()
    {
        this.turboItems = []
        const matOrange = this.materials.items.orange
        const matYellow = this.materials.items.yellow
        const matWhite = this.materials.items.white

        const baseGeo = new THREE.BoxGeometry(3.2, 2.4, 0.08)
        const barGeo = new THREE.BoxGeometry(0.28, 1.02, 0.14)

        TURBO_PADS.forEach((tp, idx) =>
        {
            const group = new THREE.Group()
            group.position.set(tp.x, tp.y, 0.04)
            group.rotation.z = tp.rotZ

            const plate = new THREE.Mesh(baseGeo, matOrange)
            group.add(plate)

            const chevrons = []
            for(let c = -1; c <= 1; c++)
            {
                const chev = new THREE.Group()
                chev.position.set(c * 0.88, 0, 0.05)

                const leftArm = new THREE.Mesh(barGeo, c === 0 ? matWhite : matYellow)
                leftArm.position.set(0, 0.34, 0)
                leftArm.rotation.z = -0.58

                const rightArm = new THREE.Mesh(barGeo, c === 0 ? matWhite : matYellow)
                rightArm.position.set(0, -0.34, 0)
                rightArm.rotation.z = 0.58

                chev.add(leftArm, rightArm)
                group.add(chev)
                chevrons.push({ leftArm, rightArm })
            }

            this.container.add(group)
            this.turboItems.push({ idx, data: tp, group, chevrons, matYellow, matWhite })
        })
    }

    buildSculptedCoins()
    {
        this.coinItems = []
        const matYellow = this.materials.items.yellow
        const matWhite = this.materials.items.white

        const discGeo = new THREE.CylinderGeometry(0.66, 0.66, 0.22, 18)
        discGeo.rotateZ(Math.PI * 0.5)
        const gemGeo = new THREE.OctahedronGeometry(0.32, 0)

        COIN_COORDS.forEach((pos) =>
        {
            const anchor = new THREE.Object3D()
            anchor.position.set(pos.x, pos.y, 1.05)

            const disc = new THREE.Mesh(discGeo, matYellow)
            const core = new THREE.Mesh(gemGeo, matWhite)
            core.scale.set(1.25, 0.9, 1.25)
            disc.add(core)
            anchor.add(disc)

            let shadow = null
            if(this.shadows)
            {
                shadow = this.shadows.add(anchor, { sizeX: 1.2, sizeY: 1.2, offsetZ: -0.75, alpha: 0.38 })
            }

            this.container.add(anchor)
            this.coinItems.push({
                pos,
                anchor,
                disc,
                shadow,
                collected: false
            })
        })
    }

    spawnBurst(x, y, z, matKey = 'yellow')
    {
        const mat = (this.materials && this.materials.items[matKey]) || this.materials.items.white
        const geo = new THREE.BoxGeometry(0.3, 0.3, 0.3)
        for(let i = 0; i < 8; i++)
        {
            const mesh = new THREE.Mesh(geo, mat)
            mesh.position.set(x, y, z)
            const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.35
            const speed = 3.0 + Math.random() * 4.0
            this.container.add(mesh)
            this.particles.push({
                mesh,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                vz: 3.8 + Math.random() * 4.2,
                life: 0.58
            })
        }
    }

    spawnWorldPopup(worldX, worldY, worldZ, text, isPenalty = false)
    {
        if(!this.$worldPopups || !this.camera) return
        const p = new THREE.Vector3(worldX, worldY, worldZ).project(this.camera.instance)
        const sx = (p.x * 0.5 + 0.5) * window.innerWidth
        const sy = (-p.y * 0.5 + 0.5) * window.innerHeight

        const el = document.createElement('div')
        el.className = isPenalty ? 'folio-popup folio-popup--penalty' : 'folio-popup'
        el.style.left = `${Math.max(90, Math.min(window.innerWidth - 90, sx))}px`
        el.style.top = `${Math.max(76, Math.min(window.innerHeight - 96, sy))}px`
        el.textContent = text
        this.$worldPopups.appendChild(el)
        window.setTimeout(() => el.remove(), 1100)
    }

    addScore(basePoints, popupText = null, bumpCombo = true, worldPos = null)
    {
        if(this.state === 'finished') return
        const gained = Math.round(basePoints * this.combo)
        this.score = Math.max(0, this.score + gained)

        if(bumpCombo)
        {
            this.combo = Math.min(4, Number((this.combo + 0.25).toFixed(2)))
            this.maxCombo = Math.max(this.maxCombo, this.combo)
            this.comboTimer = 7.0
        }

        if(popupText && this.physics?.car?.chassis)
        {
            const cp = worldPos || this.physics.car.chassis.body.position
            const sign = gained >= 0 ? `+${gained}` : `${gained}`
            this.spawnWorldPopup(cp.x, cp.y, (cp.z || 0.6) + 1.9, `${popupText} ${sign}`, gained < 0)
        }
        this.updateHud()
    }

    bindEvents()
    {
        this.$modeBtns.forEach((btn) =>
        {
            btn.addEventListener('click', () =>
            {
                const nextMode = btn.getAttribute('data-stunt-mode')
                if(nextMode && MODE_CONFIGS[nextMode])
                {
                    this.mode = nextMode
                    if(nextMode === 'derby' && this.car && !this.car.config.cyberTruck)
                    {
                        this.car.swapVehicle(true)
                    }
                    this.restartGame()
                }
            })
        })

        if(this.$vehicleBtn)
        {
            this.$vehicleBtn.addEventListener('click', () => this.toggleVehicle())
        }

        if(this.$wigBtn)
        {
            this.$wigBtn.addEventListener('click', () =>
            {
                if(this.easterEggs?.wigs?.change) this.easterEggs.wigs.change()
            })
        }

        if(this.$restartBtn)
        {
            this.$restartBtn.addEventListener('click', () => this.restartGame())
        }

        if(this.$resultRetry)
        {
            this.$resultRetry.addEventListener('click', () => this.restartGame())
        }

        if(this.$resultRoam)
        {
            this.$resultRoam.addEventListener('click', () =>
            {
                this.mode = 'roam'
                this.restartGame()
            })
        }

        window.addEventListener('keydown', (e) =>
        {
            if(e.key === 'v' || e.key === 'V')
            {
                this.toggleVehicle()
            }
            else if(e.key === 'g' || e.key === 'G')
            {
                if(this.easterEggs?.wigs?.change) this.easterEggs.wigs.change()
            }
            else if(this.state === 'finished' && (e.key === 'Enter' || e.key === 'r' || e.key === 'R'))
            {
                this.restartGame()
            }
        })

        this.time.on('tick', () => this.tick())
    }

    restartGame()
    {
        const cfg = MODE_CONFIGS[this.mode] || MODE_CONFIGS.rally
        this.timeLeft = cfg.duration
        this.score = 0
        this.combo = 1
        this.maxCombo = 1
        this.comboTimer = 0
        this.lap = 1
        this.gatesPassed = 0
        this.currentGateIndex = 0
        this.coinsCollected = 0
        this.eggsCollected = 0
        this.pinsKnocked = 0
        this.conesHit = 0
        this.bricksSmashed = 0
        this.pendingBrickCount = 0
        this.airTime = 0
        this.wasAirborne = false
        this.westStrikeAwarded = false
        this.nwStrikeAwarded = false
        this.eastStrikeAwarded = false

        this.knockedPinSet.clear()
        this.smashedBrickSet.clear()
        this.hitConeSet.clear()
        this.turboCooldowns.clear()

        // Reset coins
        this.coinItems.forEach((c) =>
        {
            c.collected = false
            c.anchor.visible = true
            if(c.shadow) c.shadow.mesh.visible = true
        })

        // Reset Easter Eggs
        if(this.easterEggs?.eggs?.reset)
        {
            this.easterEggs.eggs.reset()
        }

        // Reset Playgrounds & Extra Arenas
        for(const pg of [this.sections?.playground, this.sections?.northWestPlayground])
        {
            if(pg?.bowling) pg.bowling.reset()
            if(pg?.brickWalls) pg.brickWalls.reset()
        }
        if(this.eastPins)
        {
            for(const p of this.eastPins.items) p.collision.reset()
        }
        for(const wall of this.extraWalls)
        {
            for(const b of wall.items) b.collision.reset()
        }
        for(const obj of this.extraResetables)
        {
            if(obj?.collision) obj.collision.reset()
        }

        // Teleport Vehicle to Mode Spawn Point & Orientation
        if(this.physics?.car)
        {
            this.physics.car.recreate()
            const sp = cfg.spawn
            this.physics.car.chassis.body.position.set(sp.x, sp.y, sp.z)
            this.physics.car.chassis.body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), sp.angle)
            this.physics.car.chassis.body.velocity.set(0, 0, 0)
            this.physics.car.chassis.body.angularVelocity.set(0, 0, 0)
        }

        this.refreshModeVisuals()
        if(this.$resultModal) this.$resultModal.classList.remove('is-visible')

        this.state = 'ready'
        if(this.$startHintText) this.$startHintText.textContent = cfg.hint
        if(this.$startHint) this.$startHint.classList.add('is-visible')

        this.updateHud()
    }

    finishChallenge()
    {
        this.state = 'finished'
        const prevBest = this.getBestScore(this.mode)
        const best = Math.max(prevBest, this.score)
        if(this.score > prevBest) this.saveBestScore(this.mode, this.score)

        this.playTone([523, 659, 784, 1046], 0.22, 'triangle', 0.085)

        let rank = 'B'
        let title = `${MODE_CONFIGS[this.mode].label} · 完赛`
        if(this.score >= 7000) { rank = 'S'; title = `${MODE_CONFIGS[this.mode].label} · 传奇车神` }
        else if(this.score >= 4200) { rank = 'A'; title = `${MODE_CONFIGS[this.mode].label} · 王牌驾驶` }
        else if(this.score >= 2000) { rank = 'B'; title = `${MODE_CONFIGS[this.mode].label} · 熟练车手` }
        else { rank = 'C'; title = `${MODE_CONFIGS[this.mode].label} · 初级完赛` }

        if(this.$resultRank) this.$resultRank.textContent = `RANK ${rank}`
        if(this.$resultTitle) this.$resultTitle.textContent = title
        if(this.$resultScore) this.$resultScore.textContent = this.score.toLocaleString()
        if(this.$resultBest) this.$resultBest.textContent = `当前模式最高纪录  ${best.toLocaleString()}`
        if(this.$resultStats)
        {
            this.$resultStats.innerHTML = `
                <div class="folio-stat-cell"><span>通过门数</span><strong>${this.gatesPassed}</strong></div>
                <div class="folio-stat-cell"><span>收集金币</span><strong>${this.coinsCollected} / ${COIN_COORDS.length}</strong></div>
                <div class="folio-stat-cell"><span>隐藏彩蛋</span><strong>${this.eggsCollected} / ${this.totalEggs}</strong></div>
                <div class="folio-stat-cell"><span>保龄倒瓶</span><strong>${this.pinsKnocked} / ${this.totalPins}</strong></div>
                <div class="folio-stat-cell"><span>撞碎积木</span><strong>${this.bricksSmashed}</strong></div>
                <div class="folio-stat-cell"><span>最高连击</span><strong>x${this.maxCombo.toFixed(2)}</strong></div>
            `
        }
        if(this.$resultModal) this.$resultModal.classList.add('is-visible')
    }

    detectZoneName(x, y)
    {
        if(y > 24 && x > -10 && x < 28) return '北境造型工坊与秘林'
        if(x < -22 && y > 6) return '西北峡谷特技公园'
        if(x > 26 && y < -12) return x > 54 ? '东区巨型保龄球场' : '东区多米诺荣誉殿堂'
        if(x < -20 && y < -14 && y > -56) return '西南双层飞跃游乐场'
        if(y <= -40) return '南区金卡纳绕桩赛场'
        if(y < -18) return '中央十字环岛枢纽'
        return '中央发车广场与改装车库'
    }

    tick()
    {
        const dt = Math.min(this.time.delta / 1000, 0.1)
        const elapsed = this.time.elapsed / 1000

        // Animate active Rally Crown or Slalom Beacon
        if(this.mode === 'rally')
        {
            const g = this.gateItems[this.currentGateIndex]
            if(g)
            {
                g.crown.rotation.z = elapsed * 2.4
                g.crown.position.z = 5.45 + Math.sin(elapsed * 4) * 0.25
            }
        }
        else if(this.mode === 'slalom')
        {
            const sg = this.slalomItems[this.currentGateIndex]
            if(sg)
            {
                sg.beacon.rotation.z = elapsed * 3.0
                sg.beacon.position.z = 2.15 + Math.sin(elapsed * 4.5) * 0.22
            }
        }

        // Animate Turbo Chevrons
        const waveIdx = Math.floor(elapsed * 7) % 3
        for(const tp of this.turboItems)
        {
            tp.chevrons.forEach((ch, idx) =>
            {
                const mat = idx === waveIdx ? tp.matWhite : tp.matYellow
                ch.leftArm.material = mat
                ch.rightArm.material = mat
            })
        }

        // Animate Coins
        for(const c of this.coinItems)
        {
            if(c.collected) continue
            c.disc.rotation.z = elapsed * 2.5 + c.pos.x * 0.2
            c.anchor.position.z = 1.0 + Math.sin(elapsed * 3.2 + c.pos.y) * 0.16
        }

        // Animate Burst Cubes
        for(let i = this.particles.length - 1; i >= 0; i--)
        {
            const p = this.particles[i]
            p.life -= dt
            if(p.life <= 0)
            {
                this.container.remove(p.mesh)
                this.particles.splice(i, 1)
                continue
            }
            p.vz -= 14 * dt
            p.mesh.position.x += p.vx * dt
            p.mesh.position.y += p.vy * dt
            p.mesh.position.z = Math.max(0.12, p.mesh.position.z + p.vz * dt)
            p.mesh.rotation.x += 7 * dt
            p.mesh.rotation.y += 6 * dt
            p.mesh.scale.setScalar(Math.max(0.05, p.life / 0.58))
        }

        if(this.state === 'waiting' || !this.physics?.car?.chassis) return

        const carBody = this.physics.car.chassis.body
        const carPos = carBody.position
        const carVel = carBody.velocity
        const speedMs = Math.hypot(carVel.x, carVel.y)
        const kmh = Math.min(195, Math.round(speedMs * 5.8))

        if(this.state === 'ready')
        {
            const a = this.controls?.actions
            if((a && (a.up || a.down || a.boost)) || speedMs > 1.2)
            {
                this.state = 'playing'
                if(this.$startHint) this.$startHint.classList.remove('is-visible')
            }
        }

        if(this.$speed) this.$speed.textContent = String(kmh).padStart(2, '0')
        if(this.$boostBar)
        {
            const boostActive = Boolean(this.controls?.actions?.boost)
            const pct = Math.min(100, Math.round((kmh / 135) * 100))
            this.$boostBar.style.width = `${pct}%`
            this.$boostBar.classList.toggle('is-boost', boostActive)
        }
        if(this.$zoneName)
        {
            this.$zoneName.textContent = this.detectZoneName(carPos.x, carPos.y)
        }

        const activeTarget = this.getNavigationTarget(carPos)
        this.updateCompass(carPos, activeTarget)
        this.drawRadar(carPos, this.physics.car.angle, activeTarget)

        if(this.state !== 'playing') return

        // Countdown timer for timed modes
        if(MODE_CONFIGS[this.mode].duration > 0)
        {
            this.timeLeft = Math.max(0, this.timeLeft - dt)
            if(this.timeLeft <= 0)
            {
                this.finishChallenge()
                return
            }
        }

        if(this.combo > 1)
        {
            this.comboTimer -= dt
            if(this.comboTimer <= 0) this.combo = 1
        }

        // 1. Check Rally or Slalom Checkpoints
        if(this.mode === 'rally' || this.mode === 'slalom')
        {
            const list = this.getActiveGateList()
            const gate = list[this.currentGateIndex]
            const radius = this.mode === 'slalom' ? 2.65 : 4.1
            if(gate && Math.hypot(carPos.x - gate.data.x, carPos.y - gate.data.y) < radius)
            {
                this.gatesPassed += 1
                this.spawnBurst(gate.data.x, gate.data.y, 1.5, 'emeraldGreen')
                this.playTone([523, 659, 784], 0.13, 'triangle', 0.08)

                const timeBonus = this.mode === 'rally' ? 5 : 2.5
                this.timeLeft = Math.min(160, this.timeLeft + timeBonus)

                this.currentGateIndex = (this.currentGateIndex + 1) % list.length
                this.refreshModeVisuals()

                if(this.currentGateIndex === 0)
                {
                    this.lap += 1
                    this.addScore(1500, `完成第 ${this.lap - 1} 圈巡回`, true)
                }
                else
                {
                    this.addScore(this.mode === 'slalom' ? 360 : 300, `${gate.data.label} +${timeBonus}s`, true)
                }
            }
        }

        // 2. Check Traffic Cone Hits (Slalom penalty vs Derby destruction bonus!)
        this.coneObjects.forEach(({ idx, obj }) =>
        {
            if(this.hitConeSet.has(idx)) return
            const b = obj.collision.body
            const o = obj.collision.origin.position
            if(Math.hypot(b.position.x - o.x, b.position.y - o.y) > 0.72)
            {
                this.hitConeSet.add(idx)
                this.conesHit += 1
                if(this.mode === 'slalom')
                {
                    this.combo = 1
                    this.timeLeft = Math.max(0, this.timeLeft - 1.5)
                    this.playTone([220, 175], 0.14, 'sawtooth', 0.07)
                    this.spawnWorldPopup(b.position.x, b.position.y, 1.5, '撞倒路锥 -1.5s', true)
                }
                else if(this.mode === 'derby')
                {
                    this.addScore(80, '撞飞路锥', true, b.position)
                }
            }
        })

        // 3. Check Turbo Pads
        for(const tp of this.turboItems)
        {
            const cd = (this.turboCooldowns.get(tp.idx) || 0) - dt
            if(cd > 0)
            {
                this.turboCooldowns.set(tp.idx, cd)
                continue
            }
            if(Math.hypot(carPos.x - tp.data.x, carPos.y - tp.data.y) < 2.55)
            {
                this.turboCooldowns.set(tp.idx, 1.4)
                carBody.wakeUp()
                const boostSpeed = 19.5
                carBody.velocity.x = carBody.velocity.x * 0.35 + tp.data.dirX * boostSpeed
                carBody.velocity.y = carBody.velocity.y * 0.35 + tp.data.dirY * boostSpeed
                this.spawnBurst(tp.data.x, tp.data.y, 0.8, 'orange')
                this.playTone([392, 587, 880], 0.13, 'sawtooth', 0.06)
                this.addScore(100, '涡轮加速带', true)
            }
        }

        // 4. Check Golden Coins
        for(const c of this.coinItems)
        {
            if(c.collected) continue
            if(Math.hypot(carPos.x - c.pos.x, c.pos.y - c.pos.y) < 2.5)
            {
                c.collected = true
                c.anchor.visible = false
                if(c.shadow) c.shadow.mesh.visible = false
                this.coinsCollected += 1
                this.spawnBurst(c.pos.x, c.pos.y, 1.2, 'yellow')
                this.playTone([784, 1046], 0.1, 'sine', 0.07)
                if(this.coinsCollected === COIN_COORDS.length)
                {
                    this.addScore(1500, '全图 40 金币制霸', true)
                }
                else
                {
                    this.addScore(120, '金币收集', true)
                }
            }
        }

        // 5. Check All 35 Bowling Pins (SW 10 + NW 10 + East 15)
        const checkPinGroup = (pins, prefix, totalInLane) =>
        {
            if(!pins) return { newly: 0, allDown: false }
            let newly = 0
            let laneTotal = 0
            const localUp = new CANNON.Vec3(0, 0, 1)
            const worldUp = new CANNON.Vec3()

            pins.forEach((pin, idx) =>
            {
                const key = `${prefix}_${idx}`
                if(this.knockedPinSet.has(key)) { laneTotal += 1; return }
                const body = pin.collision.body
                const origin = pin.collision.origin.position
                const moved = Math.hypot(body.position.x - origin.x, body.position.y - origin.y)
                body.quaternion.vmult(localUp, worldUp)
                if(moved > 0.68 || worldUp.z < 0.65)
                {
                    this.knockedPinSet.add(key)
                    this.pinsKnocked += 1
                    laneTotal += 1
                    newly += 1
                }
            })
            return { newly, allDown: laneTotal >= totalInLane }
        }

        const swRes = checkPinGroup(this.sections?.playground?.bowling?.pins?.items, 'SW', 10)
        const nwRes = checkPinGroup(this.sections?.northWestPlayground?.bowling?.pins?.items, 'NW', 10)
        const eastRes = checkPinGroup(this.eastPins?.items, 'E', 15)
        const newlyPins = swRes.newly + nwRes.newly + eastRes.newly

        if(newlyPins > 0)
        {
            const mult = this.mode === 'derby' ? 140 : 95
            if(swRes.allDown && !this.westStrikeAwarded)
            {
                this.westStrikeAwarded = true
                this.playTone([523, 659, 784, 1046], 0.18, 'triangle', 0.09)
                this.addScore(newlyPins * mult + 700, '西南球道全中 STRIKE', true)
            }
            else if(nwRes.allDown && !this.nwStrikeAwarded)
            {
                this.nwStrikeAwarded = true
                this.playTone([523, 659, 784, 1046], 0.18, 'triangle', 0.09)
                this.addScore(newlyPins * mult + 700, '西北峡谷全中 STRIKE', true)
            }
            else if(eastRes.allDown && !this.eastStrikeAwarded)
            {
                this.eastStrikeAwarded = true
                this.playTone([523, 659, 784, 1046], 0.18, 'triangle', 0.09)
                this.addScore(newlyPins * mult + 1100, '东区 15 瓶全满贯', true)
            }
            else
            {
                this.playTone([440, 587], 0.1, 'triangle', 0.07)
                this.addScore(newlyPins * mult, `击倒球瓶 x${newlyPins}`, true)
            }
        }

        // 6. Check All Brick & Domino Walls
        const allWallGroups = []
        if(this.sections?.playground?.brickWalls) allWallGroups.push(...this.sections.playground.brickWalls.items)
        if(this.sections?.northWestPlayground?.brickWalls) allWallGroups.push(...this.sections.northWestPlayground.brickWalls.items)
        allWallGroups.push(...this.extraWalls)

        allWallGroups.forEach((wall, wIdx) =>
        {
            wall.items.forEach((brick, bIdx) =>
            {
                const key = `${wIdx}_${bIdx}`
                if(this.smashedBrickSet.has(key)) return
                const body = brick.collision.body
                const origin = brick.collision.origin.position
                if(Math.hypot(body.position.x - origin.x, body.position.y - origin.y) > 1.18)
                {
                    this.smashedBrickSet.add(key)
                    this.bricksSmashed += 1
                    this.pendingBrickCount += 1
                }
            })
        })

        if(this.pendingBrickCount > 0)
        {
            this.brickPopupCooldown -= dt
            if(this.brickPopupCooldown <= 0)
            {
                const count = this.pendingBrickCount
                this.pendingBrickCount = 0
                this.brickPopupCooldown = 0.34
                const ptsPerBrick = this.mode === 'derby' ? 55 : 30
                this.addScore(count * ptsPerBrick, `撞碎积木 x${count}`, count >= 3)
            }
        }

        // 7. Airtime Jump Bonus
        if(carPos.z > 1.38)
        {
            this.airTime += dt
            this.wasAirborne = true
        }
        else if(this.wasAirborne)
        {
            if(this.airTime >= 0.36)
            {
                this.playTone([659, 987], 0.12, 'sine', 0.06)
                this.addScore(220, `飞坡腾空 ${this.airTime.toFixed(1)}s`, true)
            }
            this.airTime = 0
            this.wasAirborne = false
        }

        this.updateHud()
    }

    getNavigationTarget(carPos)
    {
        if(this.mode === 'rally' || this.mode === 'slalom')
        {
            const list = this.getActiveGateList()
            const g = list[this.currentGateIndex]
            return g ? { x: g.data.x, y: g.data.y, label: g.data.label } : null
        }
        if(this.mode === 'roam' && this.easterEggs?.eggs?.items)
        {
            // Guide toward nearest uncollected Easter Egg, or nearest coin!
            let bestEgg = null
            let bestDist = Infinity
            for(const egg of this.easterEggs.eggs.items)
            {
                if(egg.found) continue
                const p = egg.object.collision.body.position
                const d = Math.hypot(p.x - carPos.x, p.y - carPos.y)
                if(d < bestDist) { bestDist = d; bestEgg = { x: p.x, y: p.y, label: egg.name } }
            }
            if(bestEgg) return bestEgg
        }
        // In derby mode, guide toward nearest unknocked bowling alley or domino plaza
        if(!this.eastStrikeAwarded) return { x: 63, y: -30, label: '东区 15 瓶巨型保龄' }
        if(!this.westStrikeAwarded) return { x: -48, y: -30, label: '西南游乐场球道' }
        if(!this.nwStrikeAwarded) return { x: -52, y: 28, label: '西北峡谷球道' }
        return { x: 38, y: -30, label: '东区多米诺殿堂' }
    }

    /**
     * Minimalist White-Line Radar matching Bruno Simon's crisp white vector aesthetics
     */
    drawRadar(carPos, carAngle, target)
    {
        const ctx = this.$radarCtx
        if(!ctx || !this.$radar) return
        const W = this.$radar.width
        const H = this.$radar.height
        ctx.clearRect(0, 0, W, H)

        // Expanded 7-District World Bounds: X in [-66, +76], Y in [-98, +52] (142m × 150m)
        const toMap = (wx, wy) => ({
            mx: ((wx + 66) / 142) * (W - 18) + 9,
            my: ((52 - wy) / 150) * (H - 18) + 9
        })

        // Subtle grid crosshairs
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(W * 0.5, 6); ctx.lineTo(W * 0.5, H - 6)
        ctx.moveTo(6, H * 0.5); ctx.lineTo(W - 6, H * 0.5)
        ctx.stroke()

        // Road network in translucent white
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)'
        ctx.lineWidth = 4.5
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        ctx.beginPath()
        // North-South Central Spine (0, 42) -> (0, -90)
        let a = toMap(0, 42), b = toMap(0, -90)
        ctx.moveTo(a.mx, a.my); ctx.lineTo(b.mx, b.my)
        // West-East Grand Avenue (-52, -30) -> (65, -30)
        a = toMap(-52, -30); b = toMap(65, -30)
        ctx.moveTo(a.mx, a.my); ctx.lineTo(b.mx, b.my)
        // Outer 360° Ring Highway: (0, 38) -> (46, 38) -> (46, -30) & (0, 35) -> (-46, 35) -> (-46, -34) -> (-38, -74) -> (0, -74)
        const ringPts = [
            [-38, -30], [-46, -20], [-46, 28], [-38, 35], [0, 38], [46, 38], [46, -30]
        ]
        ringPts.forEach(([rx, ry], idx) =>
        {
            const p = toMap(rx, ry)
            if(idx === 0) ctx.moveTo(p.mx, p.my)
            else ctx.lineTo(p.mx, p.my)
        })
        const swRing = [[-38, -34], [-38, -74], [0, -74]]
        swRing.forEach(([rx, ry], idx) =>
        {
            const p = toMap(rx, ry)
            if(idx === 0) ctx.moveTo(p.mx, p.my)
            else ctx.lineTo(p.mx, p.my)
        })
        ctx.stroke()

        // Uncollected Coins (soft warm dots)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
        for(const c of this.coinItems)
        {
            if(c.collected) continue
            const mp = toMap(c.pos.x, c.pos.y)
            ctx.fillRect(mp.mx - 1, mp.my - 1, 2, 2)
        }

        // Uncollected Hidden Eggs (hollow white diamonds)
        if(this.easterEggs?.eggs?.items)
        {
            ctx.strokeStyle = '#ffffff'
            ctx.lineWidth = 1.3
            for(const egg of this.easterEggs.eggs.items)
            {
                if(egg.found) continue
                const ep = egg.object.collision.body.position
                const mp = toMap(ep.x, ep.y)
                ctx.beginPath()
                ctx.arc(mp.mx, mp.my, 2.8, 0, Math.PI * 2)
                ctx.stroke()
            }
        }

        // Active Waypoint Target Ring
        if(target)
        {
            const gp = toMap(target.x, target.y)
            ctx.strokeStyle = '#ffffff'
            ctx.lineWidth = 1.8
            ctx.beginPath()
            ctx.arc(gp.mx, gp.my, 5.8, 0, Math.PI * 2)
            ctx.stroke()
            ctx.fillStyle = '#ffffff'
            ctx.beginPath()
            ctx.arc(gp.mx, gp.my, 2.5, 0, Math.PI * 2)
            ctx.fill()
        }

        // Player Vehicle Chevron Marker
        const cp = toMap(carPos.x, carPos.y)
        ctx.save()
        ctx.translate(cp.mx, cp.my)
        ctx.rotate(-carAngle)
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.moveTo(6.2, 0)
        ctx.lineTo(-4.2, -3.8)
        ctx.lineTo(-2.4, 0)
        ctx.lineTo(-4.2, 3.8)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
    }

    updateCompass(carPos, target)
    {
        if(!this.$compassArrow || !this.$compassText || !target || !this.camera) return

        const dx = target.x - carPos.x
        const dy = target.y - carPos.y
        const dist = Math.round(Math.hypot(dx, dy))

        const pCar = new THREE.Vector3(carPos.x, carPos.y, 0.5).project(this.camera.instance)
        const pTarget = new THREE.Vector3(target.x, target.y, 0.5).project(this.camera.instance)

        const sx = pTarget.x - pCar.x
        const sy = -(pTarget.y - pCar.y)
        const angleDeg = (Math.atan2(sy, sx) * 180) / Math.PI + 90

        this.$compassArrow.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`
        this.$compassText.textContent = `${target.label} · ${dist}m`
    }

    updateHud()
    {
        const cfg = MODE_CONFIGS[this.mode] || MODE_CONFIGS.rally

        if(this.$timer && this.$timerLabel)
        {
            if(cfg.duration > 0)
            {
                this.$timerLabel.textContent = cfg.label
                this.$timer.textContent = `${this.timeLeft.toFixed(1)}s`
                this.$timer.classList.toggle('is-urgent', this.timeLeft <= 12 && this.state === 'playing')
            }
            else
            {
                this.$timerLabel.textContent = cfg.label
                this.$timer.textContent = 'FREE'
                this.$timer.classList.remove('is-urgent')
            }
        }

        if(this.$score) this.$score.textContent = this.score.toLocaleString()
        if(this.$combo)
        {
            this.$combo.textContent = `x${this.combo.toFixed(2)}`
            this.$combo.classList.toggle('is-hot', this.combo >= 1.5)
        }

        if(this.$cpCount)
        {
            const total = this.mode === 'slalom' ? SLALOM_GATES.length : RALLY_GATES.length
            if(this.$cpLabel) this.$cpLabel.textContent = this.mode === 'slalom' ? '绕桩' : '拱门'
            this.$cpCount.textContent = `${this.gatesPassed % total}/${total}`
        }
        if(this.$starCount) this.$starCount.textContent = `${this.coinsCollected}/${COIN_COORDS.length}`
        if(this.$pinCount) this.$pinCount.textContent = `${this.pinsKnocked}/${this.totalPins}`
        if(this.$brickCount) this.$brickCount.textContent = String(this.bricksSmashed)
        if(this.$eggCount) this.$eggCount.textContent = `${this.eggsCollected}/${this.totalEggs}`

        this.$modeBtns.forEach((btn) =>
        {
            const active = btn.getAttribute('data-stunt-mode') === this.mode
            btn.classList.toggle('is-active', active)
        })

        if(this.$vehicleLabel && this.car)
        {
            this.$vehicleLabel.textContent = this.car.config.cyberTruck ? '赛博皮卡 [V]' : '越野吉普 [V]'
        }
    }
}
