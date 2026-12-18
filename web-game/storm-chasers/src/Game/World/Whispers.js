import * as THREE from 'three/webgpu'
import { Game } from '../Game.js'
import { attribute, Fn, hash, instanceIndex, positionGeometry, smoothstep, texture, uv, vec2, vec3, vec4 } from 'three/tsl'
import gsap from 'gsap'
import { Bubble } from './Bubble.js'
import emojiRegex from 'emoji-regex'
import { InputFlag } from '../InputFlag.js'

const SEEDED_FIELD_BEACONS = [
    { respawn: 'landing', dx: 4.5, dz: -3.5, code: 'cn', msg: 'HQ Uplink: Press C for contracts!' },
    { respawn: 'projects', dx: 2.5, dz: 3.0, code: 'us', msg: 'Forge: Pick an expedition contract' },
    { respawn: 'lab', dx: -3.0, dz: 2.5, code: 'jp', msg: 'Climate Lab: Override live weather' },
    { respawn: 'circuit', dx: 3.5, dz: -2.5, code: 'fr', msg: 'Circuit: Dry & Storm lap rankings' },
    { respawn: 'altar', dx: -3.5, dz: 3.5, code: 'gb', msg: 'Storm Altar: EF4 Core singularity' },
    { respawn: 'social', dx: 3.0, dz: 3.0, code: 'de', msg: 'Ops Plaza: Quick paint & trials' },
    { respawn: 'timeMachine', dx: -2.5, dz: -2.5, code: 'ca', msg: 'Chrono Dial: Shift island time' },
    { respawn: 'bowling', dx: 2.5, dz: -3.0, code: 'kr', msg: 'Outpost Lane: Barometric strike!' },
    { respawn: 'cookie', dx: -2.5, dz: 2.5, code: 'it', msg: 'Supply Oven: Fresh field rations' },
    { respawn: 'behindTheScene', dx: 2.8, dz: 2.8, code: 'au', msg: 'Starlight Portal: Field credits' }
]

