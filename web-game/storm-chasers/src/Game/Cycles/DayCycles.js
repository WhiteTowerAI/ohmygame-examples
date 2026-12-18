import * as THREE from 'three/webgpu'
import { Cycles } from './Cycles.js'

const presets = {
    day:   { revealColor: new THREE.Color('#38bdf8'), revealIntensity: 9, electricField: 0, temperature: 5, lightColor: new THREE.Color('#fff2dc'), lightIntensity: 1.25, shadowColor: new THREE.Color('#28527a'), fogColorA: new THREE.Color('#7dd3fc'), fogColorB: new THREE.Color('#3b82f6'), fogNearRatio: 0.32, fogFarRatio: 1.25 },
    dusk:  { revealColor: new THREE.Color('#fbbf24'), revealIntensity: 5.5, electricField: 0.25, temperature: 0, lightColor: new THREE.Color('#ffad70'), lightIntensity: 1.25, shadowColor: new THREE.Color('#1f3b5c'), fogColorA: new THREE.Color('#f59e0b'), fogColorB: new THREE.Color('#1e3a5f'), fogNearRatio: 0.08, fogFarRatio: 1.25 },
    night: { revealColor: new THREE.Color('#5eead4'), revealIntensity: 8.5, electricField: 1, temperature: -7.5, lightColor: new THREE.Color('#60a5fa'), lightIntensity: 2.35, shadowColor: new THREE.Color('#0d223f'), fogColorA: new THREE.Color('#163252'), fogColorB: new THREE.Color('#091426'), fogNearRatio: -0.75, fogFarRatio: 1.05 },
    dawn:  { revealColor: new THREE.Color('#5eead4'), revealIntensity: 5.2, electricField: 0.25, temperature: 0, lightColor: new THREE.Color('#ffc794'), lightIntensity: 1.22, shadowColor: new THREE.Color('#274c6e'), fogColorA: new THREE.Color('#fdba74'), fogColorB: new THREE.Color('#256385'), fogNearRatio: 0.3, fogFarRatio: 1.25 },
}

export class DayCycles extends Cycles
{
    constructor()
    {
        const forcedProgress = import.meta.env.VITE_DAY_CYCLE_PROGRESS ? parseFloat(import.meta.env.VITE_DAY_CYCLE_PROGRESS) : null
        super('🕜 Day Cycles', 4 * 60, forcedProgress, false)
    }

    get presets()
    {
        return presets
    }

    getKeyframesDescriptions()
    {
        // Debug
        if(this.game.debug.active)
        {
            this.debugPanel.addBinding(this, 'duration', { min: 1, max: 60 * 10, step: 1 })

            for(const presetKey in presets)
            {
                const preset = presets[presetKey]
                const presetsDebugPanel = this.debugPanel.addFolder({
                    title: presetKey,
                    expanded: true,
                })

                this.game.debug.addThreeColorBinding(presetsDebugPanel, preset.revealColor, 'revealColor')
                presetsDebugPanel.addBinding(preset, 'revealIntensity', { min: 0, max: 20, step: 0.001 })
                this.game.debug.addThreeColorBinding(presetsDebugPanel, preset.lightColor, 'lightColor')
                presetsDebugPanel.addBinding(preset, 'lightIntensity', { min: 0, max: 20 })
                this.game.debug.addThreeColorBinding(presetsDebugPanel, preset.shadowColor, 'shadowColor')
                this.game.debug.addThreeColorBinding(presetsDebugPanel, preset.fogColorA, 'fogColorA')
                this.game.debug.addThreeColorBinding(presetsDebugPanel, preset.fogColorB, 'fogColorB')
                presetsDebugPanel.addBinding(preset, 'fogNearRatio', { label: 'near', min: -2, max: 2, step: 0.001 })
                presetsDebugPanel.addBinding(preset, 'fogFarRatio', { label: 'far', min: -2, max: 2, step: 0.001 })
            }
        }

        return [
            [
                { properties: presets.day, stop: 0.0 }, // day
                { properties: presets.day, stop: 0.15 }, // day
                { properties: presets.dusk, stop: 0.25 }, // Dusk
                { properties: presets.night, stop: 0.35 }, // Night
                { properties: presets.night, stop: 0.6 }, // Night
                { properties: presets.dawn, stop: 0.8 }, // Dawn
                { properties: presets.day, stop: 0.9 }, // day
            ]
        ]
    }

    getIntervalDescriptions()
    {
        return [
            { name: 'night', start: 0.25, end: 0.7 },
            { name: 'deepNight', start: 0.35, end: 0.6 },
        ]
    }
}