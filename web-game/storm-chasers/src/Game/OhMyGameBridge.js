import { init } from '../ohmygame/client.js'
import { Events } from './Events.js'

const PROFILE_KEY = 'profile.v1'
const RECORDS_KEY = 'records.v1'
const LOCAL_MIRROR_PROFILE = 'stormChasers:profile.v1'
const LOCAL_MIRROR_RECORDS = 'stormChasers:records.v1'

export const BOARD_CIRCUIT_DRY = 'circuit.dry_ms'
export const BOARD_CIRCUIT_STORM = 'circuit.storm_ms'
export const BOARD_EXPEDITION_SCORE = 'expedition.score'
export const MIN_VALID_LAP_MS = 8000

const REFERENCE_BENCHMARKS = {
    [BOARD_CIRCUIT_DRY]: [
        [ 'VORTEX-AI', 'jp', 27420 ],
        [ 'GALE-HQ', 'fr', 29850 ],
        [ 'DOPPLER', 'us', 32400 ],
        [ 'BARO-04', 'de', 35900 ],
        [ 'ANEMO-7', 'cn', 39600 ]
    ],
    [BOARD_CIRCUIT_STORM]: [
        [ 'SUPERCELL', 'us', 31880 ],
        [ 'TYPHOON', 'cn', 34620 ],
        [ 'SQUALL-9', 'gb', 37950 ],
        [ 'NIMBUS', 'fr', 41500 ],
        [ 'FROST-HQ', 'ca', 45200 ]
    ]
}

function defaultProfile()
{
    const navLang = (typeof navigator !== 'undefined' && navigator.language || '').toLowerCase()
    const searchLang = (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : '') || ''
    const initialLang = searchLang === 'en' ? 'en' : (searchLang === 'zh' ? 'zh' : (navLang.startsWith('zh') ? 'zh' : 'en'))

    return {
        version: 1,
        updatedAt: 0,
        callsign: 'STR',
        countryCode: 'cn',
        lang: initialLang,
        activePaint: 'red',
        achievements: {},
        achievementsTimeStart: 0,
        achievementsTimeEnd: 0,
        completedContracts: [],
        expeditionScore: 0,
        stats: {
            interceptsCompleted: 0,
            relaysCompleted: 0,
            lapsCompleted: 0,
            coresCaptured: 0
        }
    }
}

function defaultRecords()
{
    return {
        version: 1,
        updatedAt: 0,
        bestDryLapMs: null,
        bestStormLapMs: null,
        bestSplitsDry: [],
        bestSplitsStorm: [],
        localRunsDry: [],
        localRunsStorm: [],
        beacons: []
    }
}

function mergeAchievementMaps(a = {}, b = {})
{
    const merged = {}
    const keys = new Set([ ...Object.keys(a || {}), ...Object.keys(b || {}) ])

    for(const key of keys)
    {
        const va = a?.[key]
        const vb = b?.[key]

        if(Array.isArray(va) || Array.isArray(vb))
        {
            const set = new Set([
                ...(Array.isArray(va) ? va : (va ? [ va ] : [])),
                ...(Array.isArray(vb) ? vb : (vb ? [ vb ] : []))
            ])
            if(set.size > 0)
                merged[key] = [ ...set ]
        }
        else
        {
            const na = typeof va === 'number' ? va : 0
            const nb = typeof vb === 'number' ? vb : 0
            const max = Math.max(na, nb)
            if(max > 0)
                merged[key] = max
        }
    }

    return merged
}

