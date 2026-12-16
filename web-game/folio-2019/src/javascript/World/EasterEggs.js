import * as THREE from 'three'

export default class EasterEggs
{
    constructor(_options)
    {
        // Options
        this.resources = _options.resources
        this.car = _options.car
        this.walls = _options.walls
        this.objects = _options.objects
        this.materials = _options.materials
        this.areas = _options.areas
        this.config = _options.config
        this.physics = _options.physics

        this.container = new THREE.Object3D()
        this.container.matrixAutoUpdate = false

        this.onEggCollected = null
        this.onWigChanged = null

        this.setKonamiCode()
        this.setWigs()
        this.setEggs()
    }

    setKonamiCode()
    {
        this.konamiCode = {}
        this.konamiCode.x = - 42
        this.konamiCode.y = 40
        this.konamiCode.sequence = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']

        if(!this.config.touch)
        {
            this.konamiCode.sequence.push('b', 'a')
        }

        this.konamiCode.keyIndex = 0
        this.konamiCode.latestKeys = []
        this.konamiCode.count = 0

        // Label placed in North-West Secret Plaza!
        this.konamiCode.labelTexture = this.config.touch
            ? this.resources.items.konamiLabelTouchTexture
            : this.resources.items.konamiLabelTexture

        this.konamiCode.labelTexture.magFilter = THREE.NearestFilter
        this.konamiCode.labelTexture.minFilter = THREE.LinearFilter
        this.konamiCode.label = new THREE.Mesh(
            new THREE.PlaneGeometry(8, 8 / 16),
            new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0xffffff, alphaMap: this.konamiCode.labelTexture })
        )
        this.konamiCode.label.position.x = this.konamiCode.x + 5
        this.konamiCode.label.position.y = this.konamiCode.y
        this.konamiCode.label.matrixAutoUpdate = false
        this.konamiCode.label.updateMatrix()
        this.container.add(this.konamiCode.label)

        // Lemon option
        this.konamiCode.lemonOption = {
            base: this.resources.items.lemonBase.scene,
            collision: this.resources.items.lemonCollision.scene,
            offset: new THREE.Vector3(0, 0, 0),
            rotation: new THREE.Euler(Math.PI * 0.5, - Math.PI * 0.3, 0),
            duplicated: true,
            shadow: { sizeX: 1.2, sizeY: 1.8, offsetZ: - 0.15, alpha: 0.35 },
            mass: 0.5,
            sleep: true,
            soundName: 'woodHit'
        }

        // First lemon
        this.objects.add({
            ...this.konamiCode.lemonOption,
            offset: new THREE.Vector3(this.konamiCode.x, this.konamiCode.y, 0.4)
        })

        this.konamiCode.testInput = (_input) =>
        {
            this.konamiCode.latestKeys.push(_input)

            if(this.konamiCode.latestKeys.length > this.konamiCode.sequence.length)
            {
                this.konamiCode.latestKeys.shift()
            }

            if(this.konamiCode.sequence.toString() === this.konamiCode.latestKeys.toString())
            {
                this.konamiCode.count++

                for(let i = 0; i < Math.min(27, Math.pow(3, this.konamiCode.count)); i++)
                {
                    window.setTimeout(() =>
                    {
                        const x = this.car.chassis.object.position.x + (Math.random() - 0.5) * 10
                        const y = this.car.chassis.object.position.y + (Math.random() - 0.5) * 10

                        this.objects.add({
                            ...this.konamiCode.lemonOption,
                            offset: new THREE.Vector3(x, y, 10),
                            rotation: new THREE.Euler(Math.random() * Math.PI * 2, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2),
                            sleep: false
                        })
                    }, i * 50)
                }
            }
        }

        window.addEventListener('keydown', (_event) =>
        {
            this.konamiCode.testInput(_event.key)
        })
    }

    setWigs()
    {
        this.wigs = {}
        this.wigs.currentWig = null

        // Attach wigs container directly onto the Car chassis roof so your vehicle actually wears the wig!
        this.wigs.container = new THREE.Object3D()
        if(this.car && typeof this.car.attachRoofAccessory === 'function')
        {
            this.car.attachRoofAccessory(this.wigs.container)
        }
        else
        {
            this.container.add(this.wigs.container)
        }

        // Materials
        this.wigs.materials = [
            this.materials.shades.items.green,
            this.materials.shades.items.red,
            this.materials.shades.items.emeraldGreen,
            this.materials.shades.items.purple,
            this.materials.shades.items.yellow,
            this.materials.shades.items.white
        ]

        // List
        this.wigs.list = [
            this.resources.items.wig1,
            this.resources.items.wig2,
            this.resources.items.wig3,
            this.resources.items.wig4
        ]

        this.wigs.items = []

        for(const _wig of this.wigs.list)
        {
            if(!_wig) continue
            const container = new THREE.Object3D()
            container.visible = false
            this.wigs.container.add(container)

            const cloned = _wig.scene.clone(true)
            cloned.traverse((_child) =>
            {
                if(_child.isMesh)
                {
                    _child.material = this.wigs.materials[0]
                }
            })
            container.add(cloned)
            this.wigs.items.push(container)
        }

        this.wigs.change = () =>
        {
            if(this.wigs.items.length === 0) return

            if(this.wigs.currentWig)
            {
                this.wigs.currentWig.visible = false
            }

            let randomWig = null
            do
            {
                randomWig = this.wigs.items[Math.floor(Math.random() * this.wigs.items.length)]
            } while(this.wigs.items.length > 1 && this.wigs.currentWig === randomWig)

            this.wigs.currentWig = randomWig
            this.wigs.currentWig.visible = true

            const randomMaterial = this.wigs.materials[Math.floor(Math.random() * this.wigs.materials.length)]
            this.wigs.currentWig.traverse((_child) =>
            {
                if(_child.isMesh)
                {
                    _child.material = randomMaterial
                }
            })

            if(typeof this.onWigChanged === 'function')
            {
                this.onWigChanged()
            }
        }

        // Accessible North Wig Customizer Pad at (0, 42) connected by the North Boulevard!
        this.wigs.area = this.areas.add({
            position: new THREE.Vector2(0, 42),
            halfExtents: new THREE.Vector2(2.4, 2.4)
        })
        this.wigs.area.on('interact', this.wigs.change)

        this.resources.items.areaQuestionMarkTexture.magFilter = THREE.NearestFilter
        this.resources.items.areaQuestionMarkTexture.minFilter = THREE.LinearFilter
        this.wigs.areaLabel = new THREE.Mesh(
            new THREE.PlaneGeometry(1.2, 1.2),
            new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0xffffff, alphaMap: this.resources.items.areaQuestionMarkTexture })
        )
        this.wigs.areaLabel.position.x = 0
        this.wigs.areaLabel.position.y = 42
        this.wigs.areaLabel.matrixAutoUpdate = false
        this.wigs.areaLabel.updateMatrix()
        this.container.add(this.wigs.areaLabel)
    }

    /**
     * 8 Hidden Collectible 3D Easter Eggs scattered across all 7 Districts (100% in-game treasure hunt, zero external popups!)
     */
    setEggs()
    {
        this.eggs = {}
        this.eggs.items = []

        if(!this.resources.items.eggBase || !this.resources.items.eggCollision)
        {
            return
        }

        const eggSpots = [
            { pos: new THREE.Vector3(- 16.5, 4.5, 0.5), mat: this.materials.shades.items.yellow, name: '起点西墙彩蛋' },
            { pos: new THREE.Vector3(14.5, 42.5, 0.5), mat: this.materials.shades.items.emeraldGreen, name: '北境秘林彩蛋' },
            { pos: new THREE.Vector3(- 18.0, 32.0, 0.5), mat: this.materials.shades.items.purple, name: '纪念碑广场彩蛋' },
            { pos: new THREE.Vector3(- 54.0, 26.0, 0.5), mat: this.materials.shades.items.red, name: '西北峡谷彩蛋' },
            { pos: new THREE.Vector3(- 52.0, - 38.0, 0.5), mat: this.materials.shades.items.blue, name: '西南飞坡彩蛋' },
            { pos: new THREE.Vector3(48.0, - 42.0, 0.5), mat: this.materials.shades.items.orange, name: '东区殿堂彩蛋' },
            { pos: new THREE.Vector3(68.5, - 30.0, 0.5), mat: this.materials.shades.items.metal, name: '巨型保龄后场彩蛋' },
            { pos: new THREE.Vector3(0.0, - 88.0, 0.5), mat: this.materials.shades.items.green, name: '南境灯塔终点彩蛋' }
        ]

        eggSpots.forEach((spot, index) =>
        {
            const egg = {
                index,
                name: spot.name,
                found: false,
                origin: spot.pos.clone()
            }

            egg.object = this.objects.add({
                base: this.resources.items.eggBase.scene,
                collision: this.resources.items.eggCollision.scene,
                duplicated: true,
                shadow: { sizeX: 1.3, sizeY: 1.8, offsetZ: - 0.15, alpha: 0.38 },
                mass: 0.5,
                sleep: true,
                soundName: 'woodHit',
                offset: spot.pos,
                rotation: new THREE.Euler(0, 0, index * 0.7)
            })

            egg.object.container.traverse((_child) =>
            {
                if(_child.isMesh) _child.material = spot.mat
            })

            egg.object.collision.body.addEventListener('collide', (_event) =>
            {
                if(this.physics && this.physics.car && _event.body === this.physics.car.chassis.body && !egg.found)
                {
                    egg.found = true
                    if(typeof this.onEggCollected === 'function')
                    {
                        this.onEggCollected(egg)
                    }
                }
            })

            this.eggs.items.push(egg)
        })

        this.eggs.reset = () =>
        {
            for(const egg of this.eggs.items)
            {
                egg.found = false
                if(egg.object && egg.object.collision)
                {
                    egg.object.collision.reset()
                }
            }
        }
    }
}
