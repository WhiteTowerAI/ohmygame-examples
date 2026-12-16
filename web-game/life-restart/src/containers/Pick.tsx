import {
    useTalentPuller,
    useTalentPicker,
    useTalentSubmit,
    useSubmitIsEnable,
    useGoHome,
} from '@remake/hooks'
import { talents as talentDB } from '@remake/data'
import { PullCount, dev } from '@/config'
import { toastMsg } from '@/toast'
import Talent from '@/components/Talent'
import { PixelTalentEmblem, PixelIcon } from '@/components/PixelSprites'
import { sfx } from '@/utils/sfx'
import './Pick.css'

export function Pick() {
    const [pulled, puller] = useTalentPuller()
    const [picked, picker] = useTalentPicker()
    const { enabled, min, max } = useSubmitIsEnable()
    const submit = useTalentSubmit()
    const goHome = useGoHome()

    const needText = min === max ? `${min}` : `${min}~${max}`
    const msg = enabled ? '确认天赋 · 前往分配属性 →' : `请选择 ${needText} 项初始天赋 (${picked.size}/${max})`

    const handlePull = () => {
        puller()
        sfx.playGachaDeal(2)
    }

    const handleSubmit = () => {
        if (enabled) {
            sfx.playCardSelect(true)
            return submit()
        }
        sfx.playClick()
        toastMsg(`请先选满 ${needText} 项初始天赋`, 'pick-toast')
    }

    const ps = pulled
        ? dev.locked
            ? Array.from(new Set([...dev.locked, ...pulled]))
            : pulled
        : null

    const pickedArr = Array.from(picked)

    return (
        <div className="screen g-stage pick-stage">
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
                <div className="g-step-badge">第二步 · 抽取初始天赋</div>
                <div className="pick-counter px-box font-mono">
                    已选 <strong>{picked.size}</strong> / {max}
                </div>
            </header>

            {!ps ? (
                <main className="pick-summon-wrap hide-scrollbar">
                    <div className="summon-altar px-box--gold" onClick={handlePull} role="button" tabIndex={0}>
                        <div className="summon-relics">
                            <PixelTalentEmblem id={0} grade={1} size={36} />
                            <PixelTalentEmblem id={1} grade={3} size={50} />
                            <PixelTalentEmblem id={4} grade={2} size={36} />
                        </div>
                        <h2 className="summon-title font-serif-title">抽取本局初始天赋</h2>
                        <p className="summon-sub">从数百项人生特质卡中随机生成十张，挑选三张作为本局开局加成</p>
                        <button
                            type="button"
                            className="g-btn g-btn--gold summon-cta"
                            onClick={e => {
                                e.stopPropagation()
                                handlePull()
                            }}
                        >
                            <PixelIcon kind="compass" size={16} />
                            <span>随机抽取 {PullCount} 张天赋卡</span>
                        </button>
                    </div>
                </main>
            ) : (
                <main className="pick-board">
                    <div className="altar-slots">
                        {Array.from({ length: max }).map((_, idx) => {
                            const tid = pickedArr[idx]
                            const t = tid !== undefined ? talentDB.get(tid) : null
                            return (
                                <div
                                    key={idx}
                                    className={`altar-slot ${t ? `filled grade-${t.grade}` : ''}`}
                                    onClick={() => {
                                        if (tid !== undefined) {
                                            sfx.playCardSelect(false)
                                            picker(tid)
                                        }
                                    }}
                                >
                                    {t ? (
                                        <>
                                            <PixelTalentEmblem id={t.id} grade={t.grade ?? 0} size={18} />
                                            <strong>{t.name}</strong>
                                            <span className="slot-remove">移除</span>
                                        </>
                                    ) : (
                                        <span className="slot-empty">天赋槽位 {idx + 1}（待选）</span>
                                    )}
                                </div>
                            )
                        })}
                    </div>

                    <ul className="tarot-grid hide-scrollbar">
                        {ps.map(id => {
                            const isSel = picked.has(id)
                            return (
                                <li
                                    key={id}
                                    className="tarot-item"
                                    onClick={() => {
                                        sfx.playCardSelect(!isSel)
                                        picker(id)
                                    }}
                                >
                                    <Talent id={id} selected={isSel} />
                                </li>
                            )
                        })}
                    </ul>

                    <footer className="pick-footer">
                        <button
                            type="button"
                            className={`g-btn ${enabled ? 'g-btn--gold' : 'g-btn--disabled'} pick-submit-btn`}
                            onClick={handleSubmit}
                        >
                            {msg}
                        </button>
                    </footer>
                </main>
            )}
        </div>
    )
}

export default Pick
