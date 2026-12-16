import { useGoHome } from '@remake/hooks'
import { specialThanks, SpecialThanksGroup as Group } from '@remake/data'
import type { SpecialThanks } from '@remake/data'
import { shuffle } from '@remake/vitex'
import { ScrollIcon } from '@/components/GameIcons'
import { sfx } from '@/utils/sfx'
import './Thanks.css'

const groups = Map.groupBy(specialThanks, item => item.group)

export function Person({ item }: { item: SpecialThanks }) {
    return (
        <li
            className="credit-pill"
            style={{ '--custom-color': item.color } as React.CSSProperties}
        >
            <strong className="credit-name">{item.name}</strong>
            {item.comment && <span className="credit-comment">{item.comment}</span>}
        </li>
    )
}

export function Thanks() {
    const goHome = useGoHome()
    const group1 = shuffle(groups.get(Group.G1) ?? [])
    const group2 = shuffle(groups.get(Group.G2) ?? [])
    return (
        <div className="screen g-stage thanks-stage">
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
                <div className="g-step-badge">
                    <ScrollIcon size={15} />
                    <span>制作与鸣谢</span>
                </div>
                <div style={{ width: 96 }} />
            </header>

            <main className="thanks-body hide-scrollbar">
                <section className="thanks-panel">
                    <div className="panel-caption">核心开发与特别鸣谢</div>
                    <ul className="credit-grid">
                        {group1.map((item, index) => (
                            <Person key={index} item={item} />
                        ))}
                    </ul>
                </section>

                <section className="thanks-panel">
                    <div className="panel-caption">事件与天赋共创作者</div>
                    <ul className="credit-tags">
                        {group2.map((item, index) => (
                            <Person key={index} item={item} />
                        ))}
                    </ul>
                </section>
            </main>
        </div>
    )
}

export default Thanks
