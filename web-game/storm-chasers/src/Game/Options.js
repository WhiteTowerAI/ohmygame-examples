import { Game } from './Game.js'

export class Options
{
    constructor()
    {
        this.game = Game.getInstance()
        this.element = this.game.menu.items.get('options').contentElement

        this.setSound()
        this.setQuality()
        this.setRespawn()
        this.setReset()
        this.setRenderer()
        this.setCloudStatus()
    }

    setSound()
    {
        const element = this.element.querySelector('.js-audio-toggle')
        element.addEventListener('click', this.game.audio.mute.toggle)
    }

    setQuality()
    {
        const element = this.element.querySelector('.js-quality-toggle')
        const text = element.querySelector('span')
        text.textContent = this.game.quality.level === 0 ? 'High' : 'Low'

        element.addEventListener('click', () =>
        {
            this.game.quality.changeLevel(this.game.quality.level === 0 ? 1 : 0)
        })

        this.game.quality.events.on('change', () =>
        {
            text.textContent = this.game.quality.level === 0 ? 'High' : 'Low'
        })
    }

    setRespawn()
    {
        const element = this.element.querySelector('.js-respawn')

        element.addEventListener('click', () =>
        {
            this.game.player.respawn()
            this.game.menu.close()
        })
    }

    setReset()
    {
        const element = this.element.querySelector('.js-reset')

        element.addEventListener('click', () =>
        {
            this.game.reset()
            this.game.menu.close()
        })
    }

    setRenderer()
    {
        if(this.game.rendering.renderer.backend.isWebGLBackend)
        {
            const element = this.element.querySelector('.js-renderer')
            element.classList.remove('is-success')
            element.classList.add('is-danger')

            const text = element.querySelector('span')
            text.textContent = 'WebGL'

            const tooltip = element.querySelector('.js-tooltip')
            tooltip.innerHTML = /* html */`Fallback renderer active (WebGPU unavailable in this browser)`
        }
    }

    setCloudStatus()
    {
        const element = this.element.querySelector('.js-server')
        if(!element)
            return

        const text = element.querySelector('span')
        const tooltip = element.querySelector('.js-tooltip')

        const render = () =>
        {
            const bridge = this.game.ohmygame
            element.classList.remove('is-danger')
            element.classList.add('is-success')

            if(bridge?.player)
            {
                element.classList.remove('is-disabled')
                text.textContent = bridge.player.name.slice(0, 12)
                tooltip.innerHTML = /* html */`Signed in to <strong>OhMyGame Cloud</strong>`
            }
            else if(bridge?.isAuthAvailable)
            {
                element.classList.remove('is-disabled')
                text.textContent = 'Sign In'
                tooltip.innerHTML = /* html */`Click to sign in and sync saves across devices`
            }
            else if(bridge?.isCloudStorage)
            {
                element.classList.add('is-disabled')
                text.textContent = 'Cloud Guest'
                tooltip.innerHTML = /* html */`Guest cloud saves & leaderboards active`
            }
            else
            {
                element.classList.add('is-disabled')
                text.textContent = 'Local Save'
                tooltip.innerHTML = /* html */`Progress saved locally; publish to OhMyGame for global cloud rankings`
            }
        }

        element.addEventListener('click', async () =>
        {
            const bridge = this.game.ohmygame
            if(bridge?.isAuthAvailable && !bridge.player)
            {
                try
                {
                    await bridge.signIn()
                    render()
                }
                catch {}
            }
        })

        render()
        setTimeout(() =>
        {
            render()
            this.game.ohmygame?.events?.on('ready', render)
            this.game.ohmygame?.events?.on('authChange', render)
        }, 500)
    }
}
