import { PullCount } from '@/config'
import { useModeChoose, useGoHome } from '@remake/hooks'
import { PixelAvatar, PixelTalentEmblem } from '@/components/PixelSprites'
import { sfx } from '@/utils/sfx'
import './Mode.css'

export function Mode() {
    const [ModeEnum, choose] = useModeChoose()
    const goHome = useGoHome()

    return (
        <div className="screen g-stage mode-stage">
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
                <div className="g-step-badge">第一步 · 选择人生模式</div>
                <div style={{ width: 96 }} />
            </header>

            <main className="mode-body hide-scrollbar">
                <div className="mode-heading px-box">
                    <h2 className="font-serif-title">选择本局人生起点</h2>
                    <p>自由搭配初始天赋与四维属性，或体验特定人物档案踏上百岁旅程</p>
                </div>

                <div className="mode-cards">
                    <button
                        type="button"
                        className="mode-plaque px-box--gold"
                        onClick={() => {
                            sfx.playCardSelect(true)
                            choose(ModeEnum.Classic)
                        }}
                    >
                        <div className="plaque-tag">标准玩法 · 自由成长</div>
                        <div className="plaque-emblem">
                            <PixelAvatar age={18} highlightTrait="money" size={54} />
                            <PixelTalentEmblem id={1} grade={3} size={34} />
                        </div>
                        <h3 className="plaque-title font-serif-title">经典模式</h3>
                        <p className="plaque-desc">
                            从十张随机天赋卡中挑选三项初始特质，自由分配二十点基础属性，在关键岔路亲手改写命运走向。
                        </p>
                        <div className="plaque-pills">
                            <span>{PullCount} 连抽卡</span>
                            <span>自由加点</span>
                            <span>岔路抉择</span>
                        </div>
                        <div className="plaque-cta">进入经典模式 →</div>
                    </button>

                    <button
                        type="button"
                        className="mode-plaque px-box"
                        onClick={() => {
                            sfx.playCardSelect(true)
                            choose(ModeEnum.Celebrity)
                        }}
                    >
                        <div className="plaque-tag plaque-tag--jade">特色剧本 · 专属设定</div>
                        <div className="plaque-emblem">
                            <PixelAvatar age={32} highlightTrait="intelligence" size={54} />
                            <PixelTalentEmblem id={2} grade={2} size={34} />
                        </div>
                        <h3 className="plaque-title font-serif-title">名人模式</h3>
                        <p className="plaque-desc">
                            抽取不同传奇人物的初始档案——或生成六千万分之一「独一无二的我」，带着专属特质开启人生。
                        </p>
                        <div className="plaque-pills">
                            <span>人物档案</span>
                            <span>固定天赋</span>
                            <span>专属定制</span>
                        </div>
                        <div className="plaque-cta">选择人物档案 →</div>
                    </button>
                </div>
            </main>
        </div>
    )
}

export default Mode