export class Whispers
{
    constructor()
    {
        this.game = Game.getInstance()

        this.count = parseInt(import.meta.env.VITE_WHISPERS_COUNT) || 30

        this.setSounds()
        this.setFlames()
        this.setData()
        this.setBubble()
        this.setMenu()
        this.setInputs()
        this.seedFieldBeacons()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 10)
    }

    seedFieldBeacons()
    {
        let idx = 0
        for(const seed of SEEDED_FIELD_BEACONS)
        {
            const respawn = this.game.respawns.getByName(seed.respawn)
            if(!respawn)
                continue

            this.data.insert({
                id: `seed-${idx++}`,
                message: seed.msg,
                countrycode: seed.code,
                x: respawn.position.x + seed.dx,
                y: 0.2,
                z: respawn.position.z + seed.dz
            })
        }

        if(this.game.ohmygame?.records?.beacons?.length)
        {
            this.syncPlayerBeacons(this.game.ohmygame.records.beacons)
        }
    }

    syncPlayerBeacons(beacons = [])
    {
        if(!Array.isArray(beacons))
            return
        for(const beacon of beacons)
        {
            if(beacon && beacon.id && beacon.message)
                this.data.insert(beacon)
        }
    }

    setSounds()
    {
        this.sounds = {}

        this.sounds.ignite = this.game.audio.register({
            path: 'sounds/fire/ignite-1.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.1
        })

        this.sounds.flicker = this.game.audio.register({
            path: 'sounds/fire/Cloth_Movement_Hung_Clothes_Blowing_in_Wind_ODY-1520-031.mp3',
            autoplay: true,
            loop: true,
            volume: 0.5,
            positions: new THREE.Vector3(),
            distanceFade: 10
        })
    }

    setFlames()
    {
        this.revealArray = new Float32Array(this.count)
        this.revealBuffer = new THREE.InstancedBufferAttribute(this.revealArray, 1)
        this.revealBufferNeedsUpdate = true

        const beamGeometry = new THREE.PlaneGeometry(1.5, 1.5 * 2, 1, 16)
        beamGeometry.rotateY(Math.PI * 0.25)
        beamGeometry.setAttribute('aReveal', this.revealBuffer)

        const revealAttribute = attribute('aReveal', 'float')

        const beamMaterial = new THREE.MeshBasicNodeMaterial({ transparent: true, wireframe: false, depthWrite: false })
        beamMaterial.positionNode = Fn(() =>
        {
            const newPosition = positionGeometry.toVar()

            const random = hash(instanceIndex)
            const noiseStrength = uv().y.remapClamp(0.25, 1, 0, 1).mul(0.6)
            const noiseUv = vec2(random, uv().y.mul(0.5).sub(this.game.ticker.elapsedScaledUniform.mul(0.1)))
            const noise = texture(this.game.noises.perlin, noiseUv).r.sub(0.5).mul(noiseStrength)
            newPosition.x.addAssign(noise)

            return newPosition
        })()

        beamMaterial.outputNode = Fn(() =>
        {
            const baseUv = vec2(uv().x, uv().y.oneMinus())
            const mask = texture(this.game.resources.whisperFlameTexture, baseUv).r.sub(revealAttribute.oneMinus())
            const col = texture(this.game.materials.gradientTexture, vec2(0, mask))
            const alpha = smoothstep(0.05, 0.3, mask)

            return vec4(vec3(col.mul(2)), alpha.mul(revealAttribute))
        })()

        this.flames = new THREE.InstancedMesh(beamGeometry, beamMaterial, this.count)
        this.flames.renderOrder = 3
        this.flames.frustumCulled = false
        this.flames.visible = true
        this.flames.position.y = 0.25
        this.game.scene.children.splice(1, 0, this.flames)
    }

    setData()
    {
        this.data = {}
        this.data.needsUpdate = false
        this.data.items = []
        this.data.overwriteCursor = SEEDED_FIELD_BEACONS.length

        for(let i = 0; i < this.count; i++)
        {
            this.data.items.push({
                index: i,
                matrix: new THREE.Matrix4(),
                position: new THREE.Vector3(),
                available: true,
                needsUpdate: false
            })
        }

        this.data.findById = (id) =>
        {
            return this.data.items.find(_item => _item.id === id)
        }

        this.data.findAvailable = () =>
        {
            const item = this.data.items.find(_item => _item.available)

            if(item)
            {
                item.available = false
                return item
            }

            const slot = this.data.items[this.data.overwriteCursor % this.count]
            this.data.overwriteCursor++
            slot.available = false
            return slot
        }

        this.data.insert = (input) =>
        {
            let item = this.data.findById(input.id)

            if(item)
            {
                const dummy = { value: 1 }
                gsap.to(
                    dummy,
                    {
                        value: 0,
                        onUpdate: () =>
                        {
                            this.revealArray[item.index] = dummy.value
                            this.revealBufferNeedsUpdate = true
                        },
                        onComplete: () =>
                        {
                            item.message = input.message
                            item.countryCode = input.countrycode
                            item.position.set(input.x, input.y, input.z)
                            item.matrix.setPosition(item.position)
                            item.needsUpdate = true

                            if(item === this.bubble.closest)
                                this.bubble.closest = null

                            gsap.to(
                                dummy,
                                {
                                    value: 1,
                                    onUpdate: () =>
                                    {
                                        this.revealArray[item.index] = dummy.value
                                        this.revealBufferNeedsUpdate = true
                                    }
                                }
                            )
                        }
                    }
                )
            }
            else
            {
                item = this.data.findAvailable()

                if(item)
                {
                    const dummy = { value: 0 }
                    gsap.to(
                        dummy,
                        {
                            value: 1,
                            onUpdate: () =>
                            {
                                this.revealArray[item.index] = dummy.value
                                this.revealBufferNeedsUpdate = true
                            }
                        }
                    )

                    item.id = input.id
                    item.available = false
                    item.message = input.message
                    item.countryCode = input.countrycode
                    item.position.set(input.x, input.y, input.z)
                    item.matrix.setPosition(item.position)
                    item.needsUpdate = true
                }
            }
        }
    }

    setBubble()
    {
        this.bubble = {}
        this.bubble.instance = new Bubble()
        this.bubble.closest = null
        this.bubble.minDistance = 3.2
    }

    setMenu()
    {
        this.menu = {}

        this.menu.instance = this.game.menu.items.get('whispers')
        this.menu.container = this.menu.instance.contentElement
        this.menu.inputGroup = this.menu.container.querySelector('.js-input-group')
        this.menu.input = this.menu.inputGroup.querySelector('.js-input')
        this.menu.previewMessage = this.menu.instance.previewElement.querySelector('.js-preview-message')
        this.menu.previewMessageText = this.menu.previewMessage.querySelector('.js-text')
        this.menu.previewMessageFlag = this.menu.previewMessage.querySelector('.js-flag')

        const sanitize = (text = '', trim = false, limit = false, stripEmojis = false) =>
        {
            let clean = text
            if(trim)
                clean = clean.trim()
            if(stripEmojis)
                clean = clean.replace(emojiRegex(), '')
            if(limit)
                clean = clean.substring(0, 32)
            return clean
        }

        const submit = () =>
        {
            const clean = sanitize(this.menu.input.value, true, true, true)

            if(clean.length)
            {
                const beacon = {
                    id: `player-${Date.now().toString(36)}`,
                    message: clean,
                    countrycode: this.menu.inputFlag.country ? this.menu.inputFlag.country.code : '',
                    x: this.game.player.position.x,
                    y: Math.max(0.15, this.game.player.position.y),
                    z: this.game.player.position.z,
                    at: Date.now()
                }

                this.data.insert(beacon)
                this.game.ohmygame?.addPlayerBeacon(beacon)

                this.game.menu.close()
                this.game.achievements.setProgress('whisper', 1)

                gsap.delayedCall(0.3, () =>
                {
                    this.sounds.ignite.play()
                })
            }
        }

        const updateGroup = () =>
        {
            if(this.menu.input.value.trim().length)
                this.menu.inputGroup.classList.add('is-valide')
            else
                this.menu.inputGroup.classList.remove('is-valide')
        }

        this.menu.input.addEventListener('input', () =>
        {
            const clean = sanitize(this.menu.input.value, false, true, true)
            this.menu.previewMessageText.textContent = clean.length ? clean : 'Field beacon note'

            if(this.menu.input.value !== clean)
                this.menu.input.value = clean

            updateGroup()
        })

        this.menu.previewMessageText.addEventListener('input', () =>
        {
            const clean = sanitize(this.menu.previewMessageText.textContent, false, true, true)

            if(this.menu.previewMessageText.textContent !== clean)
                this.menu.previewMessageText.textContent = clean

            this.menu.input.value = clean
            updateGroup()
        })

        this.menu.previewMessageText.addEventListener('blur', () =>
        {
            const clean = sanitize(this.menu.input.value, true, true, true)
            this.menu.previewMessageText.textContent = clean !== '' ? clean : 'Field beacon note'
            updateGroup()
        })

        this.menu.previewMessageText.addEventListener('keydown', (event) =>
        {
            if(event.key === 'Enter')
            {
                event.preventDefault()
                submit()
            }
        })

        this.menu.inputGroup.addEventListener('submit', (event) =>
        {
            event.preventDefault()
            submit()
        })

        this.menu.instance.events.on('closed', () =>
        {
            this.menu.previewMessageText.textContent = 'Field beacon note'
            this.menu.input.value = ''
            updateGroup()
            this.menu.inputFlag.close()
        })

        this.menu.inputFlag = new InputFlag(this.menu.inputGroup.querySelector('.js-input-flag'))

        this.menu.inputFlag.events.on('change', (country) =>
        {
            if(country)
            {
                this.menu.previewMessageFlag.classList.add('is-visible')
                this.menu.previewMessageFlag.style.backgroundImage = `url(${country.imageUrl})`
            }
            else
            {
                this.menu.previewMessageFlag.classList.remove('is-visible')
            }
        })

        if(this.menu.inputFlag.country)
        {
            this.menu.previewMessageFlag.classList.add('is-visible')
            this.menu.previewMessageFlag.style.backgroundImage = `url(${this.menu.inputFlag.country.imageUrl})`
        }
    }

    setInputs()
    {
        this.game.inputs.addActions([
            { name: 'whisper', categories: [ 'wandering' ], keys: [ 'Keyboard.KeyT' ] },
        ])

        this.game.inputs.events.on('whisper', (action) =>
        {
            if(action.active)
                this.game.menu.open('whispers')
        })
    }

    update()
    {
        let instanceMatrixNeedsUpdate = false

        for(const item of this.data.items)
        {
            item.oldRevealValue = this.revealArray[item.index]
            if(item.needsUpdate)
                instanceMatrixNeedsUpdate = true
        }

        if(instanceMatrixNeedsUpdate)
        {
            this.data.items.sort((a, b) => (a.position.x + a.position.z) - (b.position.x + b.position.z))
            let i = 0
            for(const item of this.data.items)
            {
                item.index = i++
                this.revealArray[item.index] = item.oldRevealValue
            }
        }

        for(const item of this.data.items)
        {
            if(item.needsUpdate)
            {
                this.flames.setMatrixAt(item.index, item.matrix)
                item.needsUpdate = false
            }
        }

        if(instanceMatrixNeedsUpdate)
            this.flames.instanceMatrix.needsUpdate = true

        let closestWhisper = null
        let closestDistance = Infinity
        for(const item of this.data.items)
        {
            if(!item.available)
            {
                const distance = this.game.player.position.distanceTo(item.position)

                if(distance < closestDistance)
                {
                    closestDistance = distance
                    closestWhisper = item
                }
            }
        }

        if(closestDistance < this.bubble.minDistance)
        {
            if(closestWhisper !== this.bubble.closest)
            {
                const position = closestWhisper.position.clone()
                position.y += 1.25

                let imageUrl = null
                if(closestWhisper.countryCode)
                {
                    const country = this.menu.inputFlag.countries.get(closestWhisper.countryCode)
                    if(country)
                        imageUrl = country.imageUrl
                }

                this.bubble.instance.tryShow(closestWhisper.message, position, imageUrl)
                this.bubble.closest = closestWhisper
            }
        }
        else
        {
            this.bubble.closest = null
            this.bubble.instance.hide()
        }

        if(this.revealBufferNeedsUpdate)
        {
            this.revealBuffer.needsUpdate = true
            this.revealBufferNeedsUpdate = false
        }

        if(closestWhisper)
            this.sounds.flicker.positions[0].copy(closestWhisper.position)
    }
}
