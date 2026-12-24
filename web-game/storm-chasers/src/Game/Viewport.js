import { Events } from './Events.js'

export class Viewport
{
    constructor(domElement)
    {
        this.domElement = domElement

        this.events = new Events()

        this.measure()
        this.setResize()
    }

    measure()
    {
        const bounding = this.domElement.getBoundingClientRect()

        this.width = Math.max(1, Math.round(bounding.width || window.innerWidth || 960))
        this.height = Math.max(1, Math.round(bounding.height || window.innerHeight || 640))
        this.ratio = this.width / this.height

        this.pixelRatioPure = window.devicePixelRatio || 1
        this.pixelRatioMax = 2
        this.pixelRatio = Math.min(this.pixelRatioPure, this.pixelRatioMax)
    }

    setResize()
    {
        const throttleDuration = 300
        let throttleTimeout = null

        const handleResize = () =>
        {
            const prevW = this.width
            const prevH = this.height
            this.measure()
            if(this.width === prevW && this.height === prevH)
                return

            this.events.trigger('change')

            if(throttleTimeout)
                clearTimeout(throttleTimeout)

            throttleTimeout = setTimeout(() =>
            {
                throttleTimeout = null
                this.events.trigger('throttleChange')
            }, throttleDuration)
        }

        addEventListener('resize', handleResize)

        if(typeof ResizeObserver !== 'undefined')
        {
            this.resizeObserver = new ResizeObserver(() => handleResize())
            this.resizeObserver.observe(this.domElement)
        }
    }
}
