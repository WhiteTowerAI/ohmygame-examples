import { type Talent as T, talents } from '@remake/data'
import { PixelTalentEmblem } from '@/components/PixelSprites'
import './Talent.css'

export interface TalentProps {
    id: T['id']
    selected?: boolean
    compact?: boolean
}

const GRADE_META: Record<number, { rank: string; title: string }> = {
    0: { rank: 'N', title: '普通' },
    1: { rank: 'R', title: '稀有' },
    2: { rank: 'SR', title: '史诗' },
    3: { rank: 'SSR', title: '传说' },
}

export function Talent({ id, selected, compact }: TalentProps) {
    const talent = talents.get(id)
    if (!talent) return null
    const grade = talent.grade ?? 0
    const meta = GRADE_META[grade] ?? GRADE_META[0]!

    return (
        <div
            className={`fate-card grade-${grade} ${selected ? 'is-selected' : ''} ${compact ? 'is-compact' : ''}`}
        >
            <div className="fate-card-head">
                <div className="fate-emblem-wrap">
                    <PixelTalentEmblem id={id} grade={grade} size={compact ? 18 : 22} />
                    <span className="fate-rank">
                        {meta.title}
                    </span>
                </div>
                {selected && <span className="fate-seal">已选</span>}
            </div>
            <div className="fate-name">{talent.name}</div>
            <div className="fate-desc">{talent.description}</div>
        </div>
    )
}

export default Talent