function mergeProfiles(base, incoming)
{
    if(!incoming || typeof incoming !== 'object')
        return base

    const newer = (incoming.updatedAt || 0) >= (base.updatedAt || 0) ? incoming : base
    const older = newer === incoming ? base : incoming

    const completedSet = new Set([
        ...(Array.isArray(base.completedContracts) ? base.completedContracts : []),
        ...(Array.isArray(incoming.completedContracts) ? incoming.completedContracts : [])
    ])

    return {
        version: 1,
        updatedAt: Math.max(base.updatedAt || 0, incoming.updatedAt || 0),
        callsign: (newer.callsign || older.callsign || 'STR').slice(0, 12),
        countryCode: newer.countryCode || older.countryCode || 'cn',
        lang: newer.lang || older.lang || 'en',
        activePaint: newer.activePaint || older.activePaint || 'red',
        achievements: mergeAchievementMaps(base.achievements, incoming.achievements),
        achievementsTimeStart: Math.min(
            base.achievementsTimeStart || Infinity,
            incoming.achievementsTimeStart || Infinity
        ) === Infinity ? 0 : Math.min(base.achievementsTimeStart || Infinity, incoming.achievementsTimeStart || Infinity),
        achievementsTimeEnd: Math.max(base.achievementsTimeEnd || 0, incoming.achievementsTimeEnd || 0),
        completedContracts: [ ...completedSet ],
        expeditionScore: Math.max(base.expeditionScore || 0, incoming.expeditionScore || 0),
        stats: {
            interceptsCompleted: Math.max(base.stats?.interceptsCompleted || 0, incoming.stats?.interceptsCompleted || 0),
            relaysCompleted: Math.max(base.stats?.relaysCompleted || 0, incoming.stats?.relaysCompleted || 0),
            lapsCompleted: Math.max(base.stats?.lapsCompleted || 0, incoming.stats?.lapsCompleted || 0),
            coresCaptured: Math.max(base.stats?.coresCaptured || 0, incoming.stats?.coresCaptured || 0)
        }
    }
}

function minValidLap(a, b)
{
    const va = typeof a === 'number' && a >= MIN_VALID_LAP_MS ? a : Infinity
    const vb = typeof b === 'number' && b >= MIN_VALID_LAP_MS ? b : Infinity
    const best = Math.min(va, vb)
    return Number.isFinite(best) ? best : null
}

function mergeRunLists(listA = [], listB = [])
{
    const map = new Map()
    for(const item of [ ...(listA || []), ...(listB || []) ])
    {
        if(!item || typeof item.score !== 'number' || item.score < MIN_VALID_LAP_MS)
            continue
        const key = `${item.tag || 'STR'}:${item.score}`
        if(!map.has(key))
            map.set(key, {
                tag: String(item.tag || 'STR').slice(0, 10),
                countryCode: String(item.countryCode || ''),
                score: Math.round(item.score),
                at: item.at || Date.now()
            })
    }
    return [ ...map.values() ].sort((x, y) => x.score - y.score).slice(0, 10)
}

function mergeBeacons(listA = [], listB = [])
{
    const map = new Map()
    for(const b of [ ...(listA || []), ...(listB || []) ])
    {
        if(!b || !b.id || !b.message)
            continue
        map.set(b.id, {
            id: String(b.id),
            message: String(b.message).slice(0, 36),
            countrycode: String(b.countrycode || ''),
            x: Number(b.x) || 0,
            y: Number(b.y) || 0,
            z: Number(b.z) || 0,
            at: Number(b.at) || Date.now()
        })
    }
    return [ ...map.values() ].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 10)
}

function mergeRecords(base, incoming)
{
    if(!incoming || typeof incoming !== 'object')
        return base

    const bestDry = minValidLap(base.bestDryLapMs, incoming.bestDryLapMs)
    const bestStorm = minValidLap(base.bestStormLapMs, incoming.bestStormLapMs)

    return {
        version: 1,
        updatedAt: Math.max(base.updatedAt || 0, incoming.updatedAt || 0),
        bestDryLapMs: bestDry,
        bestStormLapMs: bestStorm,
        bestSplitsDry: bestDry === incoming.bestDryLapMs && Array.isArray(incoming.bestSplitsDry)
            ? incoming.bestSplitsDry
            : (base.bestSplitsDry || []),
        bestSplitsStorm: bestStorm === incoming.bestStormLapMs && Array.isArray(incoming.bestSplitsStorm)
            ? incoming.bestSplitsStorm
            : (base.bestSplitsStorm || []),
        localRunsDry: mergeRunLists(base.localRunsDry, incoming.localRunsDry),
        localRunsStorm: mergeRunLists(base.localRunsStorm, incoming.localRunsStorm),
        beacons: mergeBeacons(base.beacons, incoming.beacons)
    }
}

