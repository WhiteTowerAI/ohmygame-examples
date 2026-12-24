export interface EraZone {
    id: string
    minAge: number
    maxAge: number
    x: number
    name: string
}

export type StreetMode = 'tour' | 'courtyard' | 'play' | 'summit'
export type BurstKind = 'step' | 'rare' | 'legend' | 'choice'

export interface LifeStreetController {
    app: unknown
    setMode: (mode: StreetMode) => void
    setAge: (age: number) => void
    panTo: (worldX: number | null) => void
    panBy: (deltaWorldPx: number) => void
    burst: (kind: BurstKind, ageAt?: number) => void
    getState: () => {
        age: number
        era: EraZone
        heroX: number
        camX: number
        isManualPan: boolean
    }
    destroy: () => void
}

// @ts-expect-error JS engine scene module
import { mountLifeStreetApp, ageToWorldX, getEraForAge, ERA_ZONES } from './lifeStreet.js'

export { ageToWorldX, getEraForAge, ERA_ZONES }

let activeController: LifeStreetController | null = null

export async function attachLifeStreet(canvas: HTMLCanvasElement): Promise<LifeStreetController> {
    if (activeController) {
        activeController.destroy()
        activeController = null
    }
    const ctrl = (await mountLifeStreetApp(canvas)) as LifeStreetController
    activeController = ctrl
    return ctrl
}

export function getLifeStreet(): LifeStreetController | null {
    return activeController
}

export function detachLifeStreet(ctrl?: LifeStreetController | null): void {
    if (ctrl && ctrl === activeController) {
        ctrl.destroy()
        activeController = null
    } else if (!ctrl && activeController) {
        activeController.destroy()
        activeController = null
    }
}
