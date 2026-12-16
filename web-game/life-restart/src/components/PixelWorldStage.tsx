import React, { useEffect, useRef } from 'react'
import { useStep, Step } from '@remake/hooks'
import { attachLifeStreet, detachLifeStreet, type LifeStreetController } from '@/pixelcore/lifeStreetBridge'
import './PixelWorldStage.css'

export const PixelWorldStage: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null)
    const ctrlRef = useRef<LifeStreetController | null>(null)
    const dragRef = useRef<{ active: boolean; lastX: number }>({ active: false, lastX: 0 })
    const step = useStep()

    useEffect(() => {
        const cvs = canvasRef.current
        if (!cvs) return
        let cancelled = false
        let localCtrl: LifeStreetController | null = null

        attachLifeStreet(cvs)
            .then(ctrl => {
                if (cancelled) {
                    ctrl.destroy()
                    return
                }
                localCtrl = ctrl
                ctrlRef.current = ctrl
            })
            .catch(err => {
                console.error('[PixelWorldStage] Failed to boot pixelcore WebGL2 engine:', err)
            })

        return () => {
            cancelled = true
            ctrlRef.current = null
            detachLifeStreet(localCtrl)
        }
    }, [])

    // Sync world camera & atmosphere mode whenever the active Step changes
    useEffect(() => {
        const ctrl = ctrlRef.current
        if (!ctrl) return
        if (step === Step.Idle) {
            ctrl.setMode('tour')
        } else if (
            step === Step.Mode ||
            step === Step.Pick ||
            step === Step.Alloc ||
            step === Step.Chara
        ) {
            ctrl.setMode('courtyard')
        } else if (step === Step.Play) {
            ctrl.setMode('play')
        } else {
            ctrl.setMode('summit')
        }
    }, [step])

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (step !== Step.Play && step !== Step.Idle) return
        dragRef.current = { active: true, lastX: e.clientX }
        try {
            e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
            /* ignore */
        }
    }

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current.active || !ctrlRef.current) return
        const dx = e.clientX - dragRef.current.lastX
        dragRef.current.lastX = e.clientX
        const vw = Math.max(320, window.innerWidth)
        const worldDelta = -(dx / vw) * 544
        ctrlRef.current.panBy(worldDelta)
    }

    const handlePointerUp = () => {
        dragRef.current.active = false
    }

    const dimmed = step !== Step.Idle && step !== Step.Play
    const isPlayStage = step === Step.Play

    return (
        <div
            className={`px-world-backdrop ${dimmed ? 'is-menu-veil' : ''} ${isPlayStage ? 'is-play-stage' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
        >
            <canvas ref={canvasRef} className="px-world-canvas" />
            <div className="px-world-veil" />
        </div>
    )
}

export default PixelWorldStage