export class OhMyGameBridge
{
    constructor(game)
    {
        this.game = game
        this.events = new Events()
        this.sdk = null
        this.ready = false
        this.profile = this.readLocalMirror(LOCAL_MIRROR_PROFILE, defaultProfile())
        this.records = this.readLocalMirror(LOCAL_MIRROR_RECORDS, defaultRecords())

        // Respect explicit URL ?lang=en|zh override
        const urlLang = new URLSearchParams(location.search).get('lang')
        if(urlLang === 'en' || urlLang === 'zh')
            this.profile.lang = urlLang

        this.saveTimerProfile = null
        this.saveTimerRecords = null
        this.boardCache = new Map()

        if(typeof document !== 'undefined')
        {
            document.addEventListener('visibilitychange', () =>
            {
                if(document.visibilityState === 'hidden')
                    this.flushSaves()
            })
        }
    }

    readLocalMirror(storageKey, fallback)
    {
        try
        {
            const raw = localStorage.getItem(storageKey)
            if(raw)
                return { ...fallback, ...JSON.parse(raw) }
        }
        catch {}
        return fallback
    }

    writeLocalMirror(storageKey, data)
    {
        try
        {
            localStorage.setItem(storageKey, JSON.stringify(data))
        }
        catch {}
    }

    async start()
    {
        try
        {
            const sdk = await init({
                allowLocalhost: [ 'localhost', '127.0.0.1', '[::1]' ].includes(location.hostname)
            })
            this.sdk = sdk

            if(sdk.auth)
            {
                sdk.auth.onAuthChange(async (player) =>
                {
                    await this.pullAndMergeCloud()
                    this.events.trigger('authChange', [ player ])
                    this.refreshLeaderboards()
                })
            }

            await this.pullAndMergeCloud()
        }
        catch(error)
        {
            console.warn('[OhMyGameBridge] Running in standalone local mode:', error?.message || error)
        }

        this.ready = true
        this.events.trigger('ready', [ this ])
        await this.refreshLeaderboards()
        return this
    }

    get isCloudStorage()
    {
        return !!this.sdk?.storage?.cloud
    }

    get isLeaderboardCloud()
    {
        return !!this.sdk?.leaderboard?.available
    }

    get isAuthAvailable()
    {
        return !!this.sdk?.auth?.available
    }

    get player()
    {
        return this.sdk?.auth?.player
    }

    getDisplayCallsign(customTag = '')
    {
        if(customTag && customTag.trim())
            return customTag.trim().toUpperCase().slice(0, 10)
        if(this.player?.name)
            return this.player.name.trim().slice(0, 10)
        return (this.profile.callsign || 'STR').toUpperCase().slice(0, 10)
    }

    async signIn()
    {
        if(!this.isAuthAvailable)
            return null
        const player = await this.sdk.auth.signIn()
        await this.pullAndMergeCloud()
        this.events.trigger('authChange', [ player ])
        return player
    }

    async signOut()
    {
        if(!this.isAuthAvailable)
            return
        await this.sdk.auth.signOut()
        this.events.trigger('authChange', [ undefined ])
    }

    async pullAndMergeCloud()
    {
        if(!this.sdk?.storage)
            return

        try
        {
            const [ remoteProfile, remoteRecords ] = await Promise.all([
                this.sdk.storage.get(PROFILE_KEY),
                this.sdk.storage.get(RECORDS_KEY)
            ])

            const urlLang = new URLSearchParams(location.search).get('lang')
            this.profile = mergeProfiles(this.profile, remoteProfile)
            if(urlLang === 'en' || urlLang === 'zh')
                this.profile.lang = urlLang

            this.records = mergeRecords(this.records, remoteRecords)

            this.writeLocalMirror(LOCAL_MIRROR_PROFILE, this.profile)
            this.writeLocalMirror(LOCAL_MIRROR_RECORDS, this.records)

            this.applyMergedStateToGame()
            this.events.trigger('synced', [ this.profile, this.records ])
        }
        catch(error)
        {
            console.warn('[OhMyGameBridge] Cloud pull skipped:', error?.message || error)
        }
    }

