import React, { useState } from 'react'
import type { Properties } from '@remake/core'
import { properties as propNames } from '@remake/data/etc/display'
import type { DilemmaOption, LifeDilemma, StatKey } from '@/data/choices'
import { PixelAvatar, PixelIcon } from '@/components/PixelSprites'
import { sfx } from '@/utils/sfx'
import './ChoiceModal.css'

interface Props {
    age: number
    year: number
    dilemma: LifeDilemma
    currentProps: Properties
    onResolve: (
        option: DilemmaOption,
        passed: boolean,
        deltas: Partial<Record<StatKey, number>>,
        outcomeText: string
    ) => void
}

export const ChoiceModal: React.FC<Props> = ({
    age,
    year,
    dilemma,
    currentProps,
    onResolve,
}) => {
    const [resolved, setResolved] = useState<{
        option: DilemmaOption
        passed: boolean
        deltas: Partial<Record<StatKey, number>>
        outcomeText: string
    } | null>(null)

    const handleChoose = (opt: DilemmaOption) => {
        if (resolved) return
        let passed = true
        if (opt.checkStat && opt.checkMin !== undefined) {
            passed = (currentProps[opt.checkStat] ?? 0) >= opt.checkMin
        }
        const deltas = passed ? opt.effectPass : (opt.effectFail ?? opt.effectPass)
        const outcomeText = passed ? opt.outcomePass : (opt.outcomeFail ?? opt.outcomePass)

        sfx.playStamp()
        setResolved({ option: opt, passed, deltas, outcomeText })
    }

    const renderDeltaChips = (deltas: Partial<Record<StatKey, number>>) => {
        const entries = Object.entries(deltas) as [StatKey, number][]
        return entries.map(([k, v]) => (
            <span
                key={k}
                className={`choice-delta-chip ${v >= 0 ? 'is-pos' : 'is-neg'}`}
            >
                {propNames[k]} {v > 0 ? `+${v}` : v}
            </span>
        ))
    }

    return (
        <div className="choice-backdrop hide-scrollbar" role="dialog" aria-modal="true" aria-label={dilemma.title}>
            <div className="choice-window px-box--gold hide-scrollbar">
                <div className="choice-header">
                    <span className="choice-cinnabar-tag">
                        <PixelIcon kind="medal" size={13} />
                        <span>人生岔路抉择 · {dilemma.chapter}</span>
                    </span>
                    <span className="choice-age-meta font-mono">
                        {age} 岁 · {year} 年
                    </span>
                </div>

                <div className="choice-hero-banner">
                    <PixelAvatar age={age} size={48} />
                    <div>
                        <h3 className="choice-title font-serif-title">{dilemma.title}</h3>
                        <p className="choice-prompt font-story-prose">{dilemma.prompt}</p>
                    </div>
                </div>

                {!resolved ? (
                    <div className="choice-options">
                        {dilemma.options.map((opt, idx) => {
                            const hasCheck = opt.checkStat && opt.checkMin !== undefined
                            const curVal = opt.checkStat ? currentProps[opt.checkStat] : 0
                            const meetsCheck = !hasCheck || curVal >= (opt.checkMin ?? 0)
                            return (
                                <button
                                    key={opt.id}
                                    type="button"
                                    className="choice-opt-btn"
                                    onClick={() => handleChoose(opt)}
                                >
                                    <span className="choice-opt-num font-mono">
                                        {['A', 'B', 'C'][idx]}
                                    </span>
                                    <div className="choice-opt-main">
                                        <div className="choice-opt-head">
                                            <strong>{opt.label}</strong>
                                            {hasCheck && opt.checkStat && (
                                                <span
                                                    className={`choice-check-pill ${meetsCheck ? 'is-ready' : 'is-risk'}`}
                                                >
                                                    {propNames[opt.checkStat]} ≥ {opt.checkMin}（当前 {curVal}）
                                                </span>
                                            )}
                                        </div>
                                        <span className="choice-opt-sub">{opt.subtitle}</span>
                                    </div>
                                    <span className="choice-opt-arrow">选择 →</span>
                                </button>
                            )
                        })}
                    </div>
                ) : (
                    <div className="choice-outcome-box">
                        <div className="choice-outcome-top">
                            <span className="choice-picked-label">
                                已作选择：{resolved.option.label}
                            </span>
                            <div className="choice-stamp-mark">结果已记录</div>
                        </div>
                        <p className="choice-outcome-text font-story-prose">{resolved.outcomeText}</p>
                        <div className="choice-delta-row">
                            {renderDeltaChips(resolved.deltas)}
                        </div>
                        <div className="choice-continue-wrap">
                            <button
                                type="button"
                                className="g-btn g-btn--gold choice-continue-btn"
                                onClick={() => {
                                    sfx.playClick()
                                    onResolve(
                                        resolved.option,
                                        resolved.passed,
                                        resolved.deltas,
                                        resolved.outcomeText
                                    )
                                }}
                            >
                                继续人生旅程 →
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default ChoiceModal
