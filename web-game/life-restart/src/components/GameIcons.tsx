import React from 'react'
import { PixelDice, PixelIcon } from '@/components/PixelSprites'

interface IconProps {
    size?: number
    className?: string
}

export const IvoryDiceSvg: React.FC<{ face: number; size?: number; className?: string }> = ({
    face,
    size = 32,
    className,
}) => <PixelDice face={face} size={size} className={className} />

export const ScrollIcon: React.FC<IconProps> = ({ size = 16, className }) => (
    <PixelIcon kind="scroll" size={size} className={className} />
)

export const SealMedalIcon: React.FC<IconProps> = ({ size = 16, className }) => (
    <PixelIcon kind="medal" size={size} className={className} />
)

export const LockSealIcon: React.FC<IconProps> = ({ size = 16, className }) => (
    <PixelIcon kind="lock" size={size} className={className} />
)

export const SoundOnIcon: React.FC<IconProps> = ({ size = 16, className }) => (
    <PixelIcon kind="soundOn" size={size} className={className} />
)

export const SoundOffIcon: React.FC<IconProps> = ({ size = 16, className }) => (
    <PixelIcon kind="soundOff" size={size} className={className} />
)

export const CompassAstrolabeIcon: React.FC<IconProps> = ({ size = 16, className }) => (
    <PixelIcon kind="compass" size={size} className={className} />
)

export const PlayStepIcon: React.FC<IconProps> = ({ size = 14, className }) => (
    <PixelIcon kind="play" size={size} className={className} />
)

export const PauseStepIcon: React.FC<IconProps> = ({ size = 14, className }) => (
    <PixelIcon kind="pause" size={size} className={className} />
)
