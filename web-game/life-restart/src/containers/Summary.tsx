import { useEffect, useRef, useMemo } from 'react'
import { useAtomValue } from 'jotai'
import { usePicked, useEnd, useProfile, useIsClassic, useLogs } from '@remake/hooks'
import { useEndJudge } from '@/hooks/judge'
import { events, achievements } from '@remake/data'
import { properties, judgeDisplay } from '@remake/data/etc/display'
import { toastAchvs, toastMsg } from '@/toast'
import StageAvatar from '@/components/StageAvatar'
import Talent from '@/components/Talent'
import { choiceHistoryAtom } from '@/data/choices'
import { CompassAstrolabeIcon } from '@/components/GameIcons'
import { sfx } from '@/utils/sfx'
import './Summary.css'

const STAT_COLORS: Record<string, string> = {
    charm: '#e05a58',
    intelligence: '#4fa3d9',
    strength: '#4eb883',
    money: '#e0a84c',
    spirit: '#c264e6',
}

function PixelStatMatrix({ items }: { items: [string, string, number][] }) {
    return (
        <div className="px-stat-matrix">
            <div className="panel-caption">五维属性成长图</div>
            <div className="px-matrix-rows">
                {items.map(([key, label, val]) => {
                    const lit = Math.max(1, Math.min(12, Math.round(val)))
                    const color = STAT_COLORS[key] ?? '#e0a84c'
                    return (
                        <div key={key} className="px-matrix-row">
                            <span className="px-matrix-label">{label}</span>
                            <div className="px-matrix-blocks">
                                {Array.from({ length: 12 }).map((_, i) => (
                                    <i
                                        key={i}
                                        className={i < lit ? 'is-on' : ''}
                                        style={i < lit ? { backgroundColor: color } : undefined}
                                    />
                                ))}
                            </div>
                            <strong className="px-matrix-val font-mono">{val}</strong>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

export default function Summary() {
    const isClassic = useIsClassic()
    const [locked, picker, end] = useEnd()
    const [profile] = useProfile()
    const talents = usePicked()
    const judges = useEndJudge()
    const logs = useLogs()
    const choiceHistory = useAtomValue(choiceHistoryAtom)
    const hasInitialized = useRef(false)

    useEffect(() => {
        if (!profile.locked || hasInitialized.current) return
        for (const id of profile.locked) {
            if (talents.has(id) && !locked.has(id)) {
                picker(id)
            }
        }
        hasInitialized.current = true
    }, [profile.locked, talents, locked, picker])

    const matrixItems: [string, string, number][] = judges
        .filter(([key]) => ['charm', 'intelligence', 'strength', 'money', 'spirit'].includes(key))
        .map(([key, { value }]) => [key, properties[key], value])

    const summaryEntry = judges.find(([key]) => key === 'summary')
    const ageEntry = judges.find(([key]) => key === 'age')
    const finalAge = ageEntry?.[1].value ?? logs[logs.length - 1]?.age ?? 0
    const sumGrade = summaryEntry?.[1].grade ?? 0
    const rankMeta =
        sumGrade >= 3
            ? { code: 'S 级', title: '传奇一生' }
            : sumGrade === 2
              ? { code: 'A 级', title: '精彩纷呈' }
              : sumGrade === 1
                ? { code: 'B 级', title: '不虚此行' }
                : { code: 'C 级', title: '平凡岁月' }

    const highlights = useMemo(() => {
        const scored = logs.map(l => {
            let score = 0
            for (const eid of l.events) score = Math.max(score, (events.get(eid)?.grade ?? 0) * 2)
            if (l.achievements.length > 0) score += 5
            return { log: l, score }
        })
        return scored
            .filter(item => item.score > 0 || item.log.age === 0 || item.log.age === finalAge)
            .sort((a, b) => b.score - a.score)
            .slice(0, 4)
            .sort((a, b) => a.log.age - b.log.age)
    }, [logs, finalAge])

    const handlePicker = (id: number) => {
        if (isClassic) {
            sfx.playCardSelect(!locked.has(id))
            picker(id)
        } else {
            sfx.playClick()
            toastMsg('名人模式专属天赋仅限当前剧本使用', 'summary-toast')
        }
    }

    const handleEnd = () => {
        sfx.playGachaDeal(2)
        const achvs = end()
        toastAchvs(achvs)
    }

    return (
        <div className="screen g-stage epitaph-stage">
            <main className="epitaph-container hide-scrollbar">
                <div className="epitaph-header px-box--gold">
                    <div className="epitaph-portrait">
                        <StageAvatar age={finalAge} size={64} />
                        <div>
                            <div className="epitaph-kicker">人生旅程结算 · 终局档案</div>
                            <h2 className="epitaph-title font-serif-title">
                                终年 {finalAge} 岁 · {rankMeta.title}
                            </h2>
                            {summaryEntry && (
                                <p className="epitaph-sub">
                                    综合评分 <strong className="font-mono">{summaryEntry[1].value}</strong> 分 ·{' '}
                                    {judgeDisplay('summary', summaryEntry[1].level)}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className={`wax-stamp grade-${sumGrade}`}>
                        <span className="stamp-code">{rankMeta.code}</span>
                        <span className="stamp-word">{rankMeta.title}</span>
                    </div>
                </div>

                <div className="epitaph-grid">
                    <div className="epitaph-panel px-box">
                        <PixelStatMatrix items={matrixItems} />
                    </div>

                    <div className="epitaph-panel px-box">
                        <div className="panel-caption">各项属性评价</div>
                        <ul className="epitaph-judges">
                            {judges.map(([key, { value, grade, level }]) => (
                                <li key={key} className={`epitaph-judge-row grade-${grade}`}>
                                    <span className="ej-name">{properties[key]}</span>
                                    <strong className="ej-val font-mono">{value}</strong>
                                    <span className="ej-level">{judgeDisplay(key, level)}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                {choiceHistory.length > 0 && (
                    <div className="epitaph-panel px-box">
                        <div className="panel-caption">本局关键抉择回顾（共 {choiceHistory.length} 次）</div>
                        <div className="highlights-list">
                            {choiceHistory.map((ch, idx) => (
                                <div key={idx} className="highlight-chip">
                                    <span className="hl-age font-mono">{ch.age}岁</span>
                                    <span className="hl-text">
                                        <strong>{ch.dilemmaTitle}</strong> · 选择「{ch.optionLabel}」
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {highlights.length > 0 && (
                    <div className="epitaph-panel px-box">
                        <div className="panel-caption">人生高光时刻</div>
                        <div className="highlights-list">
                            {highlights.map(({ log }, i) => {
                                const evText = events.get(log.events[0]!)?.event ?? ''
                                const achvName = log.achievements[0]
                                    ? achievements.get(log.achievements[0])?.name
                                    : null
                                return (
                                    <div key={i} className="highlight-chip">
                                        <span className="hl-age font-mono">{log.age}岁</span>
                                        <span className="hl-text font-story-prose">{evText}</span>
                                        {achvName && <span className="hl-achv">成就 · {achvName}</span>}
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                )}

                <div className="epitaph-panel px-box">
                    <div className="panel-caption">
                        {isClassic ? '选择保留一项天赋 · 带入下一局抽卡池' : '本局专属天赋（仅限当前档案）'}
                    </div>
                    <div className="inherit-cards">
                        {Array.from(talents).map(id => (
                            <div key={id} onClick={() => handlePicker(id)}>
                                <Talent id={id} selected={locked.has(id)} compact />
                            </div>
                        ))}
                    </div>
                </div>

                <div className="epitaph-actions">
                    <button
                        type="button"
                        className="g-btn g-btn--gold epitaph-restart-btn"
                        onClick={handleEnd}
                    >
                        <CompassAstrolabeIcon size={17} />
                        <span>再来一局 · 重新开始 →</span>
                    </button>
                </div>
            </main>
        </div>
    )
}
