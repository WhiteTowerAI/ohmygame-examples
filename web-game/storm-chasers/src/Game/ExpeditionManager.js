import * as THREE from 'three/webgpu'
import { color, float, Fn, mix, sin, step, uniform, uv, vec3, vec4 } from 'three/tsl'
import gsap from 'gsap'
import contractsData from '../data/projects.js'

const I18N = {
    en: {
        brand: 'STORM CHASERS HQ',
        scoreUnit: 'PTS',
        cloudLive: 'Cloud Sync',
        cloudGuest: 'Local Save',
        signIn: 'Sign In',
        langBtn: '中文',
        idleTitle: 'Free Roam Recon',
        idleHint: 'Visit Contracts Forge, press [C] to deploy a mission, or [V] to summon an EF4 tornado.',
        btnContract: 'Mission [C]',
        btnAbort: 'Abort',
        btnTornadoOn: 'Dismiss EF4 [V]',
        btnTornadoOff: 'Summon EF4 [V]',
        btnStormRace: 'Storm Lap',
        seasons: [ 'Winter', 'Spring', 'Summer', 'Autumn' ],
        phaseSample: 'Hold 5.5m–22m from EF4 Core (7m–16m = 1.8x)',
        phaseDanger: 'DANGER: Too close or rolled over! Stabilize chassis!',
        phaseApproach: 'Intercept active EF4 funnel (follow cyan arrow)',
        phaseReturn: 'Core locked! Return to Field HQ pad to upload!',
        relayStep: (idx, total, sector, secLeft) => `Beacon ${idx}/${total} → ${sector} · ${secLeft}s`,
        circuitStep: (isStorm, targetSec) => isStorm
            ? `Storm Circuit Calibration · Beat ${targetSec}s`
            : `Dry Circuit Sprint · Beat ${targetSec}s`,
        toastDeployed: 'Contract Deployed',
        toastComplete: 'Expedition Complete',
        toastFailed: 'Telemetry Window Expired',
        toastClimate: 'Climate Override Active',
        sectors: {
            landing: 'Field HQ',
            lab: 'Climate Lab',
            altar: 'Storm Altar',
            bowling: 'Outpost Lane',
            social: 'Field Ops Plaza',
            circuit: 'Circuit Track',
            timeMachine: 'Chrono Tower',
            behindTheScene: 'Starlight Portal',
            projects: 'Contracts Forge'
        },
        contractTitles: {
            'ef4-intercept': 'EF4 Vortex Core Intercept',
            'blizzard-relay': 'Sub-Zero Blizzard Relay',
            'monsoon-beacons': 'Monsoon Telemetry Run',
            'circuit-storm': 'Storm Circuit Calibration',
            'circuit-dry': 'Dry Circuit Sprint'
        },
        climateNames: {
            'supercell': 'EF4 Supercell Vortex',
            'blizzard': 'Sub-Zero Blizzard',
            'monsoon': 'Tropical Monsoon Squall',
            'spring-bloom': 'Sakura Gale Dawn',
            'autumn-gold': 'Golden Hour Autumn',
            'natural': 'Live Four-Season Cycle'
        }
    },
    zh: {
        brand: '四季追风科考站',
        scoreUnit: '科考分',
        cloudLive: '云端已同步',
        cloudGuest: '本地存档',
        signIn: '账号登录',
        langBtn: 'EN',
        idleTitle: '自由巡航勘测',
        idleHint: '前往任务委派台、按 [C] 接取科考任务，或按 [V] 召唤 EF4 龙卷风。',
        btnContract: '委派任务 [C]',
        btnAbort: '放弃任务',
        btnTornadoOn: '消散龙卷 [V]',
        btnTornadoOff: '召唤龙卷 [V]',
        btnStormRace: '风暴圈速赛',
        seasons: [ '凛冬', '早春', '盛夏', '金秋' ],
        phaseSample: '保持距风眼 5.5m–22m 采样（7m–16m 黄金带 1.8x）',
        phaseDanger: '警报：过近吸力区或车身倾覆！请迅速回正脱离！',
        phaseApproach: '追踪拦截 EF4 龙卷风（跟随车顶青色导航箭头）',
        phaseReturn: '风眼数据已锁定！立即返回科考总站上传！',
        relayStep: (idx, total, sector, secLeft) => `气象信标 ${idx}/${total} → ${sector} · 剩余 ${secLeft}s`,
        circuitStep: (isStorm, targetSec) => isStorm
            ? `风暴湿地圈速标定 · 目标 ${targetSec}s 内`
            : `晴空干地圈速冲刺 · 目标 ${targetSec}s 内`,
        toastDeployed: '科考任务已部署',
        toastComplete: '科考数据上传完成',
        toastFailed: '气象窗口超时，任务中止',
        toastClimate: '气象实验室气候已应用',
        sectors: {
            landing: '科考总站 HQ',
            lab: '气象实验室',
            altar: '风暴祭坛',
            bowling: '前哨补给道',
            social: '野战作业广场',
            circuit: '环岛测试赛道',
            timeMachine: '时序观测塔',
            behindTheScene: '星门观测点',
            projects: '任务委派台'
        },
        contractTitles: {
            'ef4-intercept': 'EF4 龙卷风眼采样',
            'blizzard-relay': '极寒暴雪信标接力',
            'monsoon-beacons': '季风雷暴巡检接力',
            'circuit-storm': '风暴湿地赛道标定',
            'circuit-dry': '晴空干地赛道冲刺'
        },
        climateNames: {
            'supercell': 'EF4 超级单体龙卷',
            'blizzard': '零下极寒暴风雪',
            'monsoon': '热带季风强雷暴',
            'spring-bloom': '早春樱风拂晓',
            'autumn-gold': '金秋落日余晖',
            'natural': '实时四季动态演化'
        }
    }
}

