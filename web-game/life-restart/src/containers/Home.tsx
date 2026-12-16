import { useState } from 'react'
import { useRemake, useGoAchv, useGoThanks, useProfile } from '@remake/hooks'
import { PixelAvatar, PixelIcon } from '@/components/PixelSprites'
import { sfx } from '@/utils/sfx'
import './Home.css'

export default function Home() {
    const remake = useRemake()
    const goAchv = useGoAchv()
    const goThanks = useGoThanks()
    const [profile] = useProfile()
    const [muted, setMuted] = useState(sfx.isMuted())

    const achvCount = Array.isArray(profile.achievements)
        ? profile.achievements.length
        : (profile.achievements as unknown as { size?: number })?.size ?? 0

    return (
        <div className="screen home-stage hide-scrollbar">
            <header className="home-topbar">
                <div className="home-stats-ribbon px-box">
                    <span className="ribbon-lamp" />
                    <span>重开记录 <strong className="font-mono">{profile.times}</strong> 次</span>
                    <span className="dot">·</span>
                    <span>已获成就 <strong className="font-mono">{achvCount}</strong> 项</span>
                </div>
                <button
                    type="button"
                    className="g-btn g-btn--slate home-sfx-btn"
                    onClick={() => setMuted(sfx.toggleMute())}
                >
                    <PixelIcon kind={muted ? 'soundOff' : 'soundOn'} size={15} />
                    <span>{muted ? '静音' : '音效'}</span>
                </button>
            </header>

            <main className="home-hero">
                <div className="home-title-window px-box--gold">
                    <div className="home-seal-tag">时光像素街区 · 互动叙事人生模拟</div>

                    <div className="home-title-row">
                        <PixelAvatar age={18} highlightTrait="charm" size={56} />
                        <div className="home-title-copy">
                            <h1 className="home-logo font-serif-title">人生重开模拟器</h1>
                            <p className="home-tagline">
                                挑选三项初始天赋 · 亲历百岁悲欢际遇 · 在关键岔路做出你的人生选择
                            </p>
                        </div>
                    </div>

                    <div className="home-menu-bar">
                        <button
                            type="button"
                            className="g-btn g-btn--gold home-start-btn"
                            onClick={() => {
                                sfx.playGachaDeal(1)
                                remake()
                            }}
                        >
                            <PixelIcon kind="compass" size={16} />
                            <span>开启新人生</span>
                        </button>

                        <button
                            type="button"
                            className="g-btn g-btn--slate"
                            onClick={() => {
                                sfx.playClick()
                                goAchv()
                            }}
                        >
                            <PixelIcon kind="medal" size={15} />
                            <span>成就图鉴</span>
                        </button>

                        <button
                            type="button"
                            className="g-btn g-btn--slate"
                            onClick={() => {
                                sfx.playClick()
                                goThanks()
                            }}
                        >
                            <PixelIcon kind="scroll" size={15} />
                            <span>制作与鸣谢</span>
                        </button>
                    </div>
                </div>
            </main>

            <footer className="home-bottom-hint">
                <span>按住画面左右拖动可浏览六段人生街区：童年老街 → 观星高台</span>
            </footer>
        </div>
    )
}
