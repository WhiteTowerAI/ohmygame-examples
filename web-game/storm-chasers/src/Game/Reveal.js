import * as THREE from 'three/webgpu'
import { color, uniform, vec2 } from 'three/tsl'
import { Game } from './Game.js'
import gsap from 'gsap'

export class Reveal
{
    constructor()
    {
        this.game = Game.getInstance()

        this.step = -1
        const respawn = this.game.respawns.getDefault()
        this.position = respawn.position.clone()
        this.position2Uniform = uniform(vec2(this.position.x, this.position.z))
        this.distance = uniform(0)
        this.thickness = uniform(0.05)
        this.color = uniform(color('#5eead4'))
        this.intensity = uniform(5.5)
        this.intensityMultiplier = 1
        this._triggerStart = null
        this.sound = this.game.audio.register({
            path: 'sounds/reveal/reveal-1.mp3',
            autoplay: false,
            loop: false,
            volume: 0.5,
            preload: true
        })

        if(this.game.debug.active)
        {
            this.debugPanel = this.game.debug.panel.addFolder({
                title: '📜 Reveal',
                expanded: false,
            })

            this.debugPanel.addBinding(this.distance, 'value', { label: 'distance', min: 0, max: 20, step: 0.01 })
            this.debugPanel.addBinding(this.thickness, 'value', { label: 'thickness', min: 0, max: 1, step: 0.001 })
            this.debugPanel.addBinding(this.intensity, 'value', { label: 'intensity', min: 1, max: 20, step: 0.001 })
        }

        this.update = this.update.bind(this)
        this.game.ticker.events.on('tick', this.update, 10)
    }

    enter()
    {
        if(this.step === 0 && typeof this._triggerStart === 'function')
        {
            this._triggerStart()
            return true
        }
        return false
    }

    updateStep(step)
    {
        const speedMultiplier = location.hash.match(/skip/i) ? 4 : 1.5

        // Step 0: Assets loaded -> immediately arm click-anywhere & keyboard listeners (zero dead window!)
        if(step === 0)
        {
            this.step = 0
            this.game.world.intro.setText()
            this.game.world.intro.setSoundButton()

            if(location.hash.match(/skip/i))
            {
                this.game.world.grid.show()
                this.updateStep(1)
                return
            }

            let started = false
            const position = this.position.clone()
            position.y = 0

            const onCanvasClick = () =>
            {
                if(this.game.world.intro?.soundButton?.intersect?.isIntersecting)
                    return
                next()
            }

            const inputCallback = () =>
            {
                next()
            }

            const intersect = this.game.rayCursor.addIntersect({
                active: true,
                shape: new THREE.Sphere(position, 3.5),
                onClick: () => next(),
                onEnter: () =>
                {
                    gsap.to(this, { intensityMultiplier: 1.22, duration: 0.2, overwrite: true })
                },
                onLeave: () =>
                {
                    gsap.to(this, { intensityMultiplier: 1, duration: 0.2, overwrite: true })
                }
            })

            const next = () =>
            {
                if(started)
                    return
                started = true
                this._triggerStart = null
                this.game.canvasElement.removeEventListener('click', onCanvasClick)
                this.game.inputs.events.off('introStart', inputCallback)
                this.game.rayCursor.removeIntersect(intersect)
                if(this.game.world.intro?.circle?.mesh)
                    this.game.world.intro.circle.mesh.removeFromParent()
                this.game.world.grid.show()
                this.updateStep(1)
            }

            this._triggerStart = next
            this.game.launchBanner?.setReady(next)
            this.game.canvasElement.addEventListener('click', onCanvasClick)

            this.game.inputs.addActions([
                {
                    name: 'introStart',
                    categories: [ 'intro' ],
                    keys: [
                        'Gamepad.cross',
                        'Keyboard.Enter',
                        'Keyboard.Space',
                        'Keyboard.ArrowUp',
                        'Keyboard.ArrowDown',
                        'Keyboard.ArrowLeft',
                        'Keyboard.ArrowRight',
                        'Keyboard.KeyW',
                        'Keyboard.KeyA',
                        'Keyboard.KeyS',
                        'Keyboard.KeyD'
                    ]
                },
            ])
            this.game.inputs.events.on('introStart', inputCallback)

            this.game.world.intro.circle.hide(() =>
            {
                if(started)
                    return

                this.game.world.grid.show()

                this.distance.value = 0
                gsap.to(
                    this.distance,
                    {
                        value: 3.5,
                        ease: 'back.out(1.7)',
                        duration: 1.0 / speedMultiplier,
                        overwrite: true,
                    }
                )

                this.game.view.zoom.smoothedRatio = 0.6
                this.game.view.zoom.baseRatio = 0.6
                gsap.to(
                    this.game.view.zoom,
                    {
                        baseRatio: 0.3,
                        ease: 'power1.inOut',
                        duration: 0.85 / speedMultiplier,
                        overwrite: true,
                    }
                )

                this.game.world.intro.showLabel()

                if(this.game.world.cherryTrees)
                    this.game.world.cherryTrees.leaves.seeThroughMultiplier = 0.5
            })
            return
        }
        else if(step === 1)
        {
            this.game.launchBanner?.dismiss()

            this.game.audio.init()
            this.sound.play()

            gsap.to(
                this.distance,
                {
                    value: 30,
                    ease: 'back.in(1.3)',
                    duration: 1.5 / speedMultiplier,
                    overwrite: true,
                    onComplete: () =>
                    {
                        this.distance.value = 99999
                    }
                }
            )

            this.game.world.intro?.hideLabel?.()

            this.game.inputs.filters.clear()
            this.game.inputs.filters.add('wandering')

            this.game.view.focusPoint.isTracking = true
            this.game.view.focusPoint.magnet.active = false

            gsap.to(
                this.game.view.zoom,
                {
                    baseRatio: 0,
                    ease: 'back.in(1.5)',
                    duration: 1.35 / speedMultiplier,
                    overwrite: true,
                    onComplete: () =>
                    {
                        this.updateStep(2)
                    }
                }
            )

            if(this.game.world.cherryTrees)
            {
                gsap.to(
                    this.game.world.cherryTrees.leaves,
                    {
                        seeThroughMultiplier: 1,
                        ease: 'power1.inOut',
                        duration: 1.5 / speedMultiplier,
                        overwrite: true
                    }
                )
            }
        }
        else if(step === 2)
        {
            this.game.interactivePoints.recover()

            this.game.world.step(2)
            this.game.world.grid.destroy()
            if(this.game.world.intro)
            {
                this.game.world.intro.destroy()
                this.game.world.intro = null
            }

            this.game.overlay.moveOnTop()

            this.game.server.start()

            this.game.menu.preopen()

            this.game.ticker.events.off('tick', this.update)
        }

        this.step = step
    }

    update()
    {
        this.color.value.copy(this.game.dayCycles.properties.revealColor.value)
        this.intensity.value = this.game.dayCycles.properties.revealIntensity.value * this.intensityMultiplier
    }
}
