import React from 'react'
import { PixelAvatar, getStageInfo, type StageInfo } from '@/components/PixelSprites'

export { getStageInfo, type StageInfo }

interface Props {
    age?: number
    highlightTrait?: 'charm' | 'intelligence' | 'strength' | 'money' | null
    size?: number
}

export const StageAvatar: React.FC<Props> = ({ age = 20, highlightTrait = null, size = 52 }) => (
    <PixelAvatar age={age} highlightTrait={highlightTrait} size={size} />
)

export default StageAvatar