export class ExpeditionManager
{
    constructor(game)
    {
        this.game = game
        this.isCoverMode = new URLSearchParams(location.search).has('cover')
        this.activeContract = null
        this.contractIndex = -1
        this.interceptPhase = 'idle' // 'sample' | 'return' | 'idle'
        this.sampleSeconds = 0
        this.sampleTargetSeconds = 10
        this.relayIndex = 0
        this.relayTimeLeft = 0
        this.currentTargetPosition = new THREE.Vector3()
        this.hasTarget = false
        this.lastHudTick = 0
        this.autoStormChecked = false

        this.setVisualMarkers()
        this.setHud()
        this.setInputs()
        this.bindEvents()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 11)

        // Sync initial Altar counter with captured storm cores
        this.updateAltarCounter()

        const buildSnapshot = () => ({
            ready: true,
            revealStep: this.game.reveal?.step ?? -1,
            lang: this.lang,
            renderer: this.game.rendering.renderer.backend?.isWebGPUBackend ? 'webgpu' : 'webgl',
            tornadoRunning: !!this.game.tornado?.running,
            tornadoStrength: Math.round((this.game.tornado?.strength || 0) * 100) / 100,
            activeContract: this.activeContract?.id || null,
            interceptPhase: this.interceptPhase,
            sampleProgress: Math.min(1, this.sampleSeconds / this.sampleTargetSeconds),
            expeditionScore: this.game.ohmygame?.profile?.expeditionScore || 0,
            activePaint: this.game.achievements?.rewards?.current?.name || 'red',
            bestDryLapMs: this.game.ohmygame?.records?.bestDryLapMs || null,
            bestStormLapMs: this.game.ohmygame?.records?.bestStormLapMs || null,
            cloudStorage: !!this.game.ohmygame?.isCloudStorage,
            cloudLeaderboard: !!this.game.ohmygame?.isLeaderboardCloud,
            playerPosition: {
                x: Math.round(this.game.player.position.x * 10) / 10,
                y: Math.round(this.game.player.position.y * 10) / 10,
                z: Math.round(this.game.player.position.z * 10) / 10
            }
        })

        // Expose deterministic automation & playtest hook (`snapshot()` is read directly by `omg play`)
        window.__OHMYGAME_PLAYTEST__ = {
            snapshot: buildSnapshot,
            getState: buildSnapshot,
            enter: () => this.game.reveal?.enter?.(),
            deployContract: (id) => this.deployContract(id),
            applyClimate: (presetId) => this.applyClimatePreset(presetId),
            toggleTornado: () => this.toggleTornado(),
            startCircuit: (stormMode = false) => this.startCircuitTrial(stormMode),
            setLang: (lang) => this.game.ohmygame?.setLanguage(lang)
        }

