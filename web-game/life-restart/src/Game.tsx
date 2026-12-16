import { useEffect } from 'react'
import { useInit, useWatcher } from '@/hooks/storage'
import { useStep, Step } from '@remake/hooks'
import ToastContainer from '@/toast'
import PixelWorldStage from '@/components/PixelWorldStage'
import Home from '@/containers/Home'
import Mode from '@/containers/Mode'
import Chara from '@/containers/Chara'
import Pick from '@/containers/Pick'
import Alloc from '@/containers/Alloc'
import Play from '@/containers/Play'
import Summary from '@/containers/Summary'
import Achv from '@/containers/Achv'
import Thanks from '@/containers/Thanks'
import './Game.css'

export function Container() {
    switch (useStep()) {
        case Step.Idle:
            return <Home />
        case Step.Mode:
            return <Mode />
        case Step.Chara:
            return <Chara />
        case Step.Pick:
            return <Pick />
        case Step.Alloc:
            return <Alloc />
        case Step.Play:
            return <Play />
        case Step.Summary:
            return <Summary />
        case Step.Achv:
            return <Achv />
        case Step.Thanks:
            return <Thanks />
        default:
            return null
    }
}

const Loading = () => (
    <div className="screen loading">
        <div className="px-loading-box">
            <span className="px-loading-dot" />
            <h2>正在点亮时光街区灯火...</h2>
        </div>
    </div>
)

const Saving = ({ active }: { active: boolean }) => (
    <div className={`saving ${active ? 'active' : ''}`}>存档已自动保存</div>
)

export function Game() {
    const [inited, init] = useInit()
    const saving = useWatcher()
    useEffect(() => {
        if (!inited) init()
    }, [inited, init])
    if (!inited) return <Loading />
    return (
        <>
            <PixelWorldStage />
            <Container />
            <ToastContainer />
            <Saving active={saving} />
        </>
    )
}
export default Game
