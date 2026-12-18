import { clamp } from 'three/src/math/MathUtils.js'
import { Game } from './Game.js'

export class Map
{
    constructor()
    {
        this.game = Game.getInstance()

        this.initiated = false
        this.modal = this.game.modals.items.get('map')
        this.element = this.modal.element.querySelector('.js-map-container')

        this.setTrigger()
        this.setInputs()

        this.modal.events.on('open', () =>
        {
            if(!this.initiated)
                this.init()

            this.texture.update()
        })
    }

    init()
    {
        this.initiated = true
        
        this.setLocations()
        this.setPlayer()
        this.setTexture()

        this.game.ticker.events.on('tick', () =>
        {
            this.update()
        }, 14)
    }

    setLocations()
    {
        this.locations = {}
        this.locations.items = [
            { name: 'Medals', zh: '科考勋章台', respawnName: 'achievements', offset: { x: 0, y: -0.01 } },
            { name: 'Storm Altar', zh: '风暴祭坛', respawnName: 'altar', offset: { x: 0, y: -0.05 } },
            { name: 'Starlight<br />Portal', zh: '星门观测点', respawnName: 'behindTheScene', offset: { x: 0.01, y: 0 } },
            { name: 'Outpost Lane', zh: '前哨补给道', respawnName: 'bowling', offset: { x: -0.08, y: 0.03 } },
            { name: 'Storm<br />Chronicle', zh: '风暴编年史', respawnName: 'career', offset: { x: 0, y: -0.06 } },
            { name: 'Circuit', zh: '环岛赛道', respawnName: 'circuit', offset: { x: -0.08, y: -0.05 } },
            { name: 'Rations', zh: '热能补给站', respawnName: 'cookie', offset: { x: -0.02, y: -0.01 } },
            { name: 'Climate Lab', zh: '气象实验室', respawnName: 'lab', offset: { x: -0.03, y: 0 } },
            { name: 'Field HQ', zh: '科考总站', respawnName: 'landing', offset: { x: 0.02, y: 0 } },
            { name: 'Contracts', zh: '任务委派台', respawnName: 'projects', offset: { x: 0, y: -0.02 } },
            { name: 'Ops Plaza', zh: '野战作业广场', respawnName: 'social', offset: { x: -0.01, y: -0.04 } },
            { name: 'Chrono Tower', zh: '时序观测塔', respawnName: 'timeMachine', offset: { x: 0, y: 0 } },
        ]

        const isZh = () => this.game.ohmygame?.profile?.lang === 'zh'

        for(const item of this.locations.items)
        {
            const respawn = this.game.respawns.getByName(item.respawnName)
            const mapPosition = this.worldToMap(respawn.position)

            // HTML
            const html = /* html */`
                <div class="pin"></div>
                <div class="name-container">
                    <div class="name">${isZh() ? item.zh : item.name}</div>
                </div>
            `

            const element = document.createElement('div')
            element.classList.add('location')
            element.innerHTML = html
            element.style.left = `${(mapPosition.x + item.offset.x)* 100}%`
            element.style.top = `${(mapPosition.y + item.offset.y)* 100}%`
            element.style.zIndex = Math.round(mapPosition.y * 1000)
            item.nameElement = element.querySelector('.name')
            
            this.element.append(element)

            element.addEventListener('click', () =>
            {
                this.game.player.respawn(item.respawnName, () =>
                {
                    this.game.view.focusPoint.isTracking = true
                })
                this.game.modals.close()
            })
        }

        this.refreshLanguage = () =>
        {
            const zh = isZh()
            for(const item of this.locations.items)
            {
                if(item.nameElement)
                    item.nameElement.innerHTML = zh ? item.zh : item.name
            }
        }
    }
    
    setPlayer()
    {
        this.player = {}
        this.player.element = this.element.querySelector('.js-player')
        this.player.roundedPosition = { x: 0, y: 0 }
    }
    
    setTexture()
    {
        this.texture = {}
        this.texture.element = this.element.querySelector('.js-texture')
        this.texture.previousUrl = null

        this.texture.element.addEventListener('load', () =>
        {
            this.texture.element.classList.add('is-visible')
        })
        
        this.texture.update = () =>
        {
            const url = this.game.dayCycles.intervalEvents.get('night').inInterval ? 'ui/map/map-night.webp' : 'ui/map/map-day.webp'

            if(url !== this.texture.previousUrl)
            {
                this.texture.element.classList.remove('is-visible')
                this.texture.previousUrl = url
                this.texture.element.src = url
            }
        }
    }

    setTrigger()
    {
        const element = this.game.domElement.querySelector('.js-map-trigger')
        
        element.addEventListener('click', (event) =>
        {
            this.game.modals.open('map')
        })
        element.addEventListener('keydown', (event) =>
        {
            event.preventDefault()
        })
    }

    setInputs()
    {
        // Inputs keyboard
        this.game.inputs.addActions([
            { name: 'map', categories: [ 'modal', 'menu', 'wandering' ], keys: [ 'Keyboard.m', 'Keyboard.KeyM' ] },
        ])
        this.game.inputs.events.on('map', (action) =>
        {
            if(action.active)
            {
                if(!this.modal.isOpen)
                    this.game.modals.open('map')
                else
                    this.game.modals.close()
            }
        })
    }

    worldToMap(coordinates)
    {
        let x = coordinates.x
        let y = typeof coordinates.z !== 'undefined' ? coordinates.z : coordinates.y

        x /= this.game.terrain.size
        y /= this.game.terrain.size

        x += 0.5
        y += 0.5

        x = clamp(x, 0, 1)
        y = clamp(y, 0, 1)

        return { x, y }
    }

    update()
    {
        if(!this.modal.isOpen)
            return

        const playerRoundedX = Math.round(this.game.player.position.x)
        const playerRoundedY = Math.round(this.game.player.position.z)

        if(playerRoundedX !== this.player.roundedPosition.x || playerRoundedY !== this.player.roundedPosition.y)
        {
            this.player.roundedPosition.x = playerRoundedX
            this.player.roundedPosition.y = playerRoundedY

            const playerCoordinates = this.worldToMap(this.player.roundedPosition)
            const x = Math.round(playerCoordinates.x * 1000) / 10
            const y = Math.round(playerCoordinates.y * 1000) / 10

            this.player.element.style.left = `${x}%`
            this.player.element.style.top = `${y}%`
            this.player.element.style.transform = `rotate(${-this.game.physicalVehicle.yRotation}rad)`
        }
    }
}