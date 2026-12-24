import * as THREE from 'three/webgpu'
import achievementsData, { ACHIEVEMENTS_ZH } from '../data/achievements.js'
import { Game } from './Game.js'
import { timeToReadableString } from './utilities/time.js'
import { uniform } from 'three/tsl'
import { Events } from './Events.js'

export class Achievements
{
    constructor()
    {
        this.game = Game.getInstance()

        this.events = new Events()

        this.setStorage()
        this.setMenu()
        this.setSounds()
        this.setGroups()
        this.setItems()
        this.setGlobalProgress()
        this.setRewards()
        this.setReset()

        const localAchievements = this.storage.get()

        for(const groupName in localAchievements)
        {
            const group = this.groups.get(groupName)

            if(group)
            {
                const progress = localAchievements[groupName]
                group.setProgress(progress, true)
            }
        }

        this.globalProgress.update()
        this.rewards.update()
    }

    getSnapshotData()
    {
        const data = {}
        this.groups.forEach((group, name) =>
        {
            if(group.progress instanceof Set)
            {
                if(group.progress.size)
                    data[name] = [ ...group.progress ]
            }
            else
            {
                if(group.progress > 0)
                    data[name] = group.progress
            }
        })
        return data
    }

    setStorage()
    {
        this.storage = {}

        this.storage.save = () =>
        {
            const data = this.getSnapshotData()
            localStorage.setItem('achievements', JSON.stringify(data))

            if(this.game.ohmygame)
            {
                this.game.ohmygame.recordAchievementsState(
                    data,
                    this.rewards?.current?.name || 'red',
                    this.globalProgress?.timeStart || 0,
                    this.globalProgress?.timeEnd || 0
                )
            }
        }

        this.storage.get = () =>
        {
            try
            {
                const localAchievements = localStorage.getItem('achievements')
                if(localAchievements)
                    return JSON.parse(localAchievements)
            }
            catch {}

            return {}
        }
    }

    applyCloudSnapshot(achievementsMap = {}, activePaint = null, timeStart = 0, timeEnd = 0)
    {
        if(achievementsMap && typeof achievementsMap === 'object')
        {
            for(const groupName in achievementsMap)
            {
                const group = this.groups.get(groupName)
                if(!group)
                    continue

                const incoming = achievementsMap[groupName]
                if(group.progress instanceof Set)
                {
                    group.setProgress(incoming, true)
                }
                else if(typeof incoming === 'number' && incoming > group.progress)
                {
                    group.setProgress(incoming, true)
                }
            }
        }

        if(timeStart > 0 && (!this.globalProgress.timeStart || timeStart < this.globalProgress.timeStart))
        {
            this.globalProgress.timeStart = timeStart
            localStorage.setItem('achievementsTimeStart', String(timeStart))
        }
        if(timeEnd > 0 && timeEnd > this.globalProgress.timeEnd)
        {
            this.globalProgress.timeEnd = timeEnd
            localStorage.setItem('achievementsTimeEnd', String(timeEnd))
        }

        this.globalProgress.update()
        this.rewards.update()

        if(activePaint && this.rewards.items.has(activePaint))
        {
            const item = this.rewards.items.get(activePaint)
            if(item && !item.locked)
            {
                this.rewards.set(activePaint, true)
            }
        }

        localStorage.setItem('achievements', JSON.stringify(this.getSnapshotData()))
    }