    applyMergedStateToGame()
    {
        // Sync achievements & unlocked vehicle paint
        if(this.game.achievements)
        {
            this.game.achievements.applyCloudSnapshot(
                this.profile.achievements,
                this.profile.activePaint,
                this.profile.achievementsTimeStart,
                this.profile.achievementsTimeEnd
            )
        }

        // Sync player beacons into Whispers
        if(this.game.world?.whispers && typeof this.game.world.whispers.syncPlayerBeacons === 'function')
        {
            this.game.world.whispers.syncPlayerBeacons(this.records.beacons)
        }
    }

    scheduleProfileSave()
    {
        this.profile.updatedAt = Date.now()
        this.writeLocalMirror(LOCAL_MIRROR_PROFILE, this.profile)

        if(this.saveTimerProfile)
            clearTimeout(this.saveTimerProfile)

        this.saveTimerProfile = setTimeout(() =>
        {
            this.saveTimerProfile = null
            this.persistProfileNow()
        }, 900)
    }

    scheduleRecordsSave()
    {
        this.records.updatedAt = Date.now()
        this.writeLocalMirror(LOCAL_MIRROR_RECORDS, this.records)

        if(this.saveTimerRecords)
            clearTimeout(this.saveTimerRecords)

        this.saveTimerRecords = setTimeout(() =>
        {
            this.saveTimerRecords = null
            this.persistRecordsNow()
        }, 900)
    }

    async persistProfileNow()
    {
        if(!this.sdk?.storage)
            return
        try
        {
            await this.sdk.storage.set(PROFILE_KEY, this.profile)
        }
        catch(error)
        {
            console.warn('[OhMyGameBridge] Profile save deferred:', error?.message || error)
        }
    }

    async persistRecordsNow()
    {
        if(!this.sdk?.storage)
            return
        try
        {
            await this.sdk.storage.set(RECORDS_KEY, this.records)
        }
        catch(error)
        {
            console.warn('[OhMyGameBridge] Records save deferred:', error?.message || error)
        }
    }

    flushSaves()
    {
        if(this.saveTimerProfile)
        {
            clearTimeout(this.saveTimerProfile)
            this.saveTimerProfile = null
            this.persistProfileNow()
        }
        if(this.saveTimerRecords)
        {
            clearTimeout(this.saveTimerRecords)
            this.saveTimerRecords = null
            this.persistRecordsNow()
        }
    }

    recordAchievementsState(achievementsMap, activePaint, timeStart = 0, timeEnd = 0)
    {
        this.profile.achievements = mergeAchievementMaps(this.profile.achievements, achievementsMap)
        if(activePaint)
            this.profile.activePaint = activePaint
        if(timeStart > 0)
            this.profile.achievementsTimeStart = timeStart
        if(timeEnd > 0)
            this.profile.achievementsTimeEnd = timeEnd
        this.scheduleProfileSave()
    }

    setLanguage(lang)
    {
        if(lang !== 'en' && lang !== 'zh')
            return
        this.profile.lang = lang
        this.scheduleProfileSave()
        this.events.trigger('langChange', [ lang ])
    }

    async addExpeditionPoints(points, contractId = null, statKey = null)
    {
        if(contractId && !this.profile.completedContracts.includes(contractId))
        {
            this.profile.completedContracts.push(contractId)
        }
        if(statKey && typeof this.profile.stats[statKey] === 'number')
        {
            this.profile.stats[statKey]++
        }
        if(points > 0)
        {
            this.profile.expeditionScore = Math.max(0, (this.profile.expeditionScore || 0) + Math.round(points))
        }

        this.scheduleProfileSave()
        this.events.trigger('profileUpdate', [ this.profile ])

        if(this.isLeaderboardCloud && this.profile.expeditionScore > 0)
        {
            try
            {
                await this.sdk.leaderboard.submit(BOARD_EXPEDITION_SCORE, this.profile.expeditionScore, { order: 'desc' })
            }
            catch(error)
            {
                console.warn('[OhMyGameBridge] Expedition score submit skipped:', error?.message || error)
            }
        }
    }

    async addPlayerBeacon(beacon)
    {
        this.records.beacons = mergeBeacons([ beacon ], this.records.beacons)
        if(beacon.countrycode)
            this.profile.countryCode = beacon.countrycode
        this.scheduleRecordsSave()
        this.scheduleProfileSave()
        return this.records.beacons
    }