        if(this.isCoverMode)
        {
            this.stageCoverShot()
        }
        else
        {
            // Start an ambient EF4 storm 12 seconds after entering the island if none running
            gsap.delayedCall(12, () =>
            {
                if(!this.game.tornado.running && this.game.world.areas?.circuit?.state === 1)
                {
                    this.game.tornado.start(true)
                }
            })
        }
    }

    get lang()
    {
        return this.game.ohmygame?.profile?.lang === 'zh' ? 'zh' : 'en'
    }

    get t()
    {
        return I18N[this.lang]
    }

    setVisualMarkers()
    {
        // 1. Tornado 5.5m - 22m Sampling Ring
        this.ringColorUniform = uniform(color('#36ffd2'))
        this.ringPulseUniform = uniform(1)

        const ringGeometry = new THREE.RingGeometry(5.5, 22, 64, 1)
        ringGeometry.rotateX(-Math.PI * 0.5)

        const ringMaterial = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        })
        ringMaterial.outputNode = Fn(() =>
        {
            // Radial bands in UV space
            const centered = uv().sub(0.5).mul(2)
            const r = centered.length()
            const outerEdge = step(0.95, r)
            const innerEdge = float(1).sub(step(0.28, r))
            const sweetBand = step(0.35, r).mul(float(1).sub(step(0.73, r))).mul(0.22)
            const wave = sin(r.mul(24).sub(this.game.ticker.elapsedScaledUniform.mul(3.5))).mul(0.5).add(0.5).mul(0.14)
            const alpha = outerEdge.mul(0.75).add(innerEdge.mul(0.75)).add(sweetBand).add(wave).mul(this.ringPulseUniform)
            return vec4(this.ringColorUniform.mul(1.8), alpha.clamp(0, 0.85))
        })()

        this.samplingRing = new THREE.Mesh(ringGeometry, ringMaterial)
        this.samplingRing.position.y = 0.12
        this.samplingRing.visible = false
        this.samplingRing.renderOrder = 4
        this.samplingRing.userData.preventPreRender = true
        this.game.scene.add(this.samplingRing)

        // 2. Waypoint / HQ Upload Beacon Cylinder + Halo
        this.beaconColorUniform = uniform(color('#4affc8'))
        const cylinderGeo = new THREE.CylinderGeometry(5.5, 5.5, 9, 40, 1, true)
        cylinderGeo.translate(0, 4.5, 0)

        const cylinderMat = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide
        })
        cylinderMat.outputNode = Fn(() =>
        {
            const fadeY = float(1).sub(uv().y).pow(2)
            const stripe = sin(uv().y.mul(18).sub(this.game.ticker.elapsedScaledUniform.mul(4))).mul(0.25).add(0.75)
            const alpha = fadeY.mul(stripe).mul(0.55)
            return vec4(this.beaconColorUniform.mul(2.1), alpha)
        })()

        this.beaconGate = new THREE.Mesh(cylinderGeo, cylinderMat)
        this.beaconGate.visible = false
        this.beaconGate.renderOrder = 4
        this.beaconGate.userData.preventPreRender = true
        this.game.scene.add(this.beaconGate)

        // 3. Hovering 3D Compass Arrow above rover
        const coneGeo = new THREE.ConeGeometry(0.32, 0.95, 4)
        coneGeo.rotateX(Math.PI * 0.5)
        const coneMat = new THREE.MeshBasicNodeMaterial({
            transparent: true,
            depthWrite: false
        })
        coneMat.outputNode = Fn(() =>
        {
            return vec4(this.beaconColorUniform.mul(2.2), float(0.88))
        })()

        this.navArrow = new THREE.Mesh(coneGeo, coneMat)
        this.navArrow.visible = false
        this.navArrow.renderOrder = 5
        this.navArrow.userData.preventPreRender = true
        this.game.scene.add(this.navArrow)
    }

    setHud()
    {
        const style = document.createElement('style')
        style.textContent = `
            .is-cover-mode .sc-hud,
            .is-cover-mode .menu-trigger,
            .is-cover-mode .map-trigger,
            .is-cover-mode .notifications,
            .is-cover-mode .touch-buttons {
                display: none !important;
            }
            .sc-cover-hero {
                position: fixed;
                inset: 0;
                z-index: 20;
                pointer-events: none;
                display: flex;
                flex-direction: column;
                justify-content: flex-end;
                padding: 42px 50px;
                background: radial-gradient(circle at 16% 88%, rgba(7, 16, 29, 0.82) 0%, rgba(7, 16, 29, 0.46) 34%, rgba(7, 16, 29, 0) 64%),
                            linear-gradient(0deg, rgba(7, 16, 29, 0.56) 0%, rgba(7, 16, 29, 0) 32%);
                font-family: var(--sc-font-sans);
            }
            .sc-cover-kicker {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                width: fit-content;
                padding: 5px 12px;
                border-radius: 999px;
                background: rgba(15, 28, 46, 0.78);
                border: 1px solid rgba(94, 234, 212, 0.48);
                color: #5eead4;
                font-size: 13px;
                font-weight: 800;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                margin-bottom: 12px;
            }
            .sc-cover-title {
                font-size: 54px;
                font-weight: 900;
                line-height: 1.04;
                letter-spacing: -0.02em;
                color: #f8fafc;
                text-shadow: 0 6px 28px rgba(3, 8, 18, 0.72);
                margin: 0 0 8px 0;
            }
            .sc-cover-sub {
                font-size: 18px;
                font-weight: 600;
                color: #cbd5e1;
                letter-spacing: 0.03em;
                text-shadow: 0 3px 14px rgba(3, 8, 18, 0.7);
            }
            .notifications .notification.is-expedition .top {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 4px;
            }
            .notifications .notification.is-expedition .top .title {
                text-align: left;
                color: #5eead4;
                font-family: var(--sc-font-sans);
                font-size: 14px;
                font-weight: 800;
                line-height: 1.35;
                margin: 0;
            }
            .notifications .notification.is-expedition .bottom .description {
                color: #cbd5e1;
                font-family: var(--sc-font-sans);
                font-size: 12.5px;
                line-height: 1.42;
                margin: 0;
            }
            .notifications .notification.is-expedition .time-bar {
                background: #5eead4;
            }
            .sc-hud {
                position: fixed;
                top: 16px;
                left: 16px;
                z-index: 4;
                display: flex;
                flex-direction: column;
                gap: 8px;
                max-width: min(388px, calc(100vw - 104px));
                font-family: var(--sc-font-sans);
                color: #f8fafc;
                pointer-events: none;
                user-select: none;
                transition: opacity 0.25s ease, transform 0.25s ease;
            }
            html:not(.is-started) .sc-hud,
            .sc-hud.is-hidden {
                opacity: 0;
                transform: translateY(-8px);
                pointer-events: none !important;
            }
            .sc-hud-card {
                background: rgba(15, 23, 38, 0.86);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                border: 1.5px solid rgba(125, 211, 252, 0.22);
                border-radius: 16px;
                padding: 12px 15px;
                box-shadow: 0 12px 30px rgba(4, 10, 22, 0.44);
                pointer-events: auto;
            }
            .sc-hud-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                flex-wrap: wrap;
                font-size: 12px;
                font-weight: 800;
                letter-spacing: 0.02em;
            }
            .sc-brand {
                color: #5eead4;
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            .sc-weather-pill {
                color: #e2e8f0;
                font-weight: 700;
                font-variant-numeric: tabular-nums;
            }
            .sc-badges {
                display: inline-flex;
                align-items: center;
                gap: 6px;
            }
            .sc-pill-btn {
                appearance: none;
                border: 1px solid rgba(148, 197, 235, 0.24);
                background: rgba(255, 255, 255, 0.07);
                color: #f1f5f9;
                font-family: inherit;
                font-size: 11.5px;
                font-weight: 700;
                padding: 4px 10px;
                border-radius: 999px;
                cursor: pointer;
                transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
            }
            .sc-pill-btn:hover {
                background: rgba(94, 234, 212, 0.2);
                border-color: rgba(94, 234, 212, 0.6);
                color: #ffffff;
            }
            .sc-pill-btn:active {
                transform: scale(0.96);
            }
            .sc-pill-btn.is-accent {
                background: rgba(94, 234, 212, 0.16);
                border-color: rgba(94, 234, 212, 0.52);
                color: #5eead4;
            }
            .sc-score-badge {
                background: rgba(251, 191, 36, 0.15);
                border: 1px solid rgba(251, 191, 36, 0.42);
                color: #fcd34d;
                padding: 3px 10px;
                border-radius: 999px;
                font-size: 11.5px;
                font-weight: 800;
                font-variant-numeric: tabular-nums;
            }
            .sc-mission-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-top: 8px;
            }
            .sc-mission-title {
                font-size: 14.5px;
                font-weight: 800;
                line-height: 1.35;
                color: #f8fafc;
            }
            .sc-mission-pct {
                font-size: 12px;
                font-weight: 800;
                font-variant-numeric: tabular-nums;
                color: #5eead4;
            }
            .sc-mission-hint {
                font-size: 12.5px;
                line-height: 1.42;
                color: #cbd5e1;
                margin-top: 3px;
            }
            .sc-mission-hint.is-danger {
                color: #fb7185;
                font-weight: 700;
            }
            .sc-progress-track {
                height: 6px;
                border-radius: 999px;
                background: rgba(255, 255, 255, 0.1);
                overflow: hidden;
                margin-top: 8px;
            }
            .sc-progress-fill {
                height: 100%;
                width: 0%;
                border-radius: 999px;
                background: linear-gradient(90deg, #34d399, #5eead4, #fbbf24);
                transition: width 0.12s linear;
            }
            .sc-actions-row {
                display: flex;
                align-items: center;
                gap: 6px;
                flex-wrap: wrap;
                margin-top: 9px;
            }
            @media (max-width: 720px) {
                .sc-hud {
                    top: 12px;
                    left: 12px;
                    max-width: calc(100vw - 80px);
                }
                .sc-weather-pill {
                    display: none;
                }
            }
        `
        document.head.appendChild(style)

        if(this.isCoverMode)
            document.documentElement.classList.add('is-cover-mode')

        const hud = document.createElement('div')
        hud.className = 'sc-hud is-hidden'
        hud.innerHTML = `
            <div class="sc-hud-card">
                <div class="sc-hud-top">
                    <span class="sc-brand js-sc-brand">STORM CHASERS HQ</span>
                    <span class="sc-weather-pill js-sc-weather">Spring · 18°C</span>
                    <span class="sc-badges">
                        <span class="sc-score-badge js-sc-score">0 PTS</span>
                        <button type="button" class="sc-pill-btn js-sc-cloud">Local Save</button>
                        <button type="button" class="sc-pill-btn js-sc-lang">中文</button>
                    </span>
                </div>
                <div class="sc-mission-header">
                    <div class="sc-mission-title js-sc-title">Free Roam Recon</div>
                    <div class="sc-mission-pct js-sc-pct"></div>
                </div>
                <div class="sc-mission-hint js-sc-hint"></div>
                <div class="sc-progress-track js-sc-track" style="display:none">
                    <div class="sc-progress-fill js-sc-fill"></div>
                </div>
                <div class="sc-actions-row">
                    <button type="button" class="sc-pill-btn is-accent js-sc-contract">Mission [C]</button>
                    <button type="button" class="sc-pill-btn js-sc-tornado">Summon EF4 [V]</button>
                    <button type="button" class="sc-pill-btn js-sc-storm-race">Storm Lap</button>
                    <button type="button" class="sc-pill-btn js-sc-abort" style="display:none">Abort</button>
                </div>
            </div>
        `
        this.game.domElement.appendChild(hud)

        this.hud = {
            root: hud,
            brand: hud.querySelector('.js-sc-brand'),
            weather: hud.querySelector('.js-sc-weather'),
            score: hud.querySelector('.js-sc-score'),
            cloudBtn: hud.querySelector('.js-sc-cloud'),
            langBtn: hud.querySelector('.js-sc-lang'),
            title: hud.querySelector('.js-sc-title'),
            pct: hud.querySelector('.js-sc-pct'),
            hint: hud.querySelector('.js-sc-hint'),
            track: hud.querySelector('.js-sc-track'),
            fill: hud.querySelector('.js-sc-fill'),
            contractBtn: hud.querySelector('.js-sc-contract'),
            tornadoBtn: hud.querySelector('.js-sc-tornado'),
            stormRaceBtn: hud.querySelector('.js-sc-storm-race'),
            abortBtn: hud.querySelector('.js-sc-abort')
        }

        this.hud.langBtn.addEventListener('click', () =>
        {
            const nextLang = this.lang === 'zh' ? 'en' : 'zh'
            this.game.ohmygame?.setLanguage(nextLang)
            this.refreshHudStatic()
        })

        this.hud.cloudBtn.addEventListener('click', async () =>
        {
            if(this.game.ohmygame?.isAuthAvailable && !this.game.ohmygame?.player)
            {
                try
                {
                    await this.game.ohmygame.signIn()
                }
                catch {}
            }
            else
            {
                this.game.menu.open('circuit')
            }
        })

        this.hud.contractBtn.addEventListener('click', () =>
        {
            this.cycleAndDeployContract()
        })

        this.hud.tornadoBtn.addEventListener('click', () =>
        {
            this.toggleTornado()
        })

        this.hud.stormRaceBtn.addEventListener('click', () =>
        {
            this.deployContract('circuit-storm')
        })

        this.hud.abortBtn.addEventListener('click', () =>
        {
            this.abortContract()
        })

        this.refreshHudStatic()
    }

    setInputs()
    {
        this.game.inputs.addActions([
            { name: 'expeditionCycle', categories: [ 'wandering' ], keys: [ 'Keyboard.KeyC' ] },
            { name: 'expeditionTornado', categories: [ 'wandering' ], keys: [ 'Keyboard.KeyV' ] }
        ])

        this.game.inputs.events.on('expeditionCycle', (action) =>
        {
            if(action.active)
                this.cycleAndDeployContract()
        })

        this.game.inputs.events.on('expeditionTornado', (action) =>
        {
            if(action.active)
                this.toggleTornado()
        })
    }

    bindEvents()
    {
        if(this.game.ohmygame)
        {
            this.game.ohmygame.events.on('langChange', () => this.refreshHudStatic())
            this.game.ohmygame.events.on('authChange', () => this.refreshHudStatic())
            this.game.ohmygame.events.on('profileUpdate', () =>
            {
                this.refreshHudStatic()
                this.updateAltarCounter()
            })
            this.game.ohmygame.events.on('synced', () =>
            {
                this.refreshHudStatic()
                this.updateAltarCounter()
            })
        }
    }

    updateAltarCounter()
    {
        const cores = this.game.ohmygame?.profile?.stats?.coresCaptured || 0
        if(this.game.world?.areas?.altar)
        {
            this.game.world.areas.altar.updateText(cores)
            this.game.world.areas.altar.progressUniform.value = Math.min(1, (cores % 5) / 5)
        }
    }

    refreshHudStatic()
    {
        if(!this.hud)
            return

        const t = this.t
        this.hud.brand.textContent = t.brand
        this.hud.langBtn.textContent = t.langBtn
        this.hud.contractBtn.textContent = t.btnContract
        this.hud.stormRaceBtn.textContent = t.btnStormRace
        this.hud.abortBtn.textContent = t.btnAbort

        const score = this.game.ohmygame?.profile?.expeditionScore || 0
        this.hud.score.textContent = `${score} ${t.scoreUnit}`

        const bridge = this.game.ohmygame
        if(bridge?.player)
        {
            this.hud.cloudBtn.textContent = `☁ ${bridge.player.name.slice(0, 10)}`
        }
        else if(bridge?.isAuthAvailable)
        {
            this.hud.cloudBtn.textContent = `☁ ${t.signIn}`
        }
        else if(bridge?.isCloudStorage)
        {
            this.hud.cloudBtn.textContent = `☁ ${t.cloudLive}`
        }
        else
        {
            this.hud.cloudBtn.textContent = t.cloudGuest
        }

        this.hud.tornadoBtn.textContent = this.game.tornado?.running ? t.btnTornadoOn : t.btnTornadoOff

        this.game.achievements?.refreshLanguage?.()
        this.game.map?.refreshLanguage?.()
        const isZh = this.lang === 'zh'
        const setTxt = (sel, zhText, enText) => {
            const el = document.querySelector(sel)
            if(el) el.textContent = isZh ? zhText : enText
        }
        setTxt('.touch-buttons .interact', '交互', 'Interact')
        setTxt('.touch-buttons .unstuck', '脱困', 'Unstuck')
        setTxt('.home-content .title', '四季追风科考总站', 'Storm Chasers HQ')
        setTxt('.options-content .title', '系统选项', 'Options')
        setTxt('.achievements-content > .content-inner > .title', '科考勋章', 'Expedition Medals')
        setTxt('.achievements-content .rewards-container .title', '科考车涂装方案', 'Rover Chassis Coats')
        setTxt('.circuit-content .title', '环岛赛道标定', 'Circuit Calibration')
        setTxt('.js-circuit-mode-dry', '晴空干地', 'Dry Track')
        setTxt('.js-circuit-mode-storm', '雷暴湿地', 'Storm Track')
        setTxt('.js-circuit-launch', '开始计时', 'Launch Trial')
        setTxt('.whispers-content .title', '部署野战信标', 'Plant Field Beacon')
        setTxt('.behindTheScene-content > .content-inner > .title', '科考指南与致谢', 'Field Guide & Credits')
    }

    cycleAndDeployContract()
    {
        this.contractIndex = (this.contractIndex + 1) % contractsData.length
        this.deployContract(contractsData[this.contractIndex].id)
    }

    toggleTornado()
    {
        if(!this.game.tornado)
            return

        if(this.game.tornado.running)
            this.game.tornado.stop(true)
        else
            this.game.tornado.start(true)

        this.refreshHudStatic()
    }

    startCircuitTrial(stormMode = false)
    {
        const circuit = this.game.world?.areas?.circuit
        if(!circuit)
            return

        circuit.setStormMode(stormMode)
        circuit.restart()
    }

    applyClimatePreset(presetId)
    {
        const tornado = this.game.tornado
        const weather = this.game.weather
        const day = this.game.dayCycles
        const year = this.game.yearCycles

        if(presetId === 'supercell')
        {
            year.override.start({ progress: 0.58 }, 2)
            tornado.start(true)
        }
        else if(presetId === 'blizzard')
        {
            if(tornado.running)
                tornado.stop(true)
            year.override.start({ progress: 0.02 }, 2)
            day.override.start({ progress: 0.42, fogNearRatio: 0.35, fogFarRatio: 1.1 }, 2)
            weather.override.start({ temperature: -12, humidity: 0.96, clouds: 0.92, wind: 0.88, electricField: 0.1 }, 2)
        }
        else if(presetId === 'monsoon')
        {
            if(tornado.running)
                tornado.stop(true)
            year.override.start({ progress: 0.55 }, 2)
            day.override.start({ progress: 0.68, fogNearRatio: 0.45, fogFarRatio: 1.15 }, 2)
            weather.override.start({ temperature: 24, humidity: 1.0, clouds: 1.0, wind: 0.92, electricField: 0.88 }, 2)
        }
        else if(presetId === 'spring-bloom')
        {
            if(tornado.running)
                tornado.stop(true)
            year.override.start({ progress: 0.28 }, 2)
            day.override.start({ progress: 0.24, fogNearRatio: 0.7, fogFarRatio: 1.3 }, 2)
            weather.override.start({ temperature: 18, humidity: 0.3, clouds: 0.12, wind: 0.35, electricField: 0 }, 2)
        }
        else if(presetId === 'autumn-gold')
        {
            if(tornado.running)
                tornado.stop(true)
            year.override.start({ progress: 0.78 }, 2)
            day.override.start({ progress: 0.82, fogNearRatio: 0.65, fogFarRatio: 1.3 }, 2)
            weather.override.start({ temperature: 15, humidity: 0.25, clouds: 0.1, wind: 0.3, electricField: 0 }, 2)
        }
        else
        {
            if(tornado.running)
                tornado.stop(true)
            year.override.end(2)
            day.override.end(2)
            weather.override.end(2)
        }

        const label = this.t.climateNames[presetId] || presetId
        this.showToast(this.t.toastClimate, label)
        this.refreshHudStatic()
    }

    deployContract(contractId)
    {
        const idx = contractsData.findIndex(item => item.id === contractId)
        if(idx === -1)
            return false

        this.contractIndex = idx
        const contract = contractsData[idx]
        this.activeContract = contract
        this.interceptPhase = 'idle'
        this.sampleSeconds = 0
        this.relayIndex = 0
        this.relayTimeLeft = 0
        this.hasTarget = false

        const localizedTitle = this.t.contractTitles[contract.id] || contract.title

        if(contract.type === 'intercept')
        {
            this.interceptPhase = 'sample'
            this.sampleTargetSeconds = 10
            if(!this.game.tornado.running)
                this.game.tornado.start(true)
            this.beaconColorUniform.value.set('#36ffd2')
            this.showToast(this.t.toastDeployed, localizedTitle)
        }
        else if(contract.type === 'relay')
        {
            if(contract.preset)
                this.applyClimatePreset(contract.preset)
            this.relayIndex = 0
            this.relayTimeLeft = contract.timeLimit || 85
            this.beaconColorUniform.value.set('#ffd15c')
            this.updateRelayTarget()
            this.showToast(this.t.toastDeployed, localizedTitle)
        }
        else if(contract.type === 'circuit')
        {
            this.showToast(this.t.toastDeployed, localizedTitle)
            this.startCircuitTrial(!!contract.stormMode)
        }

        this.refreshHudStatic()
        return true
    }

    abortContract()
    {
        this.activeContract = null
        this.interceptPhase = 'idle'
        this.hasTarget = false
        this.beaconGate.visible = false
        this.navArrow.visible = false
        this.refreshHudStatic()
    }

    updateRelayTarget()
    {
        if(!this.activeContract || this.activeContract.type !== 'relay')
            return

        const sectorName = this.activeContract.waypoints[this.relayIndex]
        const respawn = this.game.respawns.getByName(sectorName) || this.game.respawns.getDefault()
        this.currentTargetPosition.set(respawn.position.x, 0, respawn.position.z)
        this.hasTarget = true
    }

    onCircuitLapFinished(durationMs, stormMode)
    {
        if(stormMode)
        {
            this.game.achievements.setProgress('circuitStormFinish', 1)
        }

        if(this.activeContract && this.activeContract.type === 'circuit' && !!this.activeContract.stormMode === !!stormMode)
        {
            const beatTarget = durationMs <= (this.activeContract.targetMs || 40000)
            const pts = (this.activeContract.rewardPoints || 250) + (beatTarget ? 120 : 0)
            const title = this.t.contractTitles[this.activeContract.id] || this.activeContract.title
            this.game.ohmygame?.addExpeditionPoints(pts, this.activeContract.id)
            this.showToast(this.t.toastComplete, `${title} (+${pts} ${this.t.scoreUnit})`)
            this.activeContract = null
            this.hasTarget = false
            this.refreshHudStatic()
        }
        else
        {
            this.game.ohmygame?.addExpeditionPoints(stormMode ? 120 : 80)
        }
    }

    completeInterceptContract()
    {
        const contract = this.activeContract
        const pts = 350
        const title = this.t.contractTitles[contract?.id] || 'EF4 Intercept'

        this.game.achievements.setProgress('stormIntercept', 1)
        if(this.game.ohmygame)
        {
            this.game.ohmygame.profile.stats.coresCaptured = (this.game.ohmygame.profile.stats.coresCaptured || 0) + 1
            this.game.ohmygame.addExpeditionPoints(pts, contract?.id || 'ef4-intercept', 'interceptsCompleted')
        }
        this.updateAltarCounter()

        if(this.game.world.confetti)
        {
            this.game.world.confetti.pop(this.game.player.position.clone())
            this.game.world.confetti.pop(this.game.player.position.clone().add(new THREE.Vector3(1.5, 0, 1.5)))
        }
        this.game.achievements.sounds?.achieve?.play()
        this.showToast(this.t.toastComplete, `${title} (+${pts} ${this.t.scoreUnit})`)

        this.activeContract = null
        this.interceptPhase = 'idle'
        this.hasTarget = false
        this.beaconGate.visible = false
        this.navArrow.visible = false
        this.refreshHudStatic()
    }

    completeRelayContract()
    {
        const contract = this.activeContract
        const bonus = Math.max(0, Math.round(this.relayTimeLeft * 3))
        const pts = (contract?.rewardPoints || 280) + bonus
        const title = this.t.contractTitles[contract?.id] || 'Beacon Relay'

        this.game.achievements.setProgress('beaconRelay', 1)
        this.game.ohmygame?.addExpeditionPoints(pts, contract?.id || 'relay', 'relaysCompleted')

        if(this.game.world.confetti)
        {
            this.game.world.confetti.pop(this.game.player.position.clone())
        }
        this.game.achievements.sounds?.achieve?.play()
        this.showToast(this.t.toastComplete, `${title} (+${pts} ${this.t.scoreUnit})`)

        this.activeContract = null
        this.hasTarget = false
        this.beaconGate.visible = false
        this.navArrow.visible = false
        this.refreshHudStatic()
    }

    showToast(headline, subtitle)
    {
        if(this.isCoverMode || !this.game.notifications)
            return

        const html = /* html */`
            <div class="top">
                <div class="title">${headline}</div>
            </div>
            <div class="bottom">
                <div class="description">${subtitle}</div>
            </div>
        `
        this.game.notifications.show(html, 'expedition', 4)
    }

    stageCoverShot()
    {
        // Mute audio and skip intro gate for deterministic 1280x720 cover capture
        this.game.audio.mute.activate()

        const hero = document.createElement('div')
        hero.className = 'sc-cover-hero'
        hero.innerHTML = `
            <div class="sc-cover-kicker">3D WEBGPU · FOUR-SEASON EXPEDITION</div>
            <h1 class="sc-cover-title">STORM CHASERS</h1>
            <div class="sc-cover-sub">四季追风岛 · EF4 VORTEX &amp; CIRCUIT TRIALS</div>
        `
        this.game.domElement.appendChild(hero)

        const runStage = () =>
        {
            // Unlock world visibility immediately without calling intro.destroy() before setText()
            this.game.reveal.distance.value = 99999
            this.game.world.step(2)
            if(this.game.world.grid?.mesh)
                this.game.world.grid.mesh.visible = false
            else if(this.game.world.grid?.destroy)
            {
                try { this.game.world.grid.destroy() } catch {}
            }
            if(this.game.world.intro)
            {
                if(this.game.world.intro.circle?.mesh)
                    this.game.world.intro.circle.mesh.visible = false
                if(this.game.world.intro.label)
                    this.game.world.intro.label.visible = false
            }
            if(this.game.world.areas?.altar)
            {
                this.game.world.areas.altar.updateText?.('')
                if(this.game.world.areas.altar.counter?.label)
                    this.game.world.areas.altar.counter.label.visible = false
            }

            // Apply unlocked flame/expedition shader coat for hero shot
            this.game.world.visualVehicle?.paints?.changeTo?.('flames')

            // Set crisp golden-hour coastal supercell atmosphere (zero magenta/purple)
            this.game.yearCycles.override.start({ progress: 0.62 }, 0)
            this.game.weather.override.start({
                temperature: 17,
                humidity: 0.82,
                electricField: 0.55,
                clouds: 0.78,
                wind: 0.92
            }, 0)
            this.game.dayCycles.override.start({
                progress: 0.72,
                lightColor: new THREE.Color('#ffd599'),
                lightIntensity: 1.85,
                shadowColor: new THREE.Color('#1e3f63'),
                fogColorA: new THREE.Color('#4793b8'),
                fogColorB: new THREE.Color('#16324f'),
                fogNearRatio: 0.44,
                fogFarRatio: 1.45
            }, 0)

            // Frame sunlit rover on right-foreground road facing unobstructed EF4 vortex on open plaza
            const landing = this.game.respawns.getByName('landing') || this.game.respawns.getDefault()
            const carPos = new THREE.Vector3(landing.position.x + 3.8, 1.05, landing.position.z + 2.6)
            const tornadoPos = new THREE.Vector3(landing.position.x - 10.8, 0, landing.position.z - 6.8)

            this.game.tornado.running = true
            this.game.tornado.strength = 1
            this.game.tornado.coverLockPosition = tornadoPos.clone()
            this.game.tornado.position.copy(tornadoPos)

            this.samplingRing.visible = true
            this.samplingRing.position.set(tornadoPos.x, 0.14, tornadoPos.z)
            this.ringColorUniform.value.set('#36ffd2')

            // Pose rover dynamically angled toward the luminous EF4 storm funnel
            const heading = Math.atan2(tornadoPos.x - carPos.x, tornadoPos.z - carPos.z) - 0.18
            this.game.physicalVehicle.moveTo(carPos, heading)
            this.game.physicalVehicle.deactivate()

            // Snap fov=25 cinematic camera immediately (bypassing 1.5s GSAP tween & DOF blur)
            const camPos = new THREE.Vector3(landing.position.x + 15.2, 11.4, landing.position.z + 21.6)
            const camTarget = new THREE.Vector3(landing.position.x - 2.3, 1.55, landing.position.z + 0.3)
            this.game.view.cinematic.start(camPos, camTarget)
            gsap.killTweensOf(this.game.view.cinematic)
            this.game.view.cinematic.progress = 1
            if(this.game.rendering?.cheapDOFPass?.strength)
            {
                gsap.killTweensOf(this.game.rendering.cheapDOFPass.strength)
                this.game.rendering.cheapDOFPass.strength.value = 0
            }

            // Wait 14 rendered frames so KTX textures, foliage instances, and tornado particles settle
            let frames = 0
            const waitFrames = () =>
            {
                frames++
                if(frames >= 14)
                {
                    this.game.ticker.events.off('tick', waitFrames)
                    document.documentElement.dataset.coverReady = 'true'
                    setTimeout(() =>
                    {
                        this.game.rendering?.renderer?.setAnimationLoop(null)
                    }, 60)
                }
            }
            this.game.ticker.events.on('tick', waitFrames, 999)
        }

        this.game.ticker.wait(3, runStage)
    }

    update()
    {
        if(this.isCoverMode)
            return

        const dt = this.game.ticker.deltaScaled
        const playerPos = this.game.player.position
        const tornado = this.game.tornado
        const circuitRunning = this.game.world?.areas?.circuit?.state === 3 || this.game.world?.areas?.circuit?.state === 2

        // Hide HUD during intro, open menus, or open modals
        const menuOpen = !!this.game.menu?.current
        const modalOpen = !!this.game.modals?.current
        const introActive = (this.game.reveal?.step ?? 0) < 1
        if(this.hud?.root)
        {
            if(introActive || menuOpen || modalOpen)
                this.hud.root.classList.add('is-hidden')
            else
                this.hud.root.classList.remove('is-hidden')
        }

        // Update Tornado 3D sampling ring
        if(tornado && tornado.strength > 0.05 && !circuitRunning)
        {
            this.samplingRing.visible = true
            this.samplingRing.position.set(tornado.position.x, 0.12, tornado.position.z)

            const dist = Math.hypot(tornado.position.x - playerPos.x, tornado.position.z - playerPos.z)
            const flipped = !!this.game.physicalVehicle?.upsideDown?.active
            if(dist < 5.5 || flipped)
                this.ringColorUniform.value.set('#ff4b6b')
            else if(dist >= 7 && dist <= 16)
                this.ringColorUniform.value.set('#ffd15c')
            else if(dist <= 22)
                this.ringColorUniform.value.set('#36ffd2')
            else
                this.ringColorUniform.value.set('#58a6ff')
        }
        else
        {
            this.samplingRing.visible = false
        }

        // Active Contract Logic
        let progressRatio = 0
        let pctText = ''
        let hintText = this.t.idleHint
        let hintDanger = false

        if(this.activeContract)
        {
            if(this.activeContract.type === 'intercept')
            {
                if(!tornado.running)
                    tornado.start(true)

                if(this.interceptPhase === 'sample')
                {
                    this.currentTargetPosition.copy(tornado.position)
                    this.hasTarget = true
                    this.beaconGate.visible = false

                    const dist = Math.hypot(tornado.position.x - playerPos.x, tornado.position.z - playerPos.z)
                    const flipped = !!this.game.physicalVehicle?.upsideDown?.active

                    if(flipped || dist < 5.5)
                    {
                        hintText = this.t.phaseDanger
                        hintDanger = true
                    }
                    else if(dist <= 22 && tornado.strength > 0.25)
                    {
                        const rate = (dist >= 7 && dist <= 16) ? 1.8 : 1.0
                        this.sampleSeconds = Math.min(this.sampleTargetSeconds, this.sampleSeconds + dt * rate)
                        hintText = `${this.t.phaseSample} · ${dist.toFixed(1)}m`
                    }
                    else
                    {
                        hintText = `${this.t.phaseApproach} · ${dist.toFixed(0)}m`
                    }

                    progressRatio = this.sampleSeconds / this.sampleTargetSeconds
                    pctText = `${Math.round(progressRatio * 100)}%`

                    if(this.sampleSeconds >= this.sampleTargetSeconds)
                    {
                        this.interceptPhase = 'return'
                        const hq = this.game.respawns.getByName('landing') || this.game.respawns.getDefault()
                        this.currentTargetPosition.set(hq.position.x, 0, hq.position.z)
                        this.beaconColorUniform.value.set('#36ffd2')
                        this.game.world.areas?.circuit?.sounds?.checkpoint?.play(4)
                    }
                }
                else if(this.interceptPhase === 'return')
                {
                    this.hasTarget = true
                    this.beaconGate.visible = true
                    this.beaconGate.position.copy(this.currentTargetPosition)
                    progressRatio = 1
                    pctText = '100%'

                    const distHq = Math.hypot(
                        this.currentTargetPosition.x - playerPos.x,
                        this.currentTargetPosition.z - playerPos.z
                    )
                    hintText = `${this.t.phaseReturn} (${distHq.toFixed(0)}m)`

                    if(distHq < 7.5)
                    {
                        this.completeInterceptContract()
                    }
                }
            }
            else if(this.activeContract.type === 'relay')
            {
                this.relayTimeLeft -= dt
                if(this.relayTimeLeft <= 0)
                {
                    const title = this.t.contractTitles[this.activeContract.id] || this.activeContract.title
                    this.showToast(this.t.toastFailed, title)
                    this.abortContract()
                }
                else
                {
                    this.beaconGate.visible = true
                    this.beaconGate.position.copy(this.currentTargetPosition)

                    const total = this.activeContract.waypoints.length
                    const sectorKey = this.activeContract.waypoints[this.relayIndex]
                    const sectorLabel = this.t.sectors[sectorKey] || sectorKey
                    progressRatio = this.relayIndex / total
                    pctText = `${this.relayIndex}/${total}`
                    hintText = this.t.relayStep(this.relayIndex + 1, total, sectorLabel, Math.ceil(this.relayTimeLeft))
                    hintDanger = this.relayTimeLeft < 15

                    const dist = Math.hypot(
                        this.currentTargetPosition.x - playerPos.x,
                        this.currentTargetPosition.z - playerPos.z
                    )
                    if(dist < 7.5)
                    {
                        this.relayIndex++
                        this.game.world.areas?.circuit?.sounds?.checkpoint?.play(this.relayIndex + 1)
                        if(this.game.world.confetti)
                            this.game.world.confetti.pop(this.currentTargetPosition.clone())

                        if(this.relayIndex >= total)
                        {
                            this.completeRelayContract()
                        }
                        else
                        {
                            this.updateRelayTarget()
                        }
                    }
                }
            }
            else if(this.activeContract.type === 'circuit')
            {
                this.beaconGate.visible = false
                this.hasTarget = false
                const targetSec = Math.round((this.activeContract.targetMs || 40000) / 1000)
                hintText = this.t.circuitStep(!!this.activeContract.stormMode, targetSec)
                progressRatio = circuitRunning ? 0.5 : 0.1
                pctText = this.activeContract.stormMode ? 'STORM' : 'DRY'
            }
        }
        else
        {
            this.beaconGate.visible = false
            this.hasTarget = false
        }

        // Hovering 3D Navigation Arrow above rover
        if(this.hasTarget && !circuitRunning)
        {
            const dx = this.currentTargetPosition.x - playerPos.x
            const dz = this.currentTargetPosition.z - playerPos.z
            const dist = Math.hypot(dx, dz)
            if(dist > 8)
            {
                this.navArrow.visible = true
                const bob = Math.sin(this.game.ticker.elapsed * 4) * 0.12
                this.navArrow.position.set(playerPos.x, Math.max(2.6, playerPos.y + 2.2) + bob, playerPos.z)
                this.navArrow.rotation.y = Math.atan2(dx, dz)
            }
            else
            {
                this.navArrow.visible = false
            }
        }
        else
        {
            this.navArrow.visible = false
        }

        // Throttle DOM HUD updates to ~6 Hz
        if(this.game.ticker.elapsed - this.lastHudTick > 0.16 && this.hud)
        {
            this.lastHudTick = this.game.ticker.elapsed

            const yearProg = ((this.game.yearCycles.progress % 1) + 1) % 1
            const seasonIdx = Math.min(3, Math.floor(yearProg * 4))
            const seasonName = this.t.seasons[seasonIdx]
            const tempC = Math.round(this.game.weather.temperature.value)
            const windPct = Math.round(this.game.weather.wind.value * 100)
            this.hud.weather.textContent = `${seasonName} · ${tempC}°C · 💨 ${windPct}%`

            if(this.activeContract)
            {
                this.hud.title.textContent = this.t.contractTitles[this.activeContract.id] || this.activeContract.title
                this.hud.pct.textContent = pctText
                this.hud.track.style.display = 'block'
                this.hud.fill.style.width = `${Math.round(Math.max(4, Math.min(1, progressRatio) * 100))}%`
                this.hud.abortBtn.style.display = 'inline-block'
            }
            else
            {
                this.hud.title.textContent = this.t.idleTitle
                this.hud.pct.textContent = tornado?.running ? '🌪️ EF4' : ''
                this.hud.track.style.display = 'none'
                this.hud.abortBtn.style.display = 'none'
            }

            this.hud.hint.textContent = hintText
            this.hud.hint.classList.toggle('is-danger', hintDanger)
            this.hud.tornadoBtn.textContent = tornado?.running ? this.t.btnTornadoOn : this.t.btnTornadoOff
        }
    }
}