    setGlobalProgress()
    {
        this.globalProgress = {}

        this.globalProgress.element = this.menu.instance.contentElement.querySelector('.js-global-progress')
        this.globalProgress.currentElement = this.globalProgress.element.querySelector('.js-current')
        this.globalProgress.totalElement = this.globalProgress.element.querySelector('.js-total')
        this.globalProgress.timeElement = this.globalProgress.element.querySelector('.js-time')

        this.globalProgress.achieved = false
        this.globalProgress.achievedCount = 0
        this.globalProgress.totalCount = 0
        this.globalProgress.ratioUniform = uniform()

        this.globalProgress.timeStart = 0
        this.globalProgress.timeEnd = 0

        let localTimeStart = localStorage.getItem('achievementsTimeStart')
        if(localTimeStart)
        {
            localTimeStart = parseFloat(localTimeStart)
            if(!isNaN(localTimeStart))
                this.globalProgress.timeStart = localTimeStart
        }

        let localTimeEnd = localStorage.getItem('achievementsTimeEnd')
        if(localTimeEnd)
        {
            localTimeEnd = parseFloat(localTimeEnd)
            if(!isNaN(localTimeEnd))
                this.globalProgress.timeEnd = localTimeEnd
        }

        this.globalProgress.update = () =>
        {
            this.globalProgress.achievedCount = 0
            this.globalProgress.totalCount = 0
            this.groups.forEach(_group =>
            {
                for(const achievement of _group.items)
                {
                    this.globalProgress.achievedCount += achievement.achieved ? 1 : 0
                    this.globalProgress.totalCount++
                }
            })

            this.globalProgress.ratioUniform.value = this.globalProgress.achievedCount / Math.max(1, this.globalProgress.totalCount)

            this.globalProgress.totalElement.textContent = this.globalProgress.totalCount
            this.globalProgress.currentElement.textContent = this.globalProgress.achievedCount

            if(this.globalProgress.achievedCount === this.globalProgress.totalCount && this.globalProgress.totalCount > 0)
            {
                if(!this.globalProgress.achieved)
                {
                    if(!localStorage.getItem('achievementsTimeEnd'))
                    {
                        this.globalProgress.timeEnd = this.game.player.timePlayed.all
                        localStorage.setItem('achievementsTimeEnd', this.globalProgress.timeEnd)
                    }

                    this.globalProgress.timeElement.textContent = timeToReadableString(this.globalProgress.timeEnd - this.globalProgress.timeStart)

                    this.globalProgress.achieved = true
                    this.globalProgress.element.classList.add('is-achieved')
                }
            }
        }

        this.globalProgress.reset = () =>
        {
            this.globalProgress.achieved = false
            this.globalProgress.currentElement.textContent = 0

            this.globalProgress.timeStart = this.game.player.timePlayed.all
            this.globalProgress.timeEnd = 0
            localStorage.setItem('achievementsTimeStart', this.globalProgress.timeStart)
            localStorage.removeItem('achievementsTimeEnd')

            this.globalProgress.element.classList.remove('is-achieved')
        }

        this.globalProgress.update()
    }

    setRewards()
    {
        this.rewards = {}
        this.rewards.elements = this.menu.instance.contentElement.querySelectorAll('.js-reward')
        this.rewards.items = new Map()
        this.rewards.default = null
        this.rewards.count = this.rewards.elements.length

        // Accessible expedition paint unlock thresholds (out of 39 total achievements):
        // red: 0, orange: 3, white: 7, black: 12, flames: 18, abyssal: 26
        const customThresholds = [ 0, 3, 7, 12, 18, 26 ]

        let i = 0
        for(const rewardElement of this.rewards.elements)
        {
            const item = {}
            item.name = rewardElement.dataset.name
            item.element = rewardElement
            item.threshold = customThresholds[i] ?? Math.round(i / Math.max(1, this.rewards.count - 1) * this.globalProgress.totalCount)
            item.locked = true
            item.tooltipTextElement = item.element.querySelector('.js-tooltip strong')

            item.element.addEventListener('click', (event) =>
            {
                event.preventDefault()

                const changed = this.rewards.set(item.name)

                if(changed)
                {
                    this.game.menu.close()
                }
            })

            if(typeof rewardElement.dataset.default !== 'undefined')
                this.rewards.default = item

            this.rewards.items.set(item.name, item)

            i++
        }

        this.rewards.current = this.rewards.default

        const localRewardName = localStorage.getItem('achievementsReward')
        if(localRewardName)
        {
            const item = this.rewards.items.get(localRewardName)
            if(item)
                this.rewards.current = item
        }
        this.rewards.current.element.classList.add('is-active')

        this.rewards.set = (itemName, silent = false) =>
        {
            const item = this.rewards.items.get(itemName)

            if(item && !item.locked && item !== this.rewards.current)
            {
                if(this.rewards.current)
                {
                    this.rewards.current.element.classList.remove('is-active')
                }

                this.rewards.current = item
                this.rewards.current.element.classList.add('is-active')

                if(!silent)
                    this.sounds.paint.play()

                this.events.trigger('rewardActiveChange', [ this.rewards.current ])

                localStorage.setItem('achievementsReward', item.name)
                if(this.game.ohmygame)
                {
                    this.game.ohmygame.recordAchievementsState(
                        this.getSnapshotData(),
                        item.name,
                        this.globalProgress?.timeStart || 0,
                        this.globalProgress?.timeEnd || 0
                    )
                }

                return true
            }

            return false
        }

        this.rewards.cycleUnlocked = () =>
        {
            const unlocked = []
            this.rewards.items.forEach((item) =>
            {
                if(!item.locked)
                    unlocked.push(item.name)
            })
            if(unlocked.length <= 1)
                return this.rewards.current?.name || 'red'

            const idx = unlocked.indexOf(this.rewards.current?.name)
            const next = unlocked[(idx + 1) % unlocked.length]
            this.rewards.set(next)
            return next
        }

        this.rewards.update = () =>
        {
            this.rewards.items.forEach(item =>
            {
                if(this.globalProgress.achievedCount >= item.threshold)
                {
                    if(item.locked)
                    {
                        item.locked = false
                        item.element.classList.remove('is-locked')
                        item.element.classList.remove('has-tooltip')
                    }
                }
                else
                {
                    if(!item.locked)
                    {
                        item.locked = true
                        item.element.classList.add('is-locked')
                        item.element.classList.add('has-tooltip')

                        if(item === this.rewards.current)
                        {
                            this.rewards.set(this.rewards.default.name, true)
                        }
                    }
                    item.tooltipTextElement.textContent = item.threshold

                    if(item === this.rewards.current)
                    {
                        this.rewards.set(this.rewards.default.name, true)
                    }
                }
            })
        }
    }

