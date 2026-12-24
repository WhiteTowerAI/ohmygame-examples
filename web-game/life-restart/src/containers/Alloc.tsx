import { useState, useMemo } from 'react'
import {
    useAllocator,
    usePointRandomizer,
    useLeftPoints,
    usePicked,
    useReplaced,
    useStart,
    useIsClassic,
    useGoHome,
} from '@remake/hooks'
import type { AdditionalPoint } from '@remake/hooks'
import { properties } from '@remake/data/etc/display'
import { keys } from '@remake/vitex'
import { judgeGradeByValue } from '@/config'
import { talents } from '@remake/data'
import { toastAchvs, toastMsg } from '@/toast'
import StageAvatar from '@/components/StageAvatar'
import Talent from '@/components/Talent'
import { IvoryDiceSvg, CompassAstrolabeIcon } from '@/components/GameIcons'
import { sfx } from '@/utils/sfx'
import './Alloc.css'

const PROP_META: Record<string, { mark: string; desc: string; color: string }> = {
    charm: { mark: '颜', desc: '外貌气质 · 社交与情感际遇', color: '#c4463d' },
    intelligence: { mark: '智', desc: '学习悟性 · 学业与事业突破', color: '#387694' },
    strength: { mark: '体', desc: '健康体能 · 运动与长寿基础', color: '#357d5d' },
    money: { mark: '家', desc: '家庭条件 · 成长资源与起点', color: '#b57c28' },
}

function getTierText(val: number): string {
    if (val <= 1) return '颇为拮据'
    if (val <= 3) return '略显吃紧'
    if (val <= 6) return '普通水平'
    if (val <= 8) return '相当出众'
    if (val <= 10) return '百里挑一'
    return '顶尖水准'
}

function PointsDetail({ base, source, fixed }: { base: number; source: AdditionalPoint[]; fixed?: boolean }) {
    return (
        <div className="orb-breakdown">
            <div className="orb-row">
                <span>{fixed ? '角色固定点数' : '基础初始点数'}</span>
                <strong className="font-mono">{base}</strong>
            </div>
            {source.map(({ talent, points }) => (
                <div className="orb-row" key={talent}>
                    <span>{talents.get(talent)?.name ?? talent}</span>
                    <strong className="font-mono">{points >= 0 ? `+${points}` : points}</strong>
                </div>
            ))}
        </div>
    )
}

