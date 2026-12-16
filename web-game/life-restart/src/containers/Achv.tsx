import { useAchv, useGoHome } from '@remake/hooks'
import { judge, judgeGrade, judgeGradeByValue } from '@/config'
import { rates } from '@remake/data/etc/display'
import { achievements, type Achievement } from '@remake/data'
import { SealMedalIcon, LockSealIcon } from '@/components/GameIcons'
import { sfx } from '@/utils/sfx'
import './Achv.css'

export function AchievementItem({ id, colled }: { id: Achievement['id']; colled: boolean }) {
    const { name, grade, description, hide } = achievements.get(id)!
    const lockedSecret = hide && !colled
    return (
        <li className={`trophy-card grade-${grade} ${colled ? 'is-unlocked' : 'is-locked'}`}>
            <div className="trophy-head">
                <span className="trophy-icon">
                    {colled ? <SealMedalIcon size={16} /> : <LockSealIcon size={16} />}
                </span>
                <strong className="trophy-name font-serif-title">{lockedSecret ? '未解锁隐藏成就' : name}</strong>
            </div>
            <p className="trophy-desc">{lockedSecret ? '在人生旅途中触发特定际遇后自动解锁' : description}</p>
        </li>
    )
}

export function Achv() {
    const goHome = useGoHome()
    const [stats, sorted] = useAchv()
    const jtimes = judge('times', stats.times)
    const gtimes = judgeGrade('times', jtimes)
    const jachv = judge('achievements', stats.achv)
    const gachv = judgeGrade('achievements', jachv)
    const gevent = judgeGradeByValue('event', stats.event)
    const revent = stats.event.toFixed(1) + '%'
    const gtalent = judgeGradeByValue('talent', stats.talent)
    const rtalent = stats.talent.toFixed(1) + '%'

    return (
        <div className="screen g-stage achv-stage">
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
                    <SealMedalIcon size={15} />
                    <span>成就图鉴</span>
                </div>
                <div style={{ width: 96 }} />
            </header>

            <main className="achv-body hide-scrollbar">
                <section className="achv-overview">
                    <div className={`achv-metric grade-${gtimes}`}>
                        <span>重开次数</span>
                        <strong className="font-mono">{stats.times} 次</strong>
                        <small>{rates.times[jtimes]}</small>
                    </div>
                    <div className={`achv-metric grade-${gachv}`}>
                        <span>已获成就</span>
                        <strong className="font-mono">{stats.achv} 项</strong>
                        <small>{rates.achievement[jachv]}</small>
                    </div>
                    <div className={`achv-metric grade-${gevent}`}>
                        <span>事件探索率</span>
                        <strong className="font-mono">{revent}</strong>
                        <div className="achv-pbar"><i style={{ width: revent }} /></div>
                    </div>
                    <div className={`achv-metric grade-${gtalent}`}>
                        <span>天赋收集率</span>
                        <strong className="font-mono">{rtalent}</strong>
                        <div className="achv-pbar"><i style={{ width: rtalent }} /></div>
                    </div>
                </section>

                <ul className="trophy-grid">
                    {sorted.map(({ id, colled }) => (
                        <AchievementItem key={id} id={id} colled={colled} />
                    ))}
                </ul>
            </main>
        </div>
    )
}

export default Achv