    setGroups()
    {
        this.groups = new Map()

        for(const [ name, title, description, total, unique = false ] of achievementsData)
        {
            const group = this.groups.get(name) ?? this.createGroup(name)

            if(unique && !(group.progress instanceof Set))
            {
                group.progress = new Set()
            }
        }
    }

    createGroup(name)
    {
        const group = {
            progress: 0,
            items: []
        }

        group.setProgress = (_progress, _silent = false) =>
        {
            const oldProgress = group.progress instanceof Set ? group.progress.size : group.progress

            if(group.progress instanceof Set)
            {
                const ids = _progress instanceof Array ? _progress : [ _progress ]
                for(const id of ids)
                    group.progress.add(id)
            }
            else
            {
                if(_progress !== group.progress)
                    group.progress = _progress
            }

            const newProgress = group.progress instanceof Set ? group.progress.size : group.progress
            const progressDelta = newProgress - oldProgress
            if(progressDelta)
                group.updateItems(_silent)

            return progressDelta
        }

        group.addProgress = (_progress = 1) =>
        {
            return group.setProgress(group.progress + _progress)
        }

        group.updateItems = (_silent) =>
        {
            const groupProgress = group.progress instanceof Set ? group.progress.size : group.progress

            for(const achievement of group.items)
            {
                const progress = Math.min(groupProgress, achievement.total)

                achievement.progressCurrentElement.textContent = progress
                achievement.barFillElement.style.transform = `scaleX(${progress / achievement.total})`

                if(!achievement.achieved && progress === achievement.total)
                {
                    achievement.achieve(_silent)
                }
            }
        }

        group.reset = () =>
        {
            if(group.progress instanceof Set)
                group.progress = new Set()
            else
                group.progress = 0

            for(const achievement of group.items)
            {
                achievement.progressCurrentElement.textContent = 0
                achievement.barFillElement.style.transform = 'scaleX(0)'
                achievement.achieved = false
                achievement.itemElement.classList.remove('is-achieved')
            }
        }

        this.groups.set(name, group)
        return group
    }

    isZh()
    {
        if(this.game.ohmygame?.profile?.lang)
            return this.game.ohmygame.profile.lang === 'zh'
        const urlLang = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : ''
        if(urlLang === 'en') return false
        if(urlLang === 'zh') return true
        return ((typeof navigator !== 'undefined' && navigator.language) || '').toLowerCase().startsWith('zh')
    }

    localizeEntry(title, description)
    {
        if(this.isZh() && ACHIEVEMENTS_ZH[title])
            return ACHIEVEMENTS_ZH[title]
        return [ title, description ]
    }

    refreshLanguage()
    {
        if(!this.allAchievements)
            return
        for(const item of this.allAchievements)
        {
            const [ locTitle, locDesc ] = this.localizeEntry(item.enTitle, item.enDescription)
            if(item.titleElement) item.titleElement.textContent = locTitle
            if(item.descElement) item.descElement.innerHTML = locDesc
        }
        const resetBtn = this.menu?.instance?.contentElement?.querySelector('.js-button-reset')
        if(resetBtn)
            resetBtn.textContent = this.isZh() ? '重置科考勋章' : 'Reset achievements'
    }

