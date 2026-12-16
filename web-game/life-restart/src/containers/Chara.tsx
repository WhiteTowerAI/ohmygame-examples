import {
    useCharaPuller,
    useCharaPicker,
    useCharaSubmit,
    useUnique,
    useUniqueGenerator,
    convertProps,
    useGoHome,
} from '@remake/hooks'
import type { BaseChara } from '@remake/hooks'
import { judgeGradeByValue } from '@/config'
import { characters } from '@remake/data'
import { properties } from '@remake/data/etc/display'
import { keys } from '@remake/vitex'
import { toastMsg } from '@/toast'
import StageAvatar from '@/components/StageAvatar'
import Talent from '@/components/Talent'
import { IvoryDiceSvg, CompassAstrolabeIcon } from '@/components/GameIcons'
import { sfx } from '@/utils/sfx'
import './Chara.css'

function Details({ detail }: { detail: BaseChara }) {
    const props = convertProps(detail.property)
    return (
        <div className="soul-details">
            <div className="soul-stats">
                {keys(props).map(key => {
                    const v = props[key]
                    const pct = Math.max(8, Math.min(100, (v / 10) * 100))
                    return (
                        <div key={key} className={`soul-stat grade-${judgeGradeByValue(key, v)}`}>
                            <div className="soul-stat-head">
                                <span>{properties[key]}</span>
                                <strong className="font-mono">{v}</strong>
                            </div>
                            <div className="soul-stat-bar">
                                <div className="soul-stat-fill" style={{ width: `${pct}%` }} />
                            </div>
                        </div>
                    )
                })}
            </div>
            <div className="soul-talents">
                {detail.talent.map(id => (
                    <Talent key={id} id={id} compact />
                ))}
            </div>
        </div>
    )
}

function UniqueCard({ selected, onPick }: { selected?: boolean; onPick: () => void }) {
    const [unique, generator] = useUniqueGenerator()
    return (
        <div
            className={`soul-card soul-card--unique ${selected ? 'is-selected' : ''}`}
            onClick={() => {
                sfx.playCardSelect(true)
                onPick()
            }}
        >
            <div className="soul-card-top">
                <StageAvatar age={24} highlightTrait="charm" size={52} />
                <div>
                    <span className="soul-badge">专属定制 · 唯一档案</span>
                    <h3 className="soul-name font-serif-title">独一无二的我</h3>
                </div>
            </div>
            {unique ? (
                <Details detail={unique} />
            ) : (
                <div className="soul-gen-box">
                    <p>六千万分之一专属于你的初始人物档案，自动生成固定四维属性与三项初始特质。</p>
                    <button
                        type="button"
                        className="g-btn g-btn--gold"
                        onClick={e => {
                            e.stopPropagation()
                            sfx.playGachaDeal(3)
                            generator()
                        }}
                    >
                        <span>生成专属档案</span>
                    </button>
                </div>
            )}
        </div>
    )
}

function CharacterCard({
    id,
    idx,
    selected,
    onPick,
}: {
    id: number
    idx: number
    selected?: boolean
    onPick: (id: number) => void
}) {
    const character = characters.get(id)!
    const traits: ('intelligence' | 'charm' | 'strength' | 'money')[] = ['intelligence', 'charm', 'money', 'strength']
    return (
        <div
            className={`soul-card ${selected ? 'is-selected' : ''}`}
            onClick={() => {
                sfx.playCardSelect(true)
                onPick(id)
            }}
        >
            <div className="soul-card-top">
                <StageAvatar age={28 + idx * 8} highlightTrait={traits[id % 4]!} size={52} />
                <div>
                    <span className="soul-badge">特色人物档案</span>
                    <h3 className="soul-name font-serif-title">{character.name}</h3>
                </div>
            </div>
            <Details detail={character} />
        </div>
    )
}

export function Chara() {
    const u = useUnique()
    const [{ unique, characters: list }, puller] = useCharaPuller()
    const [picked, picker] = useCharaPicker()
    const submit = useCharaSubmit()
    const goHome = useGoHome()

    const ready = picked && (picked.type === 'unique' ? !!u : true)

    const handleSubmit = () => {
        if (ready) {
            sfx.playGachaDeal(2)
            return submit(picked)
        }
        sfx.playClick()
        if (!picked) toastMsg('请先选择一张人物档案', 'chara-toast-pick')
        else toastMsg('请先点击生成专属档案', 'chara-toast-unique')
    }

    return (
        <div className="screen g-stage chara-stage">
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
                <div className="g-step-badge">名人模式 · 选择人物档案</div>
                <div style={{ width: 96 }} />
            </header>

            <main className="chara-body hide-scrollbar">
                <div className="soul-grid">
                    {unique && (
                        <UniqueCard
                            selected={picked?.type === 'unique'}
                            onPick={() => picker.unique()}
                        />
                    )}
                    {list.map((id, idx) => (
                        <CharacterCard
                            key={id}
                            id={id}
                            idx={idx}
                            selected={picked?.id === id}
                            onPick={cid => picker.chara(cid)}
                        />
                    ))}
                </div>

                <div className="chara-footer">
                    <button
                        type="button"
                        className="g-btn g-btn--slate"
                        onClick={() => {
                            sfx.playDice()
                            puller()
                        }}
                    >
                        <IvoryDiceSvg face={3} size={20} />
                        <span>换一批人物</span>
                    </button>
                    <button
                        type="button"
                        className={`g-btn ${ready ? 'g-btn--gold' : 'g-btn--disabled'} chara-go-btn`}
                        onClick={handleSubmit}
                    >
                        <CompassAstrolabeIcon size={17} />
                        <span>确认档案 · 开启人生 →</span>
                    </button>
                </div>
            </main>
        </div>
    )
}

export default Chara
