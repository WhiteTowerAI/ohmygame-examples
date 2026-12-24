import * as THREE from 'three/webgpu'
import { InteractivePoints } from '../../InteractivePoints.js'
import { Area } from './Area.js'
import { Fn, texture, uv, vec2, vec3, vec4 } from 'three/tsl'
import gsap from 'gsap'

export class TimeMachineArea extends Area
{
    constructor(model)
    {
        super(model)

        this.setInteractivePoint()
        this.setTV()
        this.setAchievement()
    }

    setInteractivePoint()
    {
        this.chronoStep = 0
        const presets = [
            { label: 'Dawn (06:00)', progress: 0.22 },
            { label: 'Solar Noon (12:00)', progress: 0.5 },
            { label: 'Golden Dusk (18:30)', progress: 0.8 },
            { label: 'Deep Night (00:30)', progress: 0.03 },
            { label: 'Live Day Cycle', progress: null }
        ]

        this.interactivePoint = this.game.interactivePoints.create(
            this.references.items.get('interactivePoint')[0].position,
            'Chrono Dial',
            InteractivePoints.ALIGN_RIGHT,
            InteractivePoints.STATE_CONCEALED,
            () =>
            {
                const mode = presets[this.chronoStep % presets.length]
                this.chronoStep++

                const sound = this.game.audio.groups.get('click')
                if(sound)
                    sound.play(true)

                if(mode.progress === null)
                    this.game.dayCycles.override.end(2)
                else
                    this.game.dayCycles.override.start({ progress: mode.progress }, 2)

                this.game.expedition?.showToast?.('Chrono Dial', mode.label)
            },
            () =>
            {
                this.game.inputs.interactiveButtons.addItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            },
            () =>
            {
                this.game.inputs.interactiveButtons.removeItems(['interact'])
            }
        )
    }

    setTV()
    {
        let canCollide = true
        let collideIndex = 0

        const screenTextures = [
            this.game.resources.timeMachineScreenFolioTexture,
            this.game.resources.timeMachineScreenMGSTexture,
        ]

        const alertSound = this.game.audio.register({
            path: 'sounds/tv/alert.mp3',
            autoplay: false,
            loop: false,
            volume: 0.3,
            preload: true
        })
    

        const tv = this.references.items.get('tv')[0]
        tv.userData.object.physical.onCollision = (force, position) =>
        {
            if(canCollide)
            {
                canCollide = false
                collideIndex++
                material.outputNode = screenOutputNode()
                material.needsUpdate = true

                const clickSound = this.game.audio.groups.get('click')
                if(clickSound)
                    clickSound.play(true)

                if(collideIndex === 1)
                    alertSound.play()

                gsap.delayedCall(1, () =>
                {
                    canCollide = true
                })
            }
        }

        const screenMesh = this.references.items.get('screen')[0]

        const material = new THREE.MeshBasicNodeMaterial()
        const screenOutputNode = Fn(() =>
        {
            const baseUv = vec2(uv().x, uv().y)
            
            const textureColor = texture(screenTextures[collideIndex % screenTextures.length], baseUv)

            const stripes = texture(
                this.game.noises.perlin,
                vec2(
                    baseUv.y.add(this.game.ticker.elapsedScaledUniform.mul(0.1)),
                    0
                )
            ).r.smoothstep(0, 1)

            return vec4(textureColor.rgb.mul(stripes.mul(collideIndex % screenTextures.length === 0 ? 1 : 3).add(1)), 1)
        })
        material.outputNode = screenOutputNode()

        screenMesh.material = material
    }

    setAchievement()
    {
        this.events.on('boundingIn', () =>
        {
            this.game.achievements.setProgress('areas', 'timeMachine')
        })
    }
}