    setItems()
    {
        const itemsElement = this.menu.instance.contentElement.querySelector('.js-items')
        this.allAchievements = []

        for(const [ name, title, description, total ] of achievementsData)
        {
            const [ initTitle, initDesc ] = this.localizeEntry(title, description)
            const achievement = {
                total,
                achieved: false,
                enTitle: title,
                enDescription: description
            }
            const group = this.groups.get(name)
            group.items.push(achievement)
            this.allAchievements.push(achievement)

            const html = /* html */`
                <div class="title">${initTitle}</div>
                <div class="description">
                    <div class="text">${initDesc}</div>
                    <div class="progress">
                        <div class="check-icon"></div>
                        <span class="check"></span>
                        <span class="current">${0}</span> / <span>${total}</span>
                    </div>
                </div>
                <div class="bar">
                    <div class="fill"></div>
                </div>
            `

            achievement.itemElement = document.createElement('div')
            achievement.itemElement.classList.add('achievement')
            achievement.itemElement.innerHTML = html

            achievement.titleElement = achievement.itemElement.querySelector('.title')
            achievement.descElement = achievement.itemElement.querySelector('.description .text')
            achievement.progressCurrentElement = achievement.itemElement.querySelector('.current')
            achievement.barFillElement = achievement.itemElement.querySelector('.bar .fill')

            itemsElement.append(achievement.itemElement)

            achievement.achieve = (_silent = true) =>
            {
                achievement.achieved = true
                achievement.itemElement.classList.add('is-achieved')

                if(!_silent)
                {
                    this.globalProgress.update()
                    this.rewards.update()

                    if(this.game.ohmygame)
                    {
                        this.game.ohmygame.addExpeditionPoints(50)
                    }

                    if(this.game.world.confetti)
                    {
                        this.game.world.confetti.pop(this.game.player.position.clone())
                        this.game.world.confetti.pop(this.game.player.position.clone().add(new THREE.Vector3(1, -1, 1.5)))
                        this.game.world.confetti.pop(this.game.player.position.clone().add(new THREE.Vector3(1, -1, -1.5)))
                    }

                    this.sounds.achieve.play()

                    const [ toastTitle, toastDesc ] = this.localizeEntry(title, description)
                    const toastHtml = /* html */`
                        <div class="top">
                            <div class="title">${toastTitle}</div>
                            <div class="progress">
                                <div class="check-icon"></div>
                                <span class="check"></span>
                                <span class="current">${total}</span>/<span>${total}</span>
                            </div>
                        </div>
                        <div class="bottom">
                            <div class="description">${toastDesc}</div>
                            <div class="open-icon"></div>
                        </div>
                    `

                    this.game.notifications.show(
                        toastHtml,
                        'achievement',
                        4,
                        () =>
                        {
                            this.game.inputs.interactiveButtons.clearItems()
                            this.game.menu.open('achievements')
                        }
                    )
                }
            }
        }
    }

    setMenu()
    {
        this.menu = {}
        this.menu.instance = this.game.menu.items.get('achievements')
    }

    setSounds()
    {
        this.sounds = {}

        this.sounds.achieve = this.game.audio.register({
            path: 'sounds/achievements/Money Reward 2.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.5
        })

        this.sounds.paint = this.game.audio.register({
            path: 'sounds/vehicle/paint/Spray Paint 14.mp3',
            autoplay: false,
            loop: false,
            volume: 0.4,
            antiSpam: 0.5
        })
    }

    setReset()
    {
        const button = this.menu.instance.contentElement.querySelector('.js-button-reset')
        if(this.isZh())
            button.textContent = '重置科考勋章'

        let clickCount = 0

        button.addEventListener('click', (event) =>
        {
            event.preventDefault()
            clickCount++

            if(clickCount === 1)
                button.textContent = this.isZh() ? '确定要重置吗？' : 'Are you sure?'
            else if(clickCount === 2)
                button.textContent = this.isZh() ? '再次点击确认重置' : 'Definitely?'
            else if(clickCount === 3)
            {
                button.textContent = this.isZh() ? '已重置！' : 'Done!'
                clickCount = 0
                this.reset()
            }
        })

        button.addEventListener('mouseleave', (event) =>
        {
            event.preventDefault()
            clickCount = 0
            button.textContent = this.isZh() ? '重置科考勋章' : 'Reset achievements'
        })
    }

    setProgress(name, progress)
    {
        const group = this.groups.get(name)

        if(!group)
            return

        const progressDelta = group.setProgress(progress)

        if(progressDelta)
        {
            this.storage.save()
        }
    }

    addProgress(name)
    {
        const group = this.groups.get(name)

        if(!group)
            return

        const progressDelta = group.addProgress()

        if(progressDelta)
        {
            this.storage.save()
        }
    }

    reset()
    {
        this.game.player.distanceDriven.reset()

        this.groups.forEach(group =>
        {
            group.reset()
        })

        this.globalProgress.reset()
        this.storage.save()
        this.globalProgress.update()
        this.rewards.update()

        const landingLeaveAchievement = this.groups.get('landingLeave')
        if(landingLeaveAchievement && this.game.world.areas.landing)
        {
            if(!this.game.world.areas.landing.isIn)
                landingLeaveAchievement.setProgress(1)
        }

        const debugAchievement = this.groups.get('debug')
        if(debugAchievement && this.game.debug.active)
        {
            debugAchievement.setProgress(1)
        }

        if(this.game.tornado)
            this.game.tornado.achievementAchieved = false

        if(this.game.world.rainLines)
            this.game.world.rainLines.achievementAchieved = false

        if(this.game.world.snow)
            this.game.world.snow.achievementAchieved = false
    }
}
