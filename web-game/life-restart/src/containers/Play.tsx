import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { useAtom } from 'jotai'
import type { HLProperties, Properties } from '@remake/core'
import { useNext, useGotoSummary, useGoHome, gameStateAtom, logsAtom, type Log } from '@remake/hooks'
import { useJudge } from '@/hooks/judge'
import { achievements, events, talents } from '@remake/data'
import { properties } from '@remake/data/etc/display'
import { AutoInterval } from '@/config'
import { format } from '@remake/vitex'
import { toastAchvs } from '@/toast/Achv'
import StageAvatar, { getStageInfo } from '@/components/StageAvatar'
import ChoiceModal from '@/components/ChoiceModal'
import {
    getLifeStreet,
    ageToWorldX,
    getEraForAge,
    ERA_ZONES,
} from '@/pixelcore/lifeStreetBridge'
import {
    choiceHistoryAtom,
    pickDilemmaForAge,
    type DilemmaOption,
    type LifeDilemma,
    type StatKey,
} from '@/data/choices'
import {
    IvoryDiceSvg,
    ScrollIcon,
    SoundOnIcon,
    SoundOffIcon,
    PlayStepIcon,
    PauseStepIcon,
    SealMedalIcon,
} from '@/components/GameIcons'
import { sfx } from '@/utils/sfx'
import './Play.css'

const BASE_YEAR = new Date().getFullYear()

export type TileTone = 'normal' | 'talent' | 'rare' | 'legend' | 'achv' | 'death'

interface FloatingPopup {
    id: number
    text: string
    isPos: boolean
}

function getMilestone(age: number): string | null {
    const map: Record<number, string> = {
        0: '新生命诞生',
        6: '步入校园',
        18: '十八岁成年',
        22: '步入社会',
        30: '三十岁节点',
        40: '人到中年',
        60: '退休时光',
        80: '八十高寿',
        100: '百岁里程碑',
    }
    return map[age] ?? null
}

/** Subtle stage atmosphere note shown beneath ultra-brief 1-line events so the journal never feels like a raw debug string */
function getAtmosphereNote(age: number, eraName: string, ended: boolean): string {
    if (ended) return '长街灯火渐渐柔和，这一程的悲欢离合已化作静谧的记忆。'
    if (age <= 2) return `${eraName}的窗灯温暖明亮，世界在你眼中刚刚展开轮廓。`
    if (age <= 6) return `巷口传来傍晚归家的脚步声，童年的日子简单而鲜活。`
    if (age <= 11) return `放学后的街角晚风轻拂，每一天都藏着小小的好奇与成长。`
    if (age <= 17) return `${eraName}的钟声回荡在暮色里，少年心事随书页一页页翻过。`
    if (age <= 24) return `站在人生崭新的路口，街市霓虹映照着你年轻而热烈的目光。`
    if (age <= 35) return `${eraName}人潮熙攘，你在奔波与选择中一点点筑起自己的生活。`
    if (age <= 49) return `临水茶香袅袅，经历过风雨的你学会了在忙碌中留一份从容。`
    if (age <= 65) return `走过半生喧嚣，松风与晚霞让岁月的步调渐渐沉稳下来。`
    if (age <= 85) return `石阶边的暖灯静静亮着，回望来路，平凡日常皆是珍贵风景。`
    return `站在观星高台仰望夜空，跨越世纪的漫长旅途仍在温柔延续。`
}

function getTileTone(log: Log, isLast: boolean, ended: boolean): TileTone {
    if (isLast && ended) return 'death'
    if (log.achievements.length > 0) return 'achv'
    let maxGrade = 0
    for (const id of log.events) {
        const g = events.get(id)?.grade ?? 0
        if (g > maxGrade) maxGrade = g
    }
    for (const id of log.talents) {
        const g = talents.get(id)?.grade ?? 0
        if (g > maxGrade) maxGrade = g
    }
    if (maxGrade >= 3) return 'legend'
    if (maxGrade === 2) return 'rare'
    if (log.talents.length > 0) return 'talent'
    return 'normal'
}