export function Alloc() {
    const isClassic = useIsClassic()
    const picked = usePicked()
    const goHome = useGoHome()
    const {
        talents: { chains },
        additionalPoints: { source },
    } = useReplaced()
    const { base, left } = useLeftPoints()
    const [{ alloc, final, base: ba }, allocator] = useAllocator()
    const random = usePointRandomizer()
    const start = useStart()
    const [showDetail, setShowDetail] = useState(false)

    const propKeys = keys(alloc)

    const topTrait = useMemo(() => {
        let bestKey: 'charm' | 'intelligence' | 'strength' | 'money' | null = null
        let bestVal = 6
        for (const k of propKeys) {
            const v = final[k]
            if (v > bestVal && (k === 'charm' || k === 'intelligence' || k === 'strength' || k === 'money')) {
                bestVal = v
                bestKey = k
            }
        }
        return bestKey
    }, [propKeys, final])

    const handleNext = () => {
        if (left !== 0) {
            sfx.playClick()
            return toastMsg(`还有 ${left} 点属性尚未分配`, 'alloc-toast')
        }
        sfx.playGachaDeal(3)
        const achievements = start()
        toastAchvs(achievements)
    }

    return (
        <div className="screen g-stage alloc-stage">
            <header className="g-topbar">
                <button
                    type="button"
                    className="g-btn g-btn--slate"
                    onClick={() => {
                        sfx.playClick()
                        goHome()
                    }}
                >
                    ← 返回首页
                </button>
                <div className="g-step-badge">第三步 · 分配初始属性</div>
                <div style={{ width: 96 }} />
            </header>

            <main className="alloc-layout hide-scrollbar">
                <aside className="alloc-profile-card">
                    <div className="alloc-avatar-head">
                        <StageAvatar age={18} highlightTrait={topTrait} size={68} />
                        <div>
                            <div className="alloc-persona-tag">开局角色侧写</div>
                            <h3 className="alloc-persona-title font-serif-title">
                                {topTrait === 'money'
                                    ? '优渥家境的起点'
                                    : topTrait === 'intelligence'
                                      ? '敏锐聪慧的头脑'
                                      : topTrait === 'charm'
                                        ? '出众亮眼的气质'
                                        : topTrait === 'strength'
                                          ? '充沛强健的体能'
                                          : '均衡发展的开局'}
                            </h3>
                            <p className="alloc-persona-sub">四项初始属性不仅影响每年的随机际遇，也会决定人生岔路抉择的成功率</p>
                        </div>
                    </div>

                    <div className="alloc-chosen-title">已选三项初始天赋</div>
                    <div className="alloc-chosen-cards">
                        {Array.from(picked).map(id => {
                            const chain = chains.get(id)
                            const effectiveId = chain && chain.length > 0 ? chain[chain.length - 1]! : id
                            return (
                                <div key={id} className="alloc-mini-card">
                                    <Talent id={effectiveId} selected compact />
                                    {chain && chain.length > 0 && (
                                        <div className="chain-hint">
                                            由「{talents.get(id)?.name}」联动转化
                                        </div>
                                    )}
                                </div>
                            )
                        })}
                    </div>
                </aside>

                <section className="alloc-altar-card">
                    <div className="orb-header">
                        <div>
                            <span className="orb-title">剩余可分配点数</span>
                            <button
                                type="button"
                                className="orb-detail-toggle"
                                onClick={() => setShowDetail(v => !v)}
                            >
                                {showDetail ? '收起明细 ▲' : '点数明细 ▼'}
                            </button>
                        </div>
                        <div className={`orb-count font-mono ${left === 0 ? 'is-zero' : ''}`}>
                            <strong>{left}</strong>
                        </div>
                    </div>

                    {showDetail && <PointsDetail base={base} source={source} fixed={!isClassic} />}

                    <div className="gem-rows">
                        {propKeys.map(key => {
                            const meta = PROP_META[key] ?? { mark: '值', desc: '', color: '#8c6a43' }
                            const val = alloc[key]
                            const totalVal = final[key]
                            const grade = judgeGradeByValue(key, totalVal)
                            return (
                                <div key={key} className={`gem-row grade-${grade}`}>
                                    <div className="gem-row-top">
                                        <div className="gem-label">
                                            <span className="gem-seal" style={{ backgroundColor: meta.color }}>
                                                {meta.mark}
                                            </span>
                                            <strong className="font-serif-title">{properties[key]}</strong>
                                            <span className="gem-desc">{meta.desc}</span>
                                        </div>
                                        <div className="gem-score">
                                            <span className="gem-tier">{getTierText(totalVal)}</span>
                                            {!isClassic && (
                                                <span className="gem-base font-mono">基础 {ba[key]}</span>
                                            )}
                                            <strong className="gem-val font-mono" style={{ color: meta.color }}>
                                                {totalVal}
                                            </strong>
                                        </div>
                    </div>

                                    <div className="gem-controls">
                                        <button
                                            type="button"
                                            className="gem-step-btn"
                                            onClick={() => {
                                                sfx.playClick()
                                                allocator(key, val - 1)
                                            }}
                                            aria-label={`减少${properties[key]}`}
                                        >
                                            −
                                        </button>

                                        <div className="gem-segments">
                                            {Array.from({ length: 10 }).map((_, idx) => {
                                                const segVal = idx + 1
                                                const active = val >= segVal
                                                return (
                                                    <button
                                                        key={segVal}
                                                        type="button"
                                                        className={`gem-seg ${active ? 'is-lit' : ''}`}
                                                        style={
                                                            active
                                                                ? ({ '--seg-color': meta.color } as React.CSSProperties)
                                                                : undefined
                                                        }
                                                        onClick={() => {
                                                            sfx.playClick()
                                                            allocator(key, val === segVal ? segVal - 1 : segVal)
                                                        }}
                                                        title={`设为 ${segVal}`}
                                                    />
                                                )
                                            })}
                                        </div>

                                        <button
                                            type="button"
                                            className="gem-step-btn"
                                            onClick={() => {
                                                sfx.playClick()
                                                allocator(key, val + 1)
                                            }}
                                            aria-label={`增加${properties[key]}`}
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>

                    <div className="alloc-actions">
                        <button
                            type="button"
                            className="g-btn g-btn--slate"
                            onClick={() => {
                                sfx.playDice()
                                random()
                            }}
                        >
                            <IvoryDiceSvg face={5} size={20} />
                            <span>随机分配</span>
                        </button>
                        <button
                            type="button"
                            className={`g-btn ${left === 0 ? 'g-btn--gold' : 'g-btn--disabled'} alloc-go-btn`}
                            onClick={handleNext}
                        >
                            <CompassAstrolabeIcon size={17} />
                            <span>{left === 0 ? '正式出生 · 开启人生 →' : `还有 ${left} 点属性未分配`}</span>
                        </button>
                    </div>
                </section>
            </main>
        </div>
    )
}

export default Alloc
