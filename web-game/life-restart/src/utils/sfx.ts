// Procedural WebAudio Game SFX for Life Restart Board Edition
const MUTE_KEY = 'life_restart_sfx_muted'

class SoundEngine {
    private ctx: AudioContext | null = null
    private muted: boolean = false

    constructor() {
        try {
            this.muted = window.localStorage.getItem(MUTE_KEY) === '1'
        } catch {
            this.muted = false
        }
    }

    isMuted() {
        return this.muted
    }

    toggleMute(): boolean {
        this.muted = !this.muted
        try {
            window.localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0')
        } catch {
            // ignore
        }
        if (!this.muted) this.playClick()
        return this.muted
    }

    private ensure(): AudioContext | null {
        if (this.muted) return null
        try {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
            if (!Ctx) return null
            if (!this.ctx) this.ctx = new Ctx()
            if (this.ctx.state === 'suspended') this.ctx.resume()
            return this.ctx
        } catch {
            return null
        }
    }

    private tone(freq: number, delay: number, duration: number, type: OscillatorType = 'triangle', peak = 0.08, slideTo?: number) {
        const ctx = this.ensure()
        if (!ctx) return
        const now = ctx.currentTime + delay
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = type
        osc.frequency.setValueAtTime(freq, now)
        if (slideTo) {
            osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration)
        }
        gain.gain.setValueAtTime(0.0001, now)
        gain.gain.linearRampToValueAtTime(peak, now + 0.012)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(now)
        osc.stop(now + duration + 0.02)
    }

    playClick() {
        this.tone(520, 0, 0.055, 'triangle', 0.06, 360)
    }

    playCardSelect(selected: boolean) {
        if (selected) {
            this.tone(523.25, 0, 0.09, 'triangle', 0.07)
            this.tone(783.99, 0.045, 0.14, 'sine', 0.08)
        } else {
            this.tone(440, 0, 0.08, 'triangle', 0.05, 310)
        }
    }

    playGachaDeal(maxGrade = 1) {
        const base = [392, 493.88, 587.33, 783.99]
        base.forEach((f, i) => this.tone(f, i * 0.055, 0.18, 'triangle', 0.07))
        if (maxGrade >= 3) {
            this.tone(1046.5, 0.24, 0.36, 'sine', 0.1)
            this.tone(1318.5, 0.3, 0.42, 'sine', 0.09)
        }
    }

    playDice() {
        this.tone(300, 0, 0.04, 'square', 0.03, 460)
        this.tone(420, 0.045, 0.04, 'square', 0.03, 580)
        this.tone(540, 0.09, 0.07, 'triangle', 0.06, 660)
    }

    playStep(tone: 'normal' | 'talent' | 'rare' | 'legend' | 'achv' | 'death') {
        switch (tone) {
            case 'legend':
                this.tone(587.33, 0, 0.14, 'triangle', 0.08)
                this.tone(880, 0.06, 0.2, 'sine', 0.09)
                this.tone(1174.66, 0.12, 0.28, 'sine', 0.09)
                break
            case 'achv':
                this.tone(523.25, 0, 0.14, 'triangle', 0.08)
                this.tone(659.25, 0.05, 0.16, 'triangle', 0.08)
                this.tone(783.99, 0.1, 0.18, 'triangle', 0.08)
                this.tone(1046.5, 0.15, 0.3, 'sine', 0.1)
                break
            case 'rare':
                this.tone(523.25, 0, 0.12, 'triangle', 0.07)
                this.tone(783.99, 0.06, 0.18, 'sine', 0.08)
                break
            case 'talent':
                this.tone(493.88, 0, 0.1, 'sine', 0.06)
                this.tone(659.25, 0.05, 0.14, 'sine', 0.06)
                break
            case 'death':
                this.tone(293.66, 0, 0.24, 'triangle', 0.08, 196)
                this.tone(220, 0.14, 0.42, 'sine', 0.08, 146.83)
                break
            default:
                this.tone(440, 0, 0.075, 'triangle', 0.055, 520)
                break
        }
    }

    playStamp() {
        this.tone(150, 0, 0.16, 'triangle', 0.12, 72)
        this.tone(523.25, 0.12, 0.24, 'sine', 0.07)
        this.tone(783.99, 0.18, 0.34, 'sine', 0.08)
    }
}

export const sfx = new SoundEngine()