function formatLogHeadline(log: Log, idx: number, choiceLabel?: string, choiceOutcome?: string): string {
    if (choiceLabel && choiceOutcome) {
        return `选择「${choiceLabel}」——${choiceOutcome}`
    }
    const firstEv = log.events[0] !== undefined ? events.get(log.events[0]) : undefined
    if (!firstEv) return ''
    let text = firstEv.event
    if (firstEv.format) {
        const g = (key: string) => ({ CurrentYear: BASE_YEAR + idx })[key]
        text = format(text, g)
    }
    return text
}

const STAT_META: Record<string, { mark: string; color: string }> = {
    charm: { mark: '颜', color: '#e05a58' },
    intelligence: { mark: '智', color: '#4fa3d9' },
    strength: { mark: '体', color: '#4eb883' },
    money: { mark: '家', color: '#e0a84c' },
    spirit: { mark: '乐', color: '#c264e6' },
}

export function Play() {
    const [{ logs, ended }, next] = useNext()
    const [gameState, setGameState] = useAtom(gameStateAtom)
    const [, setLogs] = useAtom(logsAtom)
    const [choiceHistory, setChoiceHistory] = useAtom(choiceHistoryAtom)
    const judges = useJudge()
    const gotoSummary = useGotoSummary()
    const goHome = useGoHome()

    const [auto, setAuto] = useState(false)
    const [speed, setSpeed] = useState<1 | 2 | 4>(1)
    const [selectedIdx, setSelectedIdx] = useState<number | null>(null)
    const [showChronicle, setShowChronicle] = useState(false)
    const [showEraMenu, setShowEraMenu] = useState(false)
    const [pannedEraId, setPannedEraId] = useState<string | null>(null)
    const [muted, setMuted] = useState(sfx.isMuted())
    const [diceFace, setDiceFace] = useState(6)
    const [diceRolling, setDiceRolling] = useState(false)
    const [popups, setPopups] = useState<FloatingPopup[]>([])
    const [logDeltas, setLogDeltas] = useState<Record<number, FloatingPopup[]>>({})
    const [activeDilemma, setActiveDilemma] = useState<LifeDilemma | null>(null)
    const [typedCount, setTypedCount] = useState<number>(999)

    const autoRef = useRef(0)
    const processRef = useRef(false)
    const popupIdRef = useRef(1)
    const prevStatsRef = useRef<Record<string, number> | null>(null)
    const usedDilemmasRef = useRef<Set<string>>(new Set())
    const nextDilemmaStepRef = useRef<number>(6)
    const checkedStepRef = useRef<number>(-1)

    const latestIdx = logs.length - 1
    const activeIdx = selectedIdx !== null && selectedIdx < logs.length ? selectedIdx : latestIdx
    const currentLog = logs[activeIdx]
    const prevLog = activeIdx > 0 ? logs[activeIdx - 1] : null
    const latestAge = logs[latestIdx]?.age ?? 0
    const activeAge = currentLog?.age ?? latestAge
    const stage = getStageInfo(activeAge)
    const activeEra = getEraForAge(activeAge)

    // Drive pixelcore WebGL2 street hero to walk to latestAge
    useEffect(() => {
        const ctrl = getLifeStreet()
        if (!ctrl) return
        ctrl.setMode('play')
        ctrl.setAge(latestAge)
        setPannedEraId(null)
    }, [latestAge])

    // Pan camera if inspecting an earlier year, or snap back to hero when returning to latest
    useEffect(() => {
        const ctrl = getLifeStreet()
        if (!ctrl) return
        if (selectedIdx !== null && logs[selectedIdx]) {
            ctrl.panTo(ageToWorldX(logs[selectedIdx]!.age))
        } else if (!pannedEraId) {
            ctrl.panTo(null)
        }
    }, [selectedIdx, logs, pannedEraId])

    // Reset choice history & deltas when starting a fresh life run
    useEffect(() => {
        if (logs.length <= 1) {
            usedDilemmasRef.current = new Set()
            nextDilemmaStepRef.current = 5 + Math.floor(Math.random() * 3)
            checkedStepRef.current = -1
            setChoiceHistory([])
            setLogDeltas({})
            setActiveDilemma(null)
        }
    }, [logs.length, setChoiceHistory])

    const choiceByLogIdx = useMemo(() => {
        const map = new Map<number, (typeof choiceHistory)[number]>()
        for (const item of choiceHistory) {
            map.set(item.logIdx, item)
        }
        return map
    }, [choiceHistory])

    // Smooth typewriter reveal on the active narrative paragraph (instant during fast autoplay)
    const activePlainLength = useMemo(() => {
        if (!currentLog) return 0
        let total = 0
        for (const id of currentLog.events) {
            const ev = events.get(id)
            if (ev) total += ev.event.length + (ev.postEvent?.length ?? 0)
        }
        return total
    }, [currentLog])

    useEffect(() => {
        if ((auto && speed > 1) || selectedIdx !== null || activePlainLength === 0) {
            setTypedCount(999)
            return
        }
        setTypedCount(4)
        const timer = window.setInterval(() => {
            setTypedCount(prev => {
                if (prev >= activePlainLength + 12) {
                    window.clearInterval(timer)
                    return 999
                }
                return prev + 3
            })
        }, 22)
        return () => window.clearInterval(timer)
    }, [activeIdx, activePlainLength, auto, speed, selectedIdx])

    // Emit pixel stat popups, record inline journal stat chips, particle bursts & mid-life dilemmas
    useEffect(() => {
        const curMap: Record<string, number> = {}
        for (const [k, { value }] of judges) curMap[k] = value

        if (prevStatsRef.current && latestIdx >= 0) {
            const added: FloatingPopup[] = []
            for (const [k, { value }] of judges) {
                const prev = prevStatsRef.current[k]
                if (prev !== undefined && value !== prev) {
                    const diff = value - prev
                    added.push({
                        id: popupIdRef.current++,
                        text: `${properties[k]} ${diff > 0 ? `+${diff}` : diff}`,
                        isPos: diff > 0,
                    })
                }
            }
            const lastLog = logs[latestIdx]
            if (lastLog) {
                const tone = getTileTone(lastLog, true, ended)
                sfx.playStep(tone)
                const ctrl = getLifeStreet()
                if (ctrl) {
                    if (tone === 'legend' || tone === 'achv') ctrl.burst('legend', lastLog.age)
                    else if (tone === 'rare' || tone === 'talent') ctrl.burst('rare', lastLog.age)
                    else ctrl.burst('step', lastLog.age)
                }
                if (lastLog.achievements.length > 0) {
                    const a = achievements.get(lastLog.achievements[0]!)
                    if (a) {
                        added.push({
                            id: popupIdRef.current++,
                            text: `成就：${a.name}`,
                            isPos: true,
                        })
                    }
                }
            }
            if (added.length > 0) {
                setPopups(added)
                setLogDeltas(prev => ({ ...prev, [latestIdx]: added }))
            }
        }
        prevStatsRef.current = curMap

        if (
            !ended &&
            latestIdx >= nextDilemmaStepRef.current &&
            checkedStepRef.current !== latestIdx &&
            latestAge >= 4
        ) {
            checkedStepRef.current = latestIdx
            const dilemma = pickDilemmaForAge(latestAge, usedDilemmasRef.current)
            if (dilemma) {
                usedDilemmasRef.current.add(dilemma.id)
                nextDilemmaStepRef.current = latestIdx + 6 + Math.floor(Math.random() * 3)
                setAuto(false)
                setActiveDilemma(dilemma)
            } else {
                nextDilemmaStepRef.current = latestIdx + 3
            }
        }
    }, [latestIdx]) // eslint-disable-line react-hooks/exhaustive-deps

    const availableManualDilemma = useMemo(() => {
        if (ended || activeDilemma || latestAge < 4 || choiceByLogIdx.has(latestIdx)) return null
        return pickDilemmaForAge(latestAge, usedDilemmasRef.current)
    }, [ended, activeDilemma, latestAge, latestIdx, choiceByLogIdx])

    const handleOpenManualDilemma = () => {
        if (!availableManualDilemma) return
        sfx.playClick()
        usedDilemmasRef.current.add(availableManualDilemma.id)
        nextDilemmaStepRef.current = Math.max(nextDilemmaStepRef.current, latestIdx + 6)
        setAuto(false)
        setActiveDilemma(availableManualDilemma)
    }

    const handleResolveDilemma = useCallback(
        (
            option: DilemmaOption,
            _passed: boolean,
            deltas: Partial<Record<StatKey, number>>,
            outcomeText: string
        ) => {
            if (!activeDilemma || !gameState) {
                setActiveDilemma(null)
                return
            }

            const nextCurrent: Properties = { ...gameState.props.current }
            const nextHighest: Properties = { ...gameState.props.highest }
            const nextLowest: Properties = { ...gameState.props.lowest }
            for (const [k, delta] of Object.entries(deltas) as [StatKey, number][]) {
                if (!delta) continue
                nextCurrent[k] += delta
                nextHighest[k] = Math.max(nextHighest[k], nextCurrent[k])
                nextLowest[k] = Math.min(nextLowest[k], nextCurrent[k])
            }
            const updatedHLProps: HLProperties = {
                current: nextCurrent,
                highest: nextHighest,
                lowest: nextLowest,
            }
            setGameState({
                ...gameState,
                props: updatedHLProps,
            })

            const { age: _a, ...snapProps } = updatedHLProps.current
            setLogs(prev =>
                prev.map((item, idx) => (idx === latestIdx ? { ...item, props: snapProps } : item))
            )

            const nextSnapMap: Record<string, number> = {}
            for (const k of ['charm', 'intelligence', 'strength', 'money', 'spirit'] as const) {
                nextSnapMap[k] = updatedHLProps.current[k]
            }
            prevStatsRef.current = nextSnapMap

            getLifeStreet()?.burst('choice', latestAge)

            const choicePops: FloatingPopup[] = (Object.entries(deltas) as [StatKey, number][])
                .filter(([, v]) => v !== 0)
                .map(([k, v]) => ({
                    id: popupIdRef.current++,
                    text: `${properties[k]} ${v > 0 ? `+${v}` : v}`,
                    isPos: v > 0,
                }))
            if (choicePops.length > 0) {
                setPopups(choicePops)
                setLogDeltas(prev => ({
                    ...prev,
                    [latestIdx]: [...(prev[latestIdx] ?? []), ...choicePops],
                }))
            }

            setChoiceHistory(prev => [
                ...prev,
                {
                    age: latestAge,
                    logIdx: latestIdx,
                    dilemmaTitle: activeDilemma.title,
                    optionLabel: option.label,
                    outcomeText,
                    deltas,
                },
            ])

            setActiveDilemma(null)
        },
        [activeDilemma, gameState, latestAge, latestIdx, setChoiceHistory, setGameState, setLogs]
    )

    const handleNext = useCallback(() => {
        if (ended || processRef.current || activeDilemma) return
        if (typedCount < activePlainLength) {
            setTypedCount(999)
        }
        processRef.current = true
        setSelectedIdx(null)
        setPannedEraId(null)
        setShowEraMenu(false)
        getLifeStreet()?.panTo(null)
        setDiceRolling(true)
        setDiceFace(1 + Math.floor(Math.random() * 6))
        window.setTimeout(() => setDiceRolling(false), 220)
        const achvs = next()
        toastAchvs(achvs)
        processRef.current = false
    }, [ended, next, activeDilemma, typedCount, activePlainLength])

    const handleGotoSummary = useCallback(() => {
        if (!ended) return
        sfx.playStamp()
        const achvs = gotoSummary()
        toastAchvs(achvs)
    }, [ended, gotoSummary])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (activeDilemma) return
            if (e.code === 'Space' || e.code === 'ArrowRight') {
                e.preventDefault()
                if (!ended) handleNext()
                else handleGotoSummary()
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [ended, activeDilemma, handleNext, handleGotoSummary])

    useEffect(() => {
        if (!auto || ended || activeDilemma) {
            window.clearInterval(autoRef.current)
            if (ended) setAuto(false)
        } else {
            autoRef.current = window.setInterval(
                handleNext,
                Math.max(120, Math.round(AutoInterval / speed))
            )
        }
        return () => window.clearInterval(autoRef.current)
    }, [auto, speed, ended, activeDilemma, handleNext])

    const currentTone = currentLog ? getTileTone(currentLog, activeIdx === latestIdx, ended) : 'normal'
    const currentChoice = choiceByLogIdx.get(activeIdx)
    const prevChoice = prevLog ? choiceByLogIdx.get(activeIdx - 1) : undefined
    const prevHeadline = prevLog
        ? formatLogHeadline(prevLog, activeIdx - 1, prevChoice?.optionLabel, prevChoice?.outcomeText)
        : ''
    const activeDeltas = logDeltas[activeIdx] ?? []

    // Decide whether to render a gentle atmosphere sub-line so short 1-line events feel crafted
    const needsAtmosphereSub =
        !!currentLog &&
        !currentChoice &&
        currentLog.talents.length === 0 &&
        currentLog.achievements.length === 0 &&
        currentLog.events.length === 1 &&
        activePlainLength <= 22

    // Slice text cleanly across currentLog.events for typewriter reveal
    let remainingChars = typedCount

    return (
        <div className="screen px-play-screen">
            {/* Single Clean Top HUD Bar (no sky-cluttering second row!) */}
            <header className="play-hud-top">
                <div className="hero-badge-wrap">
                    <button
                        type="button"
                        className="hero-badge-card px-box--gold"
                        onClick={() => {
                            sfx.playClick()
                            setShowEraMenu(v => !v)
                        }}
                        title="点击切换浏览六段人生街区"
                    >
                        <StageAvatar age={latestAge} size={40} />
                        <div className="hero-badge-info">
                            <div className="hero-age-row">
                                <strong className="hero-age">{latestAge} 岁</strong>
                                <span className="hero-year font-mono">{BASE_YEAR + Math.max(0, latestIdx)}</span>
                            </div>
                            <div className="hero-stage-tag">
                                <span>{stage.sub} · {activeEra.name}</span>
                                <span className="era-caret">▾</span>
                            </div>
                        </div>
                    </button>

                    {showEraMenu && (
                        <div className="era-popover px-box--gold">
                            <div className="era-popover-title">浏览六段时光街区</div>
                            <div className="era-popover-grid">
                                {ERA_ZONES.map(zone => {
                                    const isCurrent = latestAge >= zone.minAge && latestAge <= zone.maxAge
                                    const isSelected = pannedEraId === zone.id
                                    return (
                                        <button
                                            key={zone.id}
                                            type="button"
                                            className={`era-pop-btn ${isCurrent ? 'is-current' : ''} ${isSelected ? 'is-selected' : ''}`}
                                            onClick={() => {
                                                sfx.playClick()
                                                setPannedEraId(zone.id)
                                                setShowEraMenu(false)
                                                getLifeStreet()?.panTo(zone.x)
                                            }}
                                        >
                                            <span>{zone.name}</span>
                                            <small className="font-mono">{zone.minAge}~{zone.maxAge > 100 ? '100+' : zone.maxAge}岁</small>
                                        </button>
                                    )
                                })}
                            </div>
                            <button
                                type="button"
                                className="era-pop-follow"
                                onClick={() => {
                                    sfx.playClick()
                                    setPannedEraId(null)
                                    setSelectedIdx(null)
                                    setShowEraMenu(false)
                                    getLifeStreet()?.panTo(null)
                                }}
                            >
                                回到主角当前位置
                            </button>
                        </div>
                    )}
                </div>

                <div className="hud-crystals px-box">
                    {judges.map(([key, { value, grade }]) => {
                        const meta = STAT_META[key] ?? { mark: '值', color: '#e0a84c' }
                        const filledSegs = Math.max(1, Math.min(8, Math.round((value / 12) * 8)))
                        return (
                            <div key={key} className={`crystal-gauge grade-${grade}`}>
                                <div className="crystal-top">
                                    <span className="crystal-seal" style={{ backgroundColor: meta.color }}>
                                        {meta.mark}
                                    </span>
                                    <span className="crystal-name">{properties[key]}</span>
                                    <strong className="crystal-val font-mono">{value}</strong>
                                </div>
                                <div className="crystal-segs">
                                    {Array.from({ length: 8 }).map((_, si) => (
                                        <i
                                            key={si}
                                            className={si < filledSegs ? 'is-on' : ''}
                                            style={si < filledSegs ? { backgroundColor: meta.color } : undefined}
                                        />
                                    ))}
                                </div>
                            </div>
                        )
                    })}
                </div>

                <div className="hud-quick-tools">
                    {(pannedEraId !== null || selectedIdx !== null) && (
                        <button
                            type="button"
                            className="g-btn g-btn--jade hud-tool-btn"
                            onClick={() => {
                                sfx.playClick()
                                setPannedEraId(null)
                                setSelectedIdx(null)
                                getLifeStreet()?.panTo(null)
                            }}
                        >
                            <span>回到主角</span>
                        </button>
                    )}
                    {availableManualDilemma && (
                        <button
                            type="button"
                            className="g-btn g-btn--gold hud-tool-btn"
                            onClick={handleOpenManualDilemma}
                            title="触发人生岔路选择"
                        >
                            <SealMedalIcon size={14} />
                            <span>人生抉择</span>
                        </button>
                    )}
                    <button
                        type="button"
                        className="g-btn g-btn--slate hud-tool-btn"
                        onClick={() => {
                            sfx.playClick()
                            setShowChronicle(v => !v)
                        }}
                        title="查看过往年份履历"
                    >
                        <ScrollIcon size={14} />
                        <span>履历 ({logs.length})</span>
                    </button>
                    <button
                        type="button"
                        className="g-btn g-btn--slate hud-tool-btn hud-tool-icon"
                        onClick={() => setMuted(sfx.toggleMute())}
                        title="开关音效"
                    >
                        {muted ? <SoundOffIcon size={15} /> : <SoundOnIcon size={15} />}
                    </button>
                    <button
                        type="button"
                        className="g-btn g-btn--slate hud-tool-btn"
                        onClick={() => {
                            sfx.playClick()
                            setAuto(false)
                            goHome()
                        }}
                        title="返回首页重新开局"
                    >
                        <span>首页</span>
                    </button>
                </div>
            </header>

            {/* Floating Pixel Stat-Delta Popups above the walking hero */}
            {popups.length > 0 && (
                <div className="px-world-popups" key={popups[0]?.id}>
                    {popups.map(p => (
                        <span
                            key={p.id}
                            className={`px-popup-tag ${p.isPos ? 'is-pos' : 'is-neg'}`}
                        >
                            {p.text}
                        </span>
                    ))}
                </div>
            )}

            {/* Life History Drawer */}
            {showChronicle && (
                <aside className="chronicle-drawer px-box--gold">
                    <div className="chronicle-head">
                        <strong>人生履历 · 已作抉择 {choiceHistory.length} 次</strong>
                        <button
                            type="button"
                            className="chronicle-close-btn"
                            onClick={() => setShowChronicle(false)}
                            aria-label="关闭履历"
                        >
                            关闭
                        </button>
                    </div>
                    <div className="chronicle-list hide-scrollbar">
                        {logs
                            .slice()
                            .reverse()
                            .map((l, revIdx) => {
                                const idx = logs.length - 1 - revIdx
                                const t = getTileTone(l, idx === latestIdx, ended)
                                const ch = choiceByLogIdx.get(idx)
                                const evText = formatLogHeadline(l, idx, ch?.optionLabel, ch?.outcomeText)
                                return (
                                    <button
                                        key={idx}
                                        type="button"
                                        className={`chronicle-row tone-${t} ${idx === activeIdx ? 'is-active' : ''}`}
                                        onClick={() => {
                                            sfx.playClick()
                                            setSelectedIdx(idx)
                                        }}
                                    >
                                        <span className="chron-age font-mono">{l.age} 岁</span>
                                        <span className="chron-txt">{evText}</span>
                                    </button>
                                )
                            })}
                    </div>
                </aside>
            )}

            {/* Dedicated Non-Occluding Bottom Narrative RPG Journal Dock */}
            <section className="play-story-dock">
                {currentLog && (
                    <div
                        className={`story-scroll px-box tone-${currentTone}`}
                        onClick={() => {
                            if (typedCount < activePlainLength) setTypedCount(999)
                        }}
                    >
                        {/* Left Character Portrait Plaque */}
                        <div className="story-portrait-col">
                            <StageAvatar age={currentLog.age} size={52} />
                            <span className="story-portrait-stage">{stage.label}</span>
                        </div>

                        {/* Center Narrative Journal Feed */}
                        <div className="story-journal-col">
                            <div className="story-scroll-head">
                                <span className="story-age-seal">{currentLog.age} 岁</span>
                                <span className="story-year font-mono">{BASE_YEAR + activeIdx} 年</span>
                                <span className="story-era-name">{getEraForAge(currentLog.age).name}</span>
                                {getMilestone(currentLog.age) && (
                                    <span className="story-milestone">{getMilestone(currentLog.age)}</span>
                                )}
                                {activeDeltas.map(d => (
                                    <span
                                        key={d.id}
                                        className={`story-inline-delta ${d.isPos ? 'is-pos' : 'is-neg'}`}
                                    >
                                        {d.text}
                                    </span>
                                ))}
                                {activeIdx !== latestIdx && (
                                    <button
                                        type="button"
                                        className="story-back-latest"
                                        onClick={e => {
                                            e.stopPropagation()
                                            setSelectedIdx(null)
                                            setPannedEraId(null)
                                            getLifeStreet()?.panTo(null)
                                        }}
                                    >
                                        回到当前 ({latestAge} 岁) →
                                    </button>
                                )}
                                {activeIdx === latestIdx && ended && (
                                    <span className="story-end-seal">旅途终点</span>
                                )}
                            </div>

                            <div className="story-scroll-body hide-scrollbar">
                                {prevLog && prevHeadline && (
                                    <button
                                        type="button"
                                        className="story-prev-trail"
                                        onClick={e => {
                                            e.stopPropagation()
                                            setSelectedIdx(activeIdx - 1)
                                        }}
                                        title="点击回看上一年记录"
                                    >
                                        <span className="trail-age font-mono">上一年 · {prevLog.age}岁</span>
                                        <span className="trail-text">{prevHeadline}</span>
                                    </button>
                                )}

                                {currentLog.talents.map(id => {
                                    const t = talents.get(id)!
                                    return (
                                        <div key={`t-${id}`} className={`story-tag-line talent grade-${t.grade}`}>
                                            <span className="tag-badge">天赋触发</span>
                                            <strong>{t.name}</strong>
                                            <span>{t.description}</span>
                                        </div>
                                    )
                                })}

                                {currentLog.events.map((id, i) => {
                                    const ev = events.get(id)!
                                    const isLastEv = i === currentLog.events.length - 1
                                    let text = ev.event
                                    let post = ev.postEvent
                                    if (ev.format) {
                                        const g = (key: string) => ({ CurrentYear: BASE_YEAR + activeIdx })[key]
                                        text = format(text, g)
                                        if (isLastEv && post) post = format(post, g)
                                    }
                                    const shownMain = text.slice(0, Math.max(0, remainingChars))
                                    remainingChars -= text.length
                                    const shownPost =
                                        isLastEv && post && remainingChars > 0
                                            ? post.slice(0, remainingChars)
                                            : ''
                                    if (isLastEv && post) remainingChars -= post.length

                                    return (
                                        <div key={`e-${id}-${i}`} className={`story-paragraph grade-${ev.grade}`}>
                                            <p className="story-main font-story-prose">
                                                {shownMain}
                                                {remainingChars < 0 && <span className="story-caret" />}
                                            </p>
                                            {shownPost && (
                                                <p className="story-post font-story-prose">{shownPost}</p>
                                            )}
                                        </div>
                                    )
                                })}

                                {needsAtmosphereSub && (
                                    <p className="story-atmosphere">
                                        {getAtmosphereNote(
                                            currentLog.age,
                                            getEraForAge(currentLog.age).name,
                                            activeIdx === latestIdx && ended
                                        )}
                                    </p>
                                )}

                                {currentChoice && (
                                    <div className="story-choice-entry">
                                        <span className="choice-entry-seal">抉择</span>
                                        <div className="choice-entry-body">
                                            <strong>
                                                {currentChoice.dilemmaTitle} · 选择「{currentChoice.optionLabel}」
                                            </strong>
                                            <p className="font-story-prose">{currentChoice.outcomeText}</p>
                                        </div>
                                    </div>
                                )}

                                {currentLog.achievements.map(id => {
                                    const a = achievements.get(id)!
                                    return (
                                        <div key={`a-${id}`} className={`story-tag-line achv grade-${a.grade}`}>
                                            <span className="tag-badge">解锁成就</span>
                                            <strong>{a.name}</strong>
                                            <span>{a.description}</span>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    </div>
                )}

                <div className="dice-console">
                    {!ended ? (
                        <>
                            <button
                                type="button"
                                className="g-btn g-btn--gold dice-roll-btn"
                                onClick={handleNext}
                            >
                                <span className={`dice-cube ${diceRolling ? 'is-rolling' : ''}`}>
                                    <IvoryDiceSvg face={diceFace} size={30} />
                                </span>
                                <span className="dice-btn-text">
                                    <strong>下一年</strong>
                                    <small>
                                        按 <kbd className="px-kbd">Space</kbd> 推进
                                    </small>
                                </span>
                            </button>

                            <div className="dice-sub-controls">
                                <button
                                    type="button"
                                    className={`g-btn ${auto ? 'g-btn--jade' : 'g-btn--slate'} auto-btn`}
                                    onClick={() => {
                                        sfx.playClick()
                                        setAuto(a => !a)
                                    }}
                                >
                                    {auto ? <PauseStepIcon size={12} /> : <PlayStepIcon size={12} />}
                                    <span>{auto ? '暂停推进' : '自动推进'}</span>
                                </button>
                                <button
                                    type="button"
                                    className="g-btn g-btn--slate speed-btn font-mono"
                                    onClick={() => {
                                        sfx.playClick()
                                        setSpeed(s => (s === 1 ? 2 : s === 2 ? 4 : 1))
                                    }}
                                    title="切换自动推进倍速"
                                >
                                    ×{speed}
                                </button>
                            </div>
                        </>
                    ) : (
                        <button
                            type="button"
                            className="g-btn g-btn--gold dice-roll-btn summary-enter-btn"
                            onClick={handleGotoSummary}
                        >
                            <ScrollIcon size={18} />
                            <span>查看人生总结 →</span>
                        </button>
                    )}
                </div>
            </section>

            {activeDilemma && gameState && (
                <ChoiceModal
                    age={latestAge}
                    year={BASE_YEAR + Math.max(0, latestIdx)}
                    dilemma={activeDilemma}
                    currentProps={gameState.props.current}
                    onResolve={handleResolveDilemma}
                />
            )}
        </div>
    )
}

export default Play
