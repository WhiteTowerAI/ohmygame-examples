import { Events } from './Events.js'
import { Game } from './Game.js'

export class Server
{
    constructor()
    {
        this.game = Game.getInstance()

        this.uuid = localStorage.getItem('stormChasersUuid')
        if(!this.uuid)
        {
            this.uuid = (typeof crypto !== 'undefined' && crypto.randomUUID)
                ? crypto.randomUUID()
                : `sc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
            localStorage.setItem('stormChasersUuid', this.uuid)
        }

        // Cloud services are bridged via OhMyGameBridge (@ohmygame/game-sdk)
        // Mark document online so circuit leaderboard & beacon forms are enabled
        this.connected = true
        this.initData = null
        this.events = new Events()
        document.documentElement.classList.remove('is-server-offline')
        document.documentElement.classList.add('is-server-online')
    }

    start()
    {
        this.connected = true
        document.documentElement.classList.remove('is-server-offline')
        document.documentElement.classList.add('is-server-online')
        this.events.trigger('connected')
    }

    send()
    {
        return true
    }
}