    async submitCircuitLap({ durationMs, stormMode = false, tag = '', countryCode = '', splits = [] })
    {
        const roundedMs = Math.round(durationMs)
        if(!Number.isFinite(roundedMs) || roundedMs < MIN_VALID_LAP_MS)
        {
            return { accepted: false, reason: 'invalid_duration' }
        }

        const cleanTag = this.getDisplayCallsign(tag)
        const cleanCountry = countryCode || this.profile.countryCode || ''
        this.profile.callsign = cleanTag.slice(0, 10)
        if(cleanCountry)
            this.profile.countryCode = cleanCountry
        this.profile.stats.lapsCompleted = (this.profile.stats.lapsCompleted || 0) + 1

        const board = stormMode ? BOARD_CIRCUIT_STORM : BOARD_CIRCUIT_DRY
        const prevBest = stormMode ? this.records.bestStormLapMs : this.records.bestDryLapMs
        const isPersonalBest = prevBest === null || roundedMs < prevBest

        if(isPersonalBest)
        {
            if(stormMode)
            {
                this.records.bestStormLapMs = roundedMs
                this.records.bestSplitsStorm = Array.isArray(splits) ? splits.slice(0, 16) : []
            }
            else
            {
                this.records.bestDryLapMs = roundedMs
                this.records.bestSplitsDry = Array.isArray(splits) ? splits.slice(0, 16) : []
            }
        }

        const runEntry = { tag: cleanTag, countryCode: cleanCountry, score: roundedMs, at: Date.now() }
        if(stormMode)
            this.records.localRunsStorm = mergeRunLists([ runEntry ], this.records.localRunsStorm)
        else
            this.records.localRunsDry = mergeRunLists([ runEntry ], this.records.localRunsDry)

        this.scheduleProfileSave()
        this.scheduleRecordsSave()

        let cloudResult = null
        if(this.isLeaderboardCloud && isPersonalBest)
        {
            try
            {
                cloudResult = await this.sdk.leaderboard.submit(board, roundedMs, { order: 'asc' })
            }
            catch(error)
            {
                console.warn('[OhMyGameBridge] Lap leaderboard submit skipped:', error?.message || error)
            }
        }

        const rows = await this.fetchCircuitRows(stormMode)
        return {
            accepted: true,
            isPersonalBest,
            cloudResult,
            rows
        }
    }

    async fetchCircuitRows(stormMode = false)
    {
        const board = stormMode ? BOARD_CIRCUIT_STORM : BOARD_CIRCUIT_DRY
        let rows = []

        if(this.isLeaderboardCloud)
        {
            try
            {
                const topEntries = await this.sdk.leaderboard.top(board, { limit: 10 })
                if(Array.isArray(topEntries) && topEntries.length > 0)
                {
                    rows = topEntries.map((entry) =>
                    {
                        const isMe = this.player?.id && entry.playerId === this.player.id
                        const country = isMe ? (this.profile.countryCode || '') : ''
                        const name = (entry.name || 'CHASER').slice(0, 10).toUpperCase()
                        return [ name, country, Math.round(entry.score) ]
                    })
                }
            }
            catch(error)
            {
                console.warn('[OhMyGameBridge] Cloud top fetch fallback:', error?.message || error)
            }
        }

        if(rows.length === 0)
        {
            const localRuns = stormMode ? (this.records.localRunsStorm || []) : (this.records.localRunsDry || [])
            const combined = [
                ...REFERENCE_BENCHMARKS[board].map(([ name, cc, ms ]) => ({ tag: name, countryCode: cc, score: ms })),
                ...localRuns
            ]
            combined.sort((a, b) => a.score - b.score)

            const seen = new Set()
            for(const item of combined)
            {
                const key = `${item.tag}:${item.score}`
                if(seen.has(key))
                    continue
                seen.add(key)
                rows.push([ item.tag.slice(0, 10), item.countryCode || '', item.score ])
                if(rows.length >= 10)
                    break
            }
        }

        this.boardCache.set(board, rows)
        this.events.trigger('leaderboardUpdate', [ { board, stormMode, rows } ])
        return rows
    }

    async refreshLeaderboards()
    {
        await Promise.all([
            this.fetchCircuitRows(false),
            this.fetchCircuitRows(true)
        ])
    }
}
