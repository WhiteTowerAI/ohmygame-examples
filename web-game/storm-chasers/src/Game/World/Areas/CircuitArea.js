import * as THREE from 'three/webgpu'
import { Game } from '../../Game.js'
import { segmentCircleIntersection } from '../../utilities/maths.js'
import { InteractivePoints } from '../../InteractivePoints.js'
import gsap from 'gsap'
import { Player } from '../../Player.js'
import { MeshDefaultMaterial } from '../../Materials/MeshDefaultMaterial.js'
import { add, color, float, Fn, mix, normalGeometry, positionGeometry, rotateUV, sin, texture, uniform, uv, vec2, vec4 } from 'three/tsl'
import { InputFlag } from '../../InputFlag.js'
import { Area } from './Area.js'
import { timeToRaceString } from '../../utilities/time.js'
import { BOARD_CIRCUIT_DRY, BOARD_CIRCUIT_STORM } from '../../OhMyGameBridge.js'

export class CircuitArea extends Area
{
    static STATE_PENDING = 1
    static STATE_STARTING = 2
    static STATE_RUNNING = 3
    static STATE_ENDING = 4

    constructor(model)
    {
        super(model)

        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '🛞 Circuit',
                expanded: false,
            })
        }

        this.state = CircuitArea.STATE_PENDING
        this.stormMode = false
        this.lastFinishedDurationMs = 0

        this.setSounds()
        this.setStartPosition()
        this.setStartingLights()
        this.setTimer()
        this.setCheckpoints()
        this.setResetObjects()
        this.setObstacles()
        this.setRoad()
        this.setRails()
        this.setInteractivePoint()
        this.setStartAnimation()
        this.setRespawn()
        this.setBounds()
        this.setAirDancers()
        this.setBanners()
        this.setMenu()
        this.setEndModal()
        this.setLeaderboard()
        this.setResetTime()
        this.setPodium()
        this.setData()
        this.setAchievement()

        this.game.materials.getFromName('circuitBrand').map.minFilter = THREE.LinearFilter
        this.game.materials.getFromName('circuitBrand').map.magFilter = THREE.LinearFilter
    }

    setStormMode(stormActive = false)
    {
        this.stormMode = !!stormActive

        if(this.menu?.dryModeBtn && this.menu?.stormModeBtn)
        {
            this.menu.dryModeBtn.classList.toggle('is-active-mode', !this.stormMode)
            this.menu.stormModeBtn.classList.toggle('is-active-mode', this.stormMode)
        }

        this.resetTime.draw(this.stormMode ? 'STORM LAP' : 'DRY LAP')
        this.syncBoardView()
    }

    async syncBoardView()
    {
        const bridge = this.game.ohmygame
        if(!bridge)
            return

        const board = this.stormMode ? BOARD_CIRCUIT_STORM : BOARD_CIRCUIT_DRY
        const cached = bridge.boardCache.get(board)
        const rows = cached || await bridge.fetchCircuitRows(this.stormMode)

        this.leaderboard.update(rows)
        this.menu.updateLeaderboard(rows)

        const bestMs = this.stormMode ? bridge.records?.bestStormLapMs : bridge.records?.bestDryLapMs
        if(this.menu.resetTimeElement)
        {
            const bestText = bestMs ? `PB ${timeToRaceString(bestMs / 1000)}` : 'No PB yet'
            const modeLabel = this.stormMode ? 'Storm Board (circuit.storm_ms)' : 'Dry Board (circuit.dry_ms)'
            this.menu.resetTimeElement.textContent = `${modeLabel} · ${bestText}`
        }
    }

    setSounds()
    {
        this.sounds = {}

        this.sounds.countdown1 = this.game.audio.register({
            path: 'sounds/circuit/countdown/Game Start Countdown 31-1.mp3',
            autoplay: false,
            loop: false,
            volume: 0.5,
            antiSpam: 0.1
        })

        this.sounds.countdown2 = this.game.audio.register({
            path: 'sounds/circuit/countdown/Game Start Countdown 31-2.mp3',
            autoplay: false,
            loop: false,
            volume: 0.5,
            antiSpam: 0.1
        })

        this.sounds.checkpoint = this.game.audio.register({
            path: 'sounds/circuit/checkpoint/Win Score 1.mp3',
            autoplay: false,
            loop: false,
            volume: 0.5,
            antiSpam: 0.1,
            onPlay: (item, reachedCount) =>
            {
                item.rate = 1 + (reachedCount - 1) * 0.06
            }
        })

        this.sounds.finish = this.game.audio.register({
            path: 'sounds/circuit/finish/Big Win Fanfare 2.mp3',
            autoplay: false,
            loop: false,
            volume: 0.5,
            antiSpam: 0.1
        })

        this.sounds.applause = this.game.audio.register({
            path: 'sounds/circuit/applause/huge win.mp3',
            autoplay: false,
            loop: false,
            volume: 0.5,
            antiSpam: 0.1
        })
    }

    setStartPosition()
    {
        const baseStart = this.references.items.get('start')[0]

        this.startPosition = {}
        this.startPosition.position = baseStart.position.clone()
        this.startPosition.rotation = baseStart.rotation.y
    }

    setStartingLights()
    {
        this.startingLights = {}
        this.startingLights.mesh = this.references.items.get('startingLights')[0]
        this.startingLights.mesh.visible = false
        this.startingLights.redMaterial = this.game.materials.getFromName('emissiveOrangeRadialGradient')
        this.startingLights.greenMaterial = this.game.materials.getFromName('emissiveGreenRadialGradient')
        this.startingLights.baseZ = this.startingLights.mesh.position.z

        this.startingLights.reset = () =>
        {
            this.startingLights.mesh.visible = false
            this.startingLights.mesh.material = this.startingLights.redMaterial
        }
    }

    setTimer()
    {
        this.timer = {}

        this.timer.visible = true
        this.timer.startTime = 0
        this.timer.elapsedTime = 0
        this.timer.running = false
        this.timer.group = this.references.items.get('timer')[0]
        this.timer.group.rotation.y = Math.PI * 0.1
        this.timer.group.visible = false
        this.timer.defaultPosition = this.timer.group.position.clone()

        {
            this.timer.digits = {}
            this.timer.digits.ratio = 6
            this.timer.digits.height = 32
            this.timer.digits.width = 32 * 6

            const font = `700 ${this.timer.digits.height}px "Nunito"`
            const canvas = document.createElement('canvas')
            const context = canvas.getContext('2d')
            context.font = font

            canvas.width = this.timer.digits.height * this.timer.digits.ratio
            canvas.height = this.timer.digits.height

            context.fillStyle = '#000000'
            context.fillRect(0, 0, canvas.width, canvas.height)

            context.font = font
            context.fillStyle = '#ffffff'
            context.textAlign = 'center'
            context.textBaseline = 'middle'
            context.fillText('00:00:000', this.timer.digits.width * 0.5, this.timer.digits.height * 0.5)
            this.timer.digits.context = context

            const tex = new THREE.Texture(canvas)
            tex.minFilter = THREE.LinearFilter
            tex.magFilter = THREE.LinearFilter
            tex.generateMipmaps = false
            this.timer.digits.texture = tex

            const geometry = new THREE.PlaneGeometry(this.timer.digits.ratio, 1)
            const material = new THREE.MeshBasicNodeMaterial({
                alphaMap: this.timer.digits.texture,
                alphaTest: 0.5
            })
            const mesh = new THREE.Mesh(geometry, material)
            mesh.scale.setScalar(0.5)
            this.timer.group.add(mesh)
        }

        this.timer.write = (text) =>
        {
            this.timer.digits.context.fillStyle = '#000000'
            this.timer.digits.context.fillRect(0, 0, this.timer.digits.width, this.timer.digits.height)

            this.timer.digits.context.fillStyle = '#ffffff'
            this.timer.digits.context.fillText(text, this.timer.digits.width * 0.5, this.timer.digits.height * 0.5)

            this.timer.digits.texture.needsUpdate = true
        }

        this.timer.show = () =>
        {
            this.timer.visible = true
            this.timer.write('00:00:000')
            this.timer.group.position.copy(this.game.player.position)
            this.timer.group.position.y = 2.5
            this.timer.group.scale.setScalar(1)
            this.timer.group.visible = true
        }

        this.timer.hide = () =>
        {
            const value = { scale: 1 }
            gsap.to(
                value,
                {
                    scale: 0,
                    duration: 1,
                    ease: 'back.in(2)',
                    onUpdate: () =>
                    {
                        this.timer.group.scale.setScalar(value.scale)
                    }
                }
            )
            this.timer.visible = false
        }

        this.timer.start = () =>
        {
            this.timer.running = true
            this.timer.startTime = this.game.ticker.elapsed
        }

        this.timer.end = () =>
        {
            this.timer.running = false
            this.timer.elapsedTime = this.game.ticker.elapsed - this.timer.startTime

            const formattedTime = timeToRaceString(this.timer.elapsedTime)
            this.timer.write(formattedTime)

            this.endModal.timeElement.textContent = formattedTime
        }

        this.timer.update = () =>
        {
            const target = new THREE.Vector3()

            if(this.state === CircuitArea.STATE_PENDING)
            {
                target.x = this.timer.defaultPosition.x
                target.y = 2.5
                target.z = this.timer.defaultPosition.z
            }
            else
            {
                target.x = this.game.player.position.x - 2
                target.y = 2.5
                target.z = this.game.player.position.z + 1
            }

            this.timer.group.position.lerp(target, this.game.ticker.deltaScaled * 5)

            if(this.timer.running)
            {
                this.timer.elapsedTime = this.game.ticker.elapsed - this.timer.startTime
                this.timer.write(timeToRaceString(this.timer.elapsedTime))
            }
        }
    }

    setCheckpoints()
    {
        this.checkpoints = {}
        this.checkpoints.items = []
        this.checkpoints.count = 0
        this.checkpoints.checkRadius = 2
        this.checkpoints.target = null
        this.checkpoints.last = null
        this.checkpoints.reachedCount = 0
        this.checkpoints.timings = []

        const baseCheckpoints = this.references.items.get('checkpoints').sort((a, b) => a.name.localeCompare(b.name))

        let i = 0
        for(const baseCheckpoint of baseCheckpoints)
        {
            const checkpoint = {}

            baseCheckpoint.rotation.reorder('YXZ')
            baseCheckpoint.visible = false

            checkpoint.index = i
            checkpoint.position = baseCheckpoint.position.clone()
            checkpoint.rotation = baseCheckpoint.rotation.y
            checkpoint.scale = baseCheckpoint.scale.x * 0.5

            checkpoint.respawnPosition = baseCheckpoint.position.clone()
            const direction = new THREE.Vector2(3, 0)
            direction.rotateAround(new THREE.Vector2(), checkpoint.rotation)
            checkpoint.respawnPosition.x += direction.y
            checkpoint.respawnPosition.y = 4
            checkpoint.respawnPosition.z += direction.x

            checkpoint.center = new THREE.Vector2(checkpoint.position.x, checkpoint.position.z)

            checkpoint.a = new THREE.Vector2(checkpoint.position.x - checkpoint.scale, checkpoint.position.z)
            checkpoint.b = new THREE.Vector2(checkpoint.position.x + checkpoint.scale, baseCheckpoint.position.z)

            checkpoint.a.rotateAround(checkpoint.center, -checkpoint.rotation)
            checkpoint.b.rotateAround(checkpoint.center, -checkpoint.rotation)

            checkpoint.setTarget = () =>
            {
                this.checkpoints.target = checkpoint

                this.checkpoints.doorTarget.scaleUniform.value = checkpoint.scale
                this.checkpoints.doorTarget.mesh.visible = true
                this.checkpoints.doorTarget.mesh.position.copy(checkpoint.position)
                this.checkpoints.doorTarget.mesh.rotation.y = checkpoint.rotation
                this.checkpoints.doorTarget.mesh.scale.x = checkpoint.scale
            }

            checkpoint.reach = () =>
            {
                if(checkpoint !== this.checkpoints.target)
                    return

                if(this.game.world.confetti)
                {
                    this.game.world.confetti.pop(new THREE.Vector3(checkpoint.a.x, 0, checkpoint.a.y))
                    this.game.world.confetti.pop(new THREE.Vector3(checkpoint.b.x, 0, checkpoint.b.y))
                }

                this.checkpoints.doorReached.scaleUniform.value = checkpoint.scale
                this.checkpoints.doorReached.mesh.visible = true
                this.checkpoints.doorReached.mesh.position.copy(checkpoint.position)
                this.checkpoints.doorReached.mesh.rotation.y = checkpoint.rotation
                this.checkpoints.doorReached.mesh.scale.x = checkpoint.scale

                this.checkpoints.last = checkpoint
                this.checkpoints.reachedCount++

                this.sounds.checkpoint.play(this.checkpoints.reachedCount)
                this.checkpoints.timings.push(Math.round(this.timer.elapsedTime * 1000))

                if(this.checkpoints.reachedCount === this.checkpoints.count + 2)
                {
                    this.finish()
                }
                else
                {
                    const newTarget = this.checkpoints.items[this.checkpoints.reachedCount % (this.checkpoints.count + 1)]
                    newTarget.setTarget()
                }
            }

            this.checkpoints.count = this.checkpoints.items.length
            this.checkpoints.items.push(checkpoint)
            i++
        }

        const doorIntensity = uniform(2)
        const doorOutputColor = Fn(([ doorColor, doorScale ]) =>
        {
            const baseUv = uv()
            const squaredUV = baseUv.toVar()
            squaredUV.y.subAssign(this.game.ticker.elapsedScaledUniform.mul(0.2))
            squaredUV.mulAssign(vec2(doorScale, 1).mul(2))

            const stripes = squaredUV.x.add(squaredUV.y).fract().step(0.5)
            const alpha = baseUv.y.oneMinus().mul(stripes)

            return vec4(doorColor.mul(doorIntensity), alpha)
        })

        const doorGeometry = new THREE.PlaneGeometry(2, 2)

        {
            this.checkpoints.doorTarget = {}
            this.checkpoints.doorTarget.scaleUniform = uniform(2)
            this.checkpoints.doorTarget.color = uniform(color('#32ffc1'))

            const material = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide })
            material.outputNode = doorOutputColor(this.checkpoints.doorTarget.color, this.checkpoints.doorTarget.scaleUniform)

            const mesh = new THREE.Mesh(doorGeometry, material)
            mesh.scale.x = 1
            mesh.castShadow = false
            mesh.receiveShadow = false
            mesh.visible = false
            this.game.scene.add(mesh)

            this.checkpoints.doorTarget.mesh = mesh
        }

        {
            this.checkpoints.doorReached = {}
            this.checkpoints.doorReached.scaleUniform = uniform(2)
            this.checkpoints.doorReached.color = uniform(color('#cbff62'))

            const material = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide })
            material.outputNode = doorOutputColor(this.checkpoints.doorReached.color, this.checkpoints.doorReached.scaleUniform)

            const mesh = new THREE.Mesh(doorGeometry, material)
            mesh.scale.x = 1
            mesh.castShadow = false
            mesh.receiveShadow = false
            mesh.visible = false
            this.game.scene.add(mesh)

            this.checkpoints.doorReached.mesh = mesh
        }
    }

    setResetObjects()
    {
        this.resetObjects = {}
        this.resetObjects.items = []

        const baseObjects = this.references.items.get('objects')
        for(const baseObject of baseObjects)
        {
            this.resetObjects.items.push(baseObject.userData.object)
        }

        this.resetObjects.reset = () =>
        {
            for(const object of this.resetObjects.items)
                this.game.objects.resetObject(object)
        }
    }

    setObstacles()
    {
        this.obstacles = {}
        this.obstacles.items = []

        const baseObstacles = this.references.items.get('obstacles')

        let i = 0
        for(const baseObstacle of baseObstacles)
        {
            const obstacle = {}
            obstacle.object = baseObstacle.userData.object
            obstacle.osciliationOffset = -i * 1
            obstacle.basePosition = obstacle.object.visual.object3D.position.clone()
            this.obstacles.items.push(obstacle)
            i++
        }
    }

    setRoad()
    {
        this.roadBody = this.references.items.get('road')[0].userData.object.physical.body
        this.roadBody.setEnabled(false)
    }

    setRails()
    {
        this.rails = {}

        const railsMesh = this.references.items.get('rails')[0]
        railsMesh.material = railsMesh.material.clone()
        railsMesh.material.side = THREE.DoubleSide

        this.rails.object = railsMesh.userData.object

        this.rails.activate = () =>
        {
            this.game.objects.enable(this.rails.object)
        }

        this.rails.deactivate = () =>
        {
            this.game.objects.disable(this.rails.object)
        }

        this.rails.deactivate()
    }

    setInteractivePoint()
    {
        this.interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('interactivePoint')[0].position,
            'Time Trial',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                const sound = this.game.audio.groups.get('click')
                if(sound)
                    sound.play(true)

                this.restart()
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems([ 'interact' ])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems([ 'interact' ])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems([ 'interact' ])
            }
        )
    }

    setStartAnimation()
    {
        this.startAnimation = {}
        this.startAnimation.timeline = gsap.timeline({ paused: true })
        this.startAnimation.interDuration = 1.4
        this.startAnimation.endCallback = null

        this.startAnimation.timeline.add(() =>
        {
            this.sounds.countdown1.play()
            this.startingLights.mesh.visible = true
            this.startingLights.mesh.position.z = this.startingLights.baseZ + 0.01
        })
        this.startAnimation.timeline.add(gsap.delayedCall(this.startAnimation.interDuration, () =>
        {
            this.sounds.countdown1.play()
            this.startingLights.mesh.position.z = this.startingLights.baseZ + 0.02
        }))
        this.startAnimation.timeline.add(gsap.delayedCall(this.startAnimation.interDuration, () =>
        {
            this.sounds.countdown1.play()
            this.startingLights.mesh.position.z = this.startingLights.baseZ + 0.03
        }))
        this.startAnimation.timeline.add(gsap.delayedCall(this.startAnimation.interDuration, () =>
        {
            this.sounds.countdown2.play()
            this.startingLights.mesh.material = this.startingLights.greenMaterial

            if(typeof this.startAnimation.endCallback === 'function')
                this.startAnimation.endCallback()
        }))
        this.startAnimation.timeline.add(gsap.delayedCall(this.startAnimation.interDuration, () => {}))

        this.startAnimation.start = (endCallback) =>
        {
            this.startAnimation.endCallback = endCallback
            this.startAnimation.timeline.seek(0)
            this.startAnimation.timeline.play()
        }
    }

    setRespawn()
    {
        this.game.inputs.addActions([
            { name: 'circuitRestart', categories: [ 'racing' ], keys: [ 'Keyboard.KeyR', 'Gamepad.select' ] },
        ])

        this.game.inputs.events.on('circuitRestart', (action) =>
        {
            if(action.active)
                this.restart()
        })
    }

    respawn()
    {
        if(this.state !== CircuitArea.STATE_RUNNING)
            return

        this.game.player.state = Player.STATE_LOCKED

        const position = new THREE.Vector3()
        let rotation = 0

        if(this.checkpoints.last)
        {
            position.copy(this.checkpoints.last.respawnPosition)
            rotation = this.checkpoints.last.rotation + Math.PI * 0.5
        }
        else
        {
            position.copy(this.startPosition.position)
            rotation = this.startPosition.rotation
        }

        this.game.overlay.show(() =>
        {
            gsap.delayedCall(1.5, () =>
            {
                this.game.player.state = Player.STATE_DEFAULT
            })

            this.game.physicalVehicle.moveTo(position, rotation)
            this.game.overlay.hide()
        })
    }

    setBounds()
    {
        this.bounds = {}
        this.bounds.threshold = 0
        this.bounds.isOut = false
    }

    setAirDancers()
    {
        const baseAirDancers = this.references.items.get('airDancers')
        const height = 5
        const material = baseAirDancers[0].material.clone()

        const rotation = float(0).toVarying()
        const intensity = float(0).toVarying()

        material.positionNode = Fn(() =>
        {
            const newPosition = positionGeometry.toVar()
            const localTime = this.game.ticker.elapsedScaledUniform

            intensity.assign(
                localTime
                    .mul(0.34)
                    .sub(positionGeometry.y.div(height * 2))
                    .fract()
                    .sub(0.5)
                    .mul(2)
                    .abs()
            )

            const heightFade = positionGeometry.y.div(height)
            const rotation1 = sin(localTime.mul(0.678)).mul(0.7)
            const rotation2 = sin(localTime.mul(1.4)).mul(0.35)
            const rotation3 = sin(localTime.mul(2.4)).mul(0.2)
            rotation.assign(add(rotation1, rotation2, rotation3).mul(heightFade).mul(intensity).mul(this.game.wind.strength.remap(0, 1, 0.25, 1)))

            newPosition.xy.assign(rotateUV(newPosition.xy, rotation, vec2(0, 0)))
            return newPosition
        })()

        material.normalNode = Fn(() =>
        {
            const newNormalGeometry = normalGeometry.toVar()
            newNormalGeometry.xy.assign(rotateUV(newNormalGeometry.xy, rotation, vec2(0)))
            return newNormalGeometry
        })()

        for(const baseAirDancer of baseAirDancers)
        {
            baseAirDancer.material = material
        }
    }

    setBanners()
    {
        this.banners = this.references.items.get('banners')
    }

    setLeaderboard()
    {
        this.leaderboard = {}
        this.leaderboard.maxTime = 0
        this.leaderboard.scores = null
        const resolution = 512

        const font = `700 ${Math.round(resolution / 15.5)}px "Nunito"`
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        context.font = font

        canvas.width = resolution
        canvas.height = resolution

        const textTexture = new THREE.Texture(canvas)
        textTexture.minFilter = THREE.LinearFilter
        textTexture.magFilter = THREE.LinearFilter
        textTexture.colorSpace = THREE.SRGBColorSpace
        textTexture.generateMipmaps = false

        const material = new MeshDefaultMaterial({
            colorNode: color('#463F35'),
            hasWater: false,
        })

        const baseOutput = material.outputNode
        material.outputNode = Fn(() =>
        {
            const text = texture(textTexture, uv(1))
            return vec4(
                mix(
                    baseOutput.rgb,
                    text.rgb.mul(1.3),
                    text.a
                ),
                baseOutput.a
            )
        })()

        const mesh = this.references.items.get('leaderboard')[0]
        mesh.material = material

        const columsSettings = [
            { align: 'right', x: resolution * 0.11 },
            { x: resolution * 0.16 },
            { align: 'center', x: resolution * 0.45 },
            { align: 'left', x: resolution * 0.69 },
        ]
        const interline = resolution / 12

        const loadedFlags = new Map()
        const flagsWidth = 46
        const flagsHeight = 30

        this.leaderboard.update = (scores = null) =>
        {
            const draw = () =>
            {
                context.clearRect(0, 0, canvas.width, canvas.height)

                if(scores === null || scores.length === 0)
                {
                    context.font = font
                    context.fillStyle = '#ffffff'
                    context.textBaseline = 'middle'
                    context.textAlign = 'center'
                    context.fillText('READY FOR CALIBRATION', resolution * 0.5, resolution * 0.5)
                }
                else
                {
                    context.font = font
                    context.textBaseline = 'middle'

                    let rank = 1
                    const myCallsign = this.game.ohmygame?.getDisplayCallsign() || ''
                    for(const score of scores.slice(0, 10))
                    {
                        const label = String(score[0] || 'STR').slice(0, 10)
                        const isPlayer = myCallsign && label.toUpperCase() === myCallsign.toUpperCase()
                        context.fillStyle = isPlayer ? '#58ffd0' : '#ffffff'

                        context.textAlign = columsSettings[0].align
                        context.fillText(rank, columsSettings[0].x, (rank + 0.5) * interline)

                        const image = loadedFlags.get(score[1])
                        if(image)
                        {
                            context.drawImage(
                                image,
                                columsSettings[1].x,
                                (rank + 0.4) * interline - flagsHeight / 2,
                                flagsWidth,
                                flagsHeight
                            )
                        }

                        context.textAlign = columsSettings[2].align
                        context.fillText(label, columsSettings[2].x, (rank + 0.5) * interline)

                        context.textAlign = 'left'
                        context.fillText(timeToRaceString(score[2] / 1000), columsSettings[3].x, (rank + 0.5) * interline)

                        rank++
                    }
                }
                textTexture.needsUpdate = true
            }

            let flagsToLoad = 0
            const testFlagsLoaded = () =>
            {
                if(flagsToLoad === 0)
                    draw()
            }

            this.leaderboard.maxTime = 0
            this.leaderboard.scores = scores

            if(scores)
            {
                for(const score of scores)
                {
                    const countryCode = score[1]
                    if(countryCode && this.menu?.inputFlag?.countries)
                    {
                        const country = this.menu.inputFlag.countries.get(countryCode)
                        if(country && !loadedFlags.has(countryCode))
                        {
                            const image = new Image()
                            image.onload = () =>
                            {
                                flagsToLoad--
                                testFlagsLoaded()
                            }
                            image.onerror = () =>
                            {
                                flagsToLoad--
                                testFlagsLoaded()
                            }
                            image.src = country.imageUrl
                            loadedFlags.set(countryCode, image)
                            flagsToLoad++
                        }
                    }

                    if(score[2] > this.leaderboard.maxTime)
                        this.leaderboard.maxTime = score[2]
                }
            }

            testFlagsLoaded()
        }

        this.leaderboard.update([])
    }

    setResetTime()
    {
        this.resetTime = {}

        const width = 128
        const height = 32
        const font = `700 ${Math.round(height / 1.85)}px "Nunito"`

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')

        const textTexture = new THREE.Texture(canvas)
        textTexture.minFilter = THREE.LinearFilter
        textTexture.magFilter = THREE.LinearFilter
        textTexture.generateMipmaps = false

        const material = new MeshDefaultMaterial({
            colorNode: color('#463F35'),
            hasWater: false,
        })

        const baseOutput = material.outputNode
        material.outputNode = Fn(() =>
        {
            const text = texture(textTexture, uv(1)).r
            return vec4(
                mix(
                    baseOutput.rgb,
                    color('#58ffd0').mul(1.35),
                    text
                ),
                baseOutput.a
            )
        })()

        const mesh = this.references.items.get('leaderboardReset')[0]
        mesh.material = material

        this.resetTime.draw = (text = 'DRY LAP') =>
        {
            context.fillStyle = '#000000'
            context.fillRect(0, 0, canvas.width, canvas.height)

            if(text !== null)
            {
                context.fillStyle = '#ffffff'
                context.textAlign = 'center'
                context.textBaseline = 'middle'
                context.font = font
                context.fillText(text, canvas.width * 0.5, canvas.height * 0.5)
            }

            textTexture.needsUpdate = true
        }

        this.resetTime.draw('DRY LAP')
    }

    setPodium()
    {
        this.podium = {}
        this.podium.object = this.references.items.get('podium')[0].userData.object
        this.podium.confettiPositionA = this.references.items.get('podiumConfettiA')[0].position.clone()
        this.podium.confettiPositionB = this.references.items.get('podiumConfettiB')[0].position.clone()
        const respawn = this.game.respawns.getByName('circuit')
        this.podium.viewFocusPosition = respawn.position.clone()
        this.podium.viewFocusPosition.x -= 4
        this.podium.viewFocusPosition.y = 0
        this.podium.viewFocusPosition.z -= 3
        this.podium.confettiIndex = 0

        this.podium.popConfetti = () =>
        {
            if(!this.game.world.confetti)
                return

            this.game.world.confetti.pop(this.podium.confettiIndex % 2 === 0 ? this.podium.confettiPositionA : this.podium.confettiPositionB)
            this.podium.confettiIndex++

            if(!this.game.view.focusPoint.isTracking)
            {
                gsap.delayedCall(2 + Math.random() * 3, () =>
                {
                    this.podium.popConfetti()
                })
            }
        }

        this.podium.show = () =>
        {
            this.game.objects.enable(this.podium.object)
            this.game.view.focusPoint.isTracking = false
            this.game.view.focusPoint.position.copy(this.podium.viewFocusPosition)
            this.podium.popConfetti()
        }

        this.podium.hide = () =>
        {
            this.game.objects.disable(this.podium.object)
        }

        this.podium.hide()
    }

    setMenu()
    {
        this.menu = {}
        this.menu.instance = this.game.menu.items.get('circuit')
        this.menu.resetTimeElement = this.menu.instance.contentElement.querySelector('.js-reset-time')
        this.menu.leaderboardContainerElement = this.menu.instance.contentElement.querySelector('.js-leaderboard-container')
        this.menu.leaderboardElement = this.menu.leaderboardContainerElement.querySelector('.js-leaderboard tbody')
        this.menu.racingButtons = this.menu.instance.contentElement.querySelector('.js-racing-buttons')
        this.menu.dryModeBtn = this.menu.instance.contentElement.querySelector('.js-circuit-mode-dry')
        this.menu.stormModeBtn = this.menu.instance.contentElement.querySelector('.js-circuit-mode-storm')
        this.menu.launchBtn = this.menu.instance.contentElement.querySelector('.js-circuit-launch')
        this.menu.signInBtn = this.menu.instance.contentElement.querySelector('.js-circuit-signin')
        this.menu.leaderboardNeedsUpdate = false

        if(this.menu.dryModeBtn)
        {
            this.menu.dryModeBtn.addEventListener('click', (event) =>
            {
                event.preventDefault()
                this.setStormMode(false)
            })
        }

        if(this.menu.stormModeBtn)
        {
            this.menu.stormModeBtn.addEventListener('click', (event) =>
            {
                event.preventDefault()
                this.setStormMode(true)
            })
        }

        if(this.menu.launchBtn)
        {
            this.menu.launchBtn.addEventListener('click', (event) =>
            {
                event.preventDefault()
                this.game.menu.close()
                this.restart()
            })
        }

        if(this.menu.signInBtn)
        {
            this.menu.signInBtn.addEventListener('click', async (event) =>
            {
                event.preventDefault()
                try
                {
                    await this.game.ohmygame?.signIn()
                    this.updateSignInVisibility()
                    this.syncBoardView()
                }
                catch {}
            })
        }

        this.updateSignInVisibility = () =>
        {
            if(!this.menu.signInBtn)
                return
            const show = !!this.game.ohmygame?.isAuthAvailable && !this.game.ohmygame?.player
            this.menu.signInBtn.style.display = show ? 'inline-flex' : 'none'
        }

        this.menu.instance.events.on('open', () =>
        {
            this.updateSignInVisibility()
            if(this.menu.leaderboardNeedsUpdate)
                this.menu.updateLeaderboard(this.menu.leaderboardNeedsUpdate)
            this.syncBoardView()
        })

        this.menu.updateLeaderboard = (scores = null) =>
        {
            if(!this.menu.instance.isOpen)
            {
                this.menu.leaderboardNeedsUpdate = scores
                return
            }

            const list = Array.isArray(scores) ? scores : []
            let html = ''
            let rank = 1
            const myCallsign = this.game.ohmygame?.getDisplayCallsign() || ''

            for(const score of list)
            {
                let flag = ''
                if(score[1] && this.menu.inputFlag?.countries)
                {
                    const country = this.menu.inputFlag.countries.get(score[1])
                    if(country)
                        flag = /* html */`<img width="27" height="18" src="${country.imageUrl}" loading="lazy">`
                }

                const label = String(score[0] || 'STR')
                const highlight = myCallsign && label.toUpperCase() === myCallsign.toUpperCase()
                    ? ' style="color:#58ffd0;font-weight:900"'
                    : ''

                html += /* html */`
                    <tr${highlight}>
                        <td>${rank}</td>
                        <td>${flag}</td>
                        <td>${label}</td>
                        <td>${timeToRaceString(score[2] / 1000)}</td>
                    </tr>
                `
                rank++
            }

            this.menu.leaderboardElement.innerHTML = html

            if(list.length)
                this.menu.leaderboardContainerElement.classList.remove('has-no-score')
            else
                this.menu.leaderboardContainerElement.classList.add('has-no-score')

            this.menu.leaderboardNeedsUpdate = false
        }

        const restartElement = this.menu.instance.contentElement.querySelector('.js-button-restart')
        restartElement.addEventListener('click', (event) =>
        {
            event.preventDefault()
            this.restart()
            this.game.menu.close()
        })

        const endElement = this.menu.instance.contentElement.querySelector('.js-button-end')
        endElement.addEventListener('click', (event) =>
        {
            event.preventDefault()
            if(this.state === CircuitArea.STATE_RUNNING || this.state === CircuitArea.STATE_STARTING)
                this.finish(true)
            this.game.menu.close()
        })

        const controlsElement = this.menu.instance.contentElement.querySelector('.js-button-controls')
        controlsElement.addEventListener('click', (event) =>
        {
            event.preventDefault()
            this.game.menu.open('controls')
        })
    }

    setEndModal()
    {
        this.endModal = {}
        this.endModal.instance = this.game.modals.items.get('circuit-end')
        this.endModal.timeElement = this.endModal.instance.element.querySelector('.js-time')
        this.endModal.statusElement = this.endModal.instance.element.querySelector('.js-circuit-status')

        const restartElement = this.endModal.instance.element.querySelector('.js-button-restart')
        restartElement.addEventListener('click', (event) =>
        {
            event.preventDefault()
            this.restart()
            this.game.modals.close()
        })

        this.menu.inputGroup = this.endModal.instance.element.querySelector('.js-input-group')
        this.menu.input = this.menu.inputGroup.querySelector('.js-input')

        const sanitize = (text = '', trim = false) =>
        {
            let clean = text.replace(/[^a-z0-9_-]/gi, '')
            if(trim)
                clean = clean.trim()
            return clean.substring(0, 10).toUpperCase()
        }

        const updateGroup = () =>
        {
            if(this.menu.input.value.trim().length >= 2)
                this.menu.inputGroup.classList.add('is-valide')
            else
                this.menu.inputGroup.classList.remove('is-valide')
        }

        const submit = async () =>
        {
            const clean = sanitize(this.menu.input.value, true)
            if(clean.length >= 2 && this.lastFinishedDurationMs > 0)
            {
                await this.game.ohmygame?.submitCircuitLap({
                    durationMs: this.lastFinishedDurationMs,
                    stormMode: this.stormMode,
                    tag: clean,
                    countryCode: this.menu.inputFlag.country ? this.menu.inputFlag.country.code : '',
                    splits: this.checkpoints.timings
                })

                this.game.achievements.setProgress('circuitLeaderboard', 1)
                await this.syncBoardView()
                this.game.modals.close()
            }
        }

        this.menu.input.addEventListener('input', () =>
        {
            this.menu.input.value = sanitize(this.menu.input.value, false)
            updateGroup()
        })

        this.menu.inputGroup.addEventListener('submit', (event) =>
        {
            event.preventDefault()
            submit()
        })

        this.endModal.instance.events.on('open', () =>
        {
            const defaultTag = this.game.ohmygame?.getDisplayCallsign() || 'STR'
            this.menu.input.value = sanitize(defaultTag, true)
            updateGroup()
        })

        this.menu.inputFlag = new InputFlag(this.menu.inputGroup.querySelector('.js-input-flag'))
    }

    restart()
    {
        if(this.state === CircuitArea.STATE_STARTING)
            return

        this.frustum.alwaysVisible = true
        this.timer.end()
        this.state = CircuitArea.STATE_STARTING
        this.interactivePoint.hide()
        this.game.player.state = Player.STATE_LOCKED

        this.game.inputs.filters.clear()
        this.game.inputs.filters.add('racing')
        this.startAnimation.timeline.pause()

        this.game.overlay.show(() =>
        {
            this.menu.racingButtons.classList.add('is-active')

            this.game.physicalVehicle.moveTo(
                this.startPosition.position,
                this.startPosition.rotation
            )

            if(this.game.world.floor)
                this.game.world.floor.physical.body.setEnabled(false)

            this.roadBody.setEnabled(true)
            this.startingLights.reset()

            this.checkpoints.doorReached.mesh.visible = false
            this.checkpoints.doorTarget.mesh.visible = false
            this.checkpoints.items[0].setTarget()
            this.checkpoints.reachedCount = 0
            this.checkpoints.last = null
            this.checkpoints.timings = []

            this.resetObjects.reset()
            this.game.world.explosiveCrates.reset()

            // Stop roaming tornado during closed-circuit lap calibration
            if(this.game.tornado?.running)
                this.game.tornado.stop(true)

            if(this.stormMode)
            {
                // Wet Supercell Storm Track calibration
                this.game.weather.override.start(
                    {
                        temperature: 14,
                        humidity: 1,
                        electricField: 0.85,
                        clouds: 1,
                        wind: 1
                    },
                    0
                )
                this.game.dayCycles.override.start(
                    {
                        progress: 0.72,
                        fogNearRatio: 0.35,
                        fogFarRatio: 1.15
                    },
                    0
                )
            }
            else
            {
                // Clear Dry Asphalt Track calibration
                this.game.weather.override.start(
                    {
                        humidity: 0,
                        electricField: 0,
                        clouds: 0,
                        wind: 0
                    },
                    0
                )
                this.game.dayCycles.override.start(
                    {
                        progress: 0.85,
                        fogNearRatio: 0.65,
                        fogFarRatio: 1.25
                    },
                    0
                )
            }

            this.timer.show()
            this.rails.activate()
            this.podium.hide()

            this.game.overlay.hide(() =>
            {
                this.state = CircuitArea.STATE_RUNNING

                this.startAnimation.start(() =>
                {
                    this.game.player.state = Player.STATE_DEFAULT
                    this.timer.start()
                })
            })
        })
    }

    setData()
    {
        const bindBridge = () =>
        {
            const bridge = this.game.ohmygame
            if(!bridge)
                return

            bridge.events.on('ready', () => this.syncBoardView())
            bridge.events.on('leaderboardUpdate', ({ stormMode, rows }) =>
            {
                if(!!stormMode === !!this.stormMode)
                {
                    this.leaderboard.update(rows)
                    this.menu.updateLeaderboard(rows)
                }
            })
            this.syncBoardView()
        }

        if(this.game.ohmygame)
            bindBridge()
        else
            setTimeout(bindBridge, 200)
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'circuit')
        })
    }

    finish(forced = false)
    {
        if(this.state !== CircuitArea.STATE_RUNNING)
            return

        this.state = CircuitArea.STATE_ENDING

        this.timer.end()
        if(forced)
            this.timer.hide()

        const durationMs = Math.round(this.timer.elapsedTime * 1000)
        this.lastFinishedDurationMs = durationMs

        this.checkpoints.target = null
        this.checkpoints.doorTarget.mesh.visible = false

        if(!forced)
        {
            this.sounds.finish.play()
        }

        gsap.delayedCall(forced ? 1 : 3.2, () =>
        {
            this.game.overlay.show(async () =>
            {
                this.state = CircuitArea.STATE_PENDING
                this.frustum.alwaysVisible = false
                this.menu.racingButtons.classList.remove('is-active')
                this.interactivePoint.show()

                this.game.inputs.filters.clear()
                this.game.inputs.filters.add('wandering')

                const respawn = this.game.respawns.getByName('circuit')
                this.game.physicalVehicle.moveTo(respawn.position, respawn.rotation)

                if(this.game.world.floor)
                    this.game.world.floor.physical.body.setEnabled(true)

                this.roadBody.setEnabled(false)

                this.game.weather.override.end(0)
                this.game.dayCycles.override.end(0)

                this.checkpoints.doorReached.mesh.visible = false
                this.checkpoints.doorTarget.mesh.visible = false
                this.startingLights.reset()
                this.rails.deactivate()
                this.game.world.explosiveCrates.reset()

                if(!forced)
                {
                    this.podium.show()
                    this.game.achievements.setProgress('circuitFinish', 1)

                    if(this.timer.elapsedTime < 30)
                        this.game.achievements.setProgress('circuitFinishFast', 1)

                    // Immediately persist PB & submit to @ohmygame/game-sdk leaderboard
                    const result = await this.game.ohmygame?.submitCircuitLap({
                        durationMs,
                        stormMode: this.stormMode,
                        tag: this.game.ohmygame.getDisplayCallsign(),
                        countryCode: this.menu.inputFlag?.country?.code || this.game.ohmygame.profile?.countryCode || '',
                        splits: this.checkpoints.timings
                    })

                    if(result?.accepted)
                    {
                        this.game.achievements.setProgress('circuitLeaderboard', 1)
                    }

                    this.game.expedition?.onCircuitLapFinished(durationMs, this.stormMode)
                    await this.syncBoardView()

                    if(this.endModal.statusElement)
                    {
                        const boardLabel = this.stormMode ? 'Storm Circuit' : 'Dry Circuit'
                        const pbTag = result?.isPersonalBest ? 'New Personal Best!' : 'Lap Recorded'
                        const syncTag = this.game.ohmygame?.isLeaderboardCloud
                            ? 'Synced to OhMyGame Cloud'
                            : 'Saved to Local & Benchmark Board'
                        this.endModal.statusElement.textContent = `${boardLabel} · ${pbTag} · ${syncTag}`
                    }

                    gsap.delayedCall(1.5, () =>
                    {
                        this.sounds.applause.play()
                    })

                    gsap.delayedCall(0.8, () =>
                    {
                        this.endModal.instance.element.classList.add('is-top-10')
                        this.game.modals.open('circuit-end')
                    })
                }

                this.game.overlay.hide(() =>
                {
                    this.state = CircuitArea.STATE_PENDING
                })
            })
        })
    }

    update()
    {
        if(this.state === CircuitArea.STATE_RUNNING)
        {
            for(const checkpoint of this.checkpoints.items)
            {
                const intersections = segmentCircleIntersection(
                    checkpoint.a.x,
                    checkpoint.a.y,
                    checkpoint.b.x,
                    checkpoint.b.y,
                    this.game.player.position2.x,
                    this.game.player.position2.y,
                    this.checkpoints.checkRadius
                )

                if(intersections.length)
                    checkpoint.reach()
            }

            for(const obstacle of this.obstacles.items)
            {
                const newPosition = obstacle.basePosition.clone()
                const osciliation = Math.sin(this.timer.elapsedTime * 1.25 + obstacle.osciliationOffset) * 5
                newPosition.z += osciliation

                obstacle.object.physical.body.setNextKinematicTranslation(newPosition)
                obstacle.object.needsUpdate = true
            }

            if(this.game.player.position.y < this.bounds.threshold)
            {
                if(!this.bounds.isOut)
                {
                    this.bounds.isOut = true
                    this.respawn()
                }
            }
            else
            {
                this.bounds.isOut = false
            }
        }

        let i = 0
        for(const banner of this.banners)
        {
            const time = this.game.wind.localTime.value * 10 + i * 0.5
            const rotation = Math.sin(time) + Math.sin(time * 2.34) * 0.5 + Math.sin(time * 3.45) * 0.25
            banner.rotation.y = 0.5 + rotation * 0.5
            i++
        }

        this.timer.update()
    }
}
