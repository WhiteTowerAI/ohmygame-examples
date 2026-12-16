import React, { useEffect, useRef } from 'react'

export interface StageInfo {
    id: 'baby' | 'child' | 'teen' | 'youth' | 'middle' | 'elder' | 'immortal'
    label: string
    sub: string
    accent: string
}

export function getStageInfo(age: number): StageInfo {
    if (age <= 3) return { id: 'baby', label: '牙牙学语', sub: '婴幼', accent: '#e08b46' }
    if (age <= 11) return { id: 'child', label: '无忧童年', sub: '童年', accent: '#58a878' }
    if (age <= 18) return { id: 'teen', label: '青春求学', sub: '少年', accent: '#5a9fd4' }
    if (age <= 35) return { id: 'youth', label: '独立闯荡', sub: '青年', accent: '#d95b58' }
    if (age <= 59) return { id: 'middle', label: '岁月沉淀', sub: '中年', accent: '#e0a84c' }
    if (age <= 99) return { id: 'elder', label: '从容晚晴', sub: '晚年', accent: '#b894d4' }
    return { id: 'immortal', label: '百岁传奇', sub: '百岁', accent: '#ffe07d' }
}

/** Helper to paint an integer grid of single-character palette keys onto a crisp pixel canvas */
function paintGrid(
    ctx: CanvasRenderingContext2D,
    rows: string[],
    palette: Record<string, string | null>
) {
    for (let y = 0; y < rows.length; y++) {
        const row = rows[y]!
        for (let x = 0; x < row.length; x++) {
            const ch = row[x]!
            const col = palette[ch]
            if (col) {
                ctx.fillStyle = col
                ctx.fillRect(x, y, 1, 1)
            }
        }
    }
}

// ============================================================================
// 1. PixelAvatar — True 24×24 Pixel-Art RPG Character Portrait
// ============================================================================
export interface PixelAvatarProps {
    age?: number
    highlightTrait?: 'charm' | 'intelligence' | 'strength' | 'money' | null
    size?: number
    className?: string
}

export const PixelAvatar: React.FC<PixelAvatarProps> = ({
    age = 20,
    highlightTrait = null,
    size = 52,
    className,
}) => {
    const ref = useRef<HTMLCanvasElement | null>(null)
    const stage = getStageInfo(age)

    useEffect(() => {
        const cvs = ref.current
        if (!cvs) return
        const ctx = cvs.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, 24, 24)

        // Framed 24×24 pixel portrait box
        const bgDark = '#171324'
        const bgMid = '#241e38'
        const rim = stage.accent
        const ink = '#0b0912'

        // Background dithering
        ctx.fillStyle = bgDark
        ctx.fillRect(0, 0, 24, 24)
        ctx.fillStyle = bgMid
        for (let y = 2; y < 22; y++) {
            for (let x = 2; x < 22; x++) {
                if ((x + y) % 2 === 0 || y > 13) ctx.fillRect(x, y, 1, 1)
            }
        }

        // Pixel portrait frame border
        ctx.fillStyle = ink
        ctx.fillRect(0, 0, 24, 1)
        ctx.fillRect(0, 23, 24, 1)
        ctx.fillRect(0, 0, 1, 24)
        ctx.fillRect(23, 0, 1, 24)
        ctx.fillStyle = rim
        ctx.fillRect(1, 1, 22, 1)
        ctx.fillRect(1, 22, 22, 1)
        ctx.fillRect(1, 1, 1, 22)
        ctx.fillRect(22, 1, 1, 22)
        // Corner rivets
        ctx.fillStyle = '#fff3c4'
        ctx.fillRect(2, 2, 1, 1)
        ctx.fillRect(21, 2, 1, 1)
        ctx.fillRect(2, 21, 1, 1)
        ctx.fillRect(21, 21, 1, 1)

        // Character palette
        const skinLight = '#fbe1c5'
        const skinMid = '#e3ae86'
        const skinShade = '#b57854'
        const blush = '#d96862'

        const hairMain =
            stage.id === 'elder'
                ? '#d4d5e0'
                : stage.id === 'immortal'
                  ? '#fff0b8'
                  : stage.id === 'middle'
                    ? '#3c3342'
                    : '#1f1826'
        const hairHi =
            stage.id === 'elder'
                ? '#f4f5fa'
                : stage.id === 'immortal'
                  ? '#ffffff'
                  : '#54465e'

        const robeMain =
            highlightTrait === 'money'
                ? '#d99b38'
                : highlightTrait === 'intelligence'
                  ? '#3f7cb8'
                  : highlightTrait === 'charm'
                    ? '#c94953'
                    : highlightTrait === 'strength'
                      ? '#3f8f67'
                      : stage.id === 'baby'
                        ? '#e08b46'
                        : stage.id === 'child'
                          ? '#4c946e'
                          : stage.id === 'teen'
                            ? '#447eb3'
                            : stage.id === 'youth'
                              ? '#b8424c'
                              : stage.id === 'middle'
                                ? '#8c5e32'
                                : stage.id === 'elder'
                                  ? '#665875'
                                  : '#d49e3b'
        const robeShade = '#1d1629'
        const collar = '#f5ead6'
        const gold = '#ffd875'

        // Shoulders & Hanfu/RPG tunic (rows 15..21)
        const pxRect = (x: number, y: number, w: number, h: number, c: string) => {
            ctx.fillStyle = c
            ctx.fillRect(x, y, w, h)
        }

        if (stage.id === 'baby') {
            // Swaddled baby bundle
            pxRect(6, 15, 12, 7, ink)
            pxRect(7, 16, 10, 6, robeMain)
            pxRect(9, 16, 6, 2, collar)
            pxRect(10, 18, 4, 2, gold)
        } else {
            pxRect(5, 16, 14, 6, ink)
            pxRect(6, 16, 12, 6, robeMain)
            pxRect(6, 17, 2, 5, robeShade)
            pxRect(16, 17, 2, 5, robeShade)
            // Crossed collar V
            pxRect(9, 15, 2, 3, collar)
            pxRect(13, 15, 2, 3, collar)
            pxRect(10, 17, 4, 3, collar)
            pxRect(11, 19, 2, 3, gold)
        }

        // Head & Face (x: 7..16, y: 6..15)
        pxRect(7, 6, 10, 9, ink)
        pxRect(8, 7, 8, 8, skinLight)
        pxRect(8, 13, 8, 2, skinMid)
        pxRect(7, 10, 1, 3, skinShade) // left ear
        pxRect(16, 10, 1, 3, skinShade) // right ear

        // Eyes & Brows
        if (stage.id === 'elder') {
            pxRect(9, 9, 2, 1, hairHi)
            pxRect(13, 9, 2, 1, hairHi)
            pxRect(9, 10, 2, 1, ink)
            pxRect(13, 10, 2, 1, ink)
        } else {
            pxRect(9, 10, 2, 2, ink)
            pxRect(13, 10, 2, 2, ink)
            pxRect(9, 10, 1, 1, '#ffffff')
            pxRect(13, 10, 1, 1, '#ffffff')
        }
        // Cheeks & Mouth
        pxRect(8, 12, 1, 1, blush)
        pxRect(15, 12, 1, 1, blush)
        pxRect(11, 13, 2, 1, skinShade)

        // Hair & Headgear per life stage
        if (stage.id === 'baby') {
            // Cute single tuft
            pxRect(11, 5, 2, 2, hairMain)
            pxRect(12, 4, 2, 1, hairMain)
        } else if (stage.id === 'child') {
            // Twin side buns (总角)
            pxRect(7, 5, 10, 3, hairMain)
            pxRect(9, 6, 6, 1, hairHi)
            pxRect(5, 6, 2, 3, hairMain)
            pxRect(17, 6, 2, 3, hairMain)
            pxRect(6, 5, 1, 1, '#e05a58')
            pxRect(17, 5, 1, 1, '#e05a58')
        } else if (stage.id === 'teen' || stage.id === 'youth') {
            // High topknot + gold/jade headband
            pxRect(7, 5, 10, 3, hairMain)
            pxRect(7, 7, 1, 4, hairMain)
            pxRect(16, 7, 1, 4, hairMain)
            pxRect(10, 3, 4, 2, hairMain)
            pxRect(10, 5, 4, 1, gold)
            pxRect(8, 6, 3, 1, hairHi)
        } else if (stage.id === 'middle') {
            // Scholar cap + neat moustache
            pxRect(7, 5, 10, 3, hairMain)
            pxRect(9, 3, 6, 2, ink)
            pxRect(10, 3, 4, 2, gold)
            pxRect(10, 13, 4, 1, hairMain)
        } else {
            // Elder / Immortal: silver hair + flowing beard + lotus crown
            pxRect(7, 5, 10, 3, hairMain)
            pxRect(7, 7, 1, 5, hairMain)
            pxRect(16, 7, 1, 5, hairMain)
            pxRect(10, 3, 4, 2, stage.id === 'immortal' ? gold : hairHi)
            // Pixel beard
            pxRect(9, 14, 6, 3, hairMain)
            pxRect(10, 17, 4, 2, hairHi)
            if (stage.id === 'immortal') {
                // Radiant halo pixels
                pxRect(5, 3, 1, 1, gold)
                pxRect(18, 3, 1, 1, gold)
                pxRect(11, 2, 2, 1, '#ffffff')
            }
        }

        // Trait pixel accessory
        if (highlightTrait === 'intelligence') {
            // Pixel spectacles
            pxRect(8, 10, 1, 1, gold)
            pxRect(11, 10, 2, 1, gold)
            pxRect(15, 10, 1, 1, gold)
        } else if (highlightTrait === 'money') {
            // Gold hairpin / coin gem
            pxRect(11, 4, 2, 2, gold)
        }
    }, [age, highlightTrait, stage.accent, stage.id])

    return (
        <canvas
            ref={ref}
            width={24}
            height={24}
            className={className}
            aria-label={stage.label}
            style={{
                width: size,
                height: size,
                imageRendering: 'pixelated',
                flexShrink: 0,
                display: 'block',
            }}
        />
    )
}

// ============================================================================
// 2. PixelDice — True 16×16 Pixel-Art Shaded Ivory & Cinnabar Die
// ============================================================================
export const PixelDice: React.FC<{ face: number; size?: number; className?: string }> = ({
    face,
    size = 32,
    className,
}) => {
    const ref = useRef<HTMLCanvasElement | null>(null)

    useEffect(() => {
        const cvs = ref.current
        if (!cvs) return
        const ctx = cvs.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, 16, 16)

        const pal: Record<string, string | null> = {
            '.': null,
            'k': '#0e0b16',
            's': '#785a3c',
            'm': '#d9c39e',
            'i': '#f7ecd8',
            'h': '#ffffff',
        }
        const box = [
            '.kkkkkkkkkkkkkk.',
            'khhhhhhhhhhhhhmk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'khiiiiiiiiiiiimk',
            'kmmmmmmmmmmmmmsk',
            'kssssssssssssssk',
            '.kkkkkkkkkkkkkk.',
        ]
        paintGrid(ctx, box, pal)

        const pipMap: Record<number, [number, number, boolean?][]> = {
            1: [[7, 6, true]],
            2: [[4, 4], [10, 10]],
            3: [[4, 4], [7, 7, true], [10, 10]],
            4: [[4, 4, true], [10, 4, true], [4, 10, true], [10, 10, true]],
            5: [[4, 4], [10, 4], [7, 7, true], [4, 10], [10, 10]],
            6: [[4, 3], [10, 3], [4, 7], [10, 7], [4, 11], [10, 11]],
        }
        const pts = pipMap[face] ?? pipMap[6]!
        for (const [px, py, isRed] of pts) {
            const sz = face === 1 ? 3 : 2
            ctx.fillStyle = isRed ? '#c9342e' : '#211829'
            ctx.fillRect(px, py, sz, sz)
            if (face === 1) {
                ctx.fillStyle = '#ff9c8a'
                ctx.fillRect(px, py, 1, 1)
            }
        }
    }, [face])

    return (
        <canvas
            ref={ref}
            width={16}
            height={16}
            className={className}
            aria-hidden="true"
            style={{
                width: size,
                height: size,
                imageRendering: 'pixelated',
                display: 'block',
                flexShrink: 0,
            }}
        />
    )
}

// ============================================================================
// 3. PixelTalentEmblem — 16×16 Seeded Pixel-Art Rune/Relic Icon for Talent Cards
// ============================================================================
const EMBLEM_PATTERNS: string[][] = [
    // 0: Sword / Blade
    [
        '.......hh.......',
        '......hbbh......',
        '......hbbh......',
        '.....hbbbbh.....',
        '.....hbbbbh.....',
        '....hbbbbbbh....',
        '....hbbbbbbh....',
        '...hhhhhhhhhh...',
        '..gggggggggggg..',
        '......gggg......',
        '......gddg......',
        '......gddg......',
        '.....gggggg.....',
        '......gggg......',
    ],
    // 1: Star / Astrolabe
    [
        '.......hh.......',
        '.......hh.......',
        '......hbbh......',
        '.....hbbbbh.....',
        '..hhhbbbbbbhhh..',
        '.hbbbbbbbbbbbbh.',
        '..hhhbbbbbbhhh..',
        '.....hbbbbh.....',
        '....hbbhhbbh....',
        '...hbbh..hbbh...',
        '..hbh......hbh..',
        '................',
        '......gggg......',
        '.....gggggg.....',
    ],
    // 2: Ancient Tome / Scroll
    [
        '..gggggggggggg..',
        '.ghhhhhhhhhhhhg.',
        '.ghbbbbbbbbbbhg.',
        '.ghbhhhhhhhhbhg.',
        '.ghbbbbbbbbbbhg.',
        '.ghbhhhhhhbbbhg.',
        '.ghbbbbbbbbbbhg.',
        '.ghbhhhhhhhhbhg.',
        '.ghbbbbbbbbbbhg.',
        '.ghbhhhhbbbbbhg.',
        '.ghbbbbbbbbbbhg.',
        '.ghhhhhhhhhhhhg.',
        '..gggggggggggg..',
        '....gg....gg....',
    ],
    // 3: Gourd / Elixir Bottle
    [
        '......gggg......',
        '.....ghhhhg.....',
        '.....gbbbbg.....',
        '......gbbg......',
        '....ghhhhhhg....',
        '...ghbbbbbbhg...',
        '..ghbbbbbbbbhg..',
        '..ghbbhhhhbbhg..',
        '..ghbbbbbbbbhg..',
        '..ghbbbbbbbbhg..',
        '...ghbbbbbbhg...',
        '....ghddddhg....',
        '.....gggggg.....',
        '................',
    ],
    // 4: Coin / Treasure Seal
    [
        '....gggggggg....',
        '..gghhhhhhhhgg..',
        '.ghhbbbbbbbbhhg.',
        '.ghbbbbbbbbbbhg.',
        'ghbbbggggggbbbhg',
        'ghbbg......gbbhg',
        'ghbbg......gbbhg',
        'ghbbg......gbbhg',
        'ghbbbggggggbbbhg',
        '.ghbbbbbbbbbbhg.',
        '.ghhddddddddhhg.',
        '..ggddddddddgg..',
        '....gggggggg....',
        '................',
    ],
    // 5: Lotus / Flame Spirit
    [
        '.......hh.......',
        '......hbbh......',
        '.....hbbbbh.....',
        '..hh.hbbbbh.hh..',
        '.hbbhhbbbbhhbbh.',
        '.hbbbbbbbbbbbbh.',
        '.hbbbbhhhhbbbbh.',
        '..hbbbbbbbbbbh..',
        '...hbbbbbbbbh...',
        '....gggggggg....',
        '...ghhhhhhhhg...',
        '....gggggggg....',
        '................',
        '................',
    ],
]

const GRADE_RAMPS: Record<number, { h: string; b: string; d: string; g: string }> = {
    0: { h: '#d8d2c5', b: '#9c9282', d: '#5e564b', g: '#3d3730' },
    1: { h: '#b8e8ff', b: '#4fa3d9', d: '#275c85', g: '#1d3b59' },
    2: { h: '#f5c4ff', b: '#b85cd9', d: '#6c2b8a', g: '#421a57' },
    3: { h: '#fff3b8', b: '#f0943a', d: '#b8332a', g: '#6e1918' },
}

export const PixelTalentEmblem: React.FC<{ id: number; grade: number; size?: number }> = ({
    id,
    grade,
    size = 24,
}) => {
    const ref = useRef<HTMLCanvasElement | null>(null)

    useEffect(() => {
        const cvs = ref.current
        if (!cvs) return
        const ctx = cvs.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, 16, 16)

        const ramp = GRADE_RAMPS[grade] ?? GRADE_RAMPS[0]!
        const pat = EMBLEM_PATTERNS[Math.abs(id) % EMBLEM_PATTERNS.length]!
        paintGrid(
            ctx,
            ['................', ...pat, '................'],
            { '.': null, h: ramp.h, b: ramp.b, d: ramp.d, g: ramp.g }
        )
    }, [id, grade])

    return (
        <canvas
            ref={ref}
            width={16}
            height={16}
            aria-hidden="true"
            style={{
                width: size,
                height: size,
                imageRendering: 'pixelated',
                display: 'block',
                flexShrink: 0,
            }}
        />
    )
}

// ============================================================================
// 4. PixelIcon — Crisp 12×12 Pixel-Art UI Icons
// ============================================================================
export type PixelIconKind =
    | 'compass'
    | 'medal'
    | 'scroll'
    | 'lock'
    | 'soundOn'
    | 'soundOff'
    | 'play'
    | 'pause'

const ICON_GRIDS: Record<PixelIconKind, string[]> = {
    compass: [
        '....kkkk....',
        '..kkggggkk..',
        '.kgghhhhggk.',
        '.kgh.rr.hgk.',
        'kgh..rr..hgk',
        'kghrrrrrrhgk',
        'kgh..bb..hgk',
        '.kgh.bb.hgk.',
        '.kggddddggk.',
        '..kkggggkk..',
        '....kkkk....',
        '............',
    ],
    medal: [
        '..kkkkkkkk..',
        '.kggggggggk.',
        '.kghhhhhhgk.',
        '.kghrrrrhgk.',
        '.kghrhhhrgk.',
        '.kghrrrrhgk.',
        '.kghhhhhhgk.',
        '.kggggggggk.',
        '..kkkkkkkk..',
        '...kr..rk...',
        '...kr..rk...',
        '............',
    ],
    scroll: [
        '.kkkkkkkkkk.',
        'kggggggggggk',
        '.khhhhhhhhk.',
        '.khddddddhk.',
        '.khhhhhhhhk.',
        '.khddddddhk.',
        '.khhhhhhhhk.',
        '.khddddhhhk.',
        '.khhhhhhhhk.',
        'kggggggggggk',
        '.kkkkkkkkkk.',
        '............',
    ],
    lock: [
        '....kkkk....',
        '...kggggk...',
        '...kg..gk...',
        '...kg..gk...',
        '.kkkkkkkkkk.',
        '.kggggggggk.',
        '.kghhhhhhgk.',
        '.kghhkkhhgk.',
        '.kghhkkhhgk.',
        '.kgddddddgk.',
        '.kkkkkkkkkk.',
        '............',
    ],
    soundOn: [
        '......kk....',
        '.....kghk...',
        '...kkkghk.k.',
        '..kgggggk..k',
        '..kghhhgk.k.',
        '..kgggggk..k',
        '...kkkghk.k.',
        '.....kghk...',
        '......kk....',
        '............',
        '............',
        '............',
    ],
    soundOff: [
        '......kk....',
        '.....kghk...',
        '...kkkghk...',
        '..kgggggk.r.',
        '..kghhhgkr.r',
        '..kgggggk.r.',
        '...kkkghkr.r',
        '.....kghk...',
        '......kk....',
        '............',
        '............',
        '............',
    ],
    play: [
        '..kk........',
        '..kgkk......',
        '..kghgkk....',
        '..kghhhgkk..',
        '..kghhhhhgk.',
        '..kghhhgkk..',
        '..kghgkk....',
        '..kgkk......',
        '..kk........',
        '............',
        '............',
        '............',
    ],
    pause: [
        '..kkk..kkk..',
        '..kgh..kgh..',
        '..kgh..kgh..',
        '..kgh..kgh..',
        '..kgh..kgh..',
        '..kgh..kgh..',
        '..kgh..kgh..',
        '..kgh..kgh..',
        '..kkk..kkk..',
        '............',
        '............',
        '............',
    ],
}

export const PixelIcon: React.FC<{ kind: PixelIconKind; size?: number; className?: string }> = ({
    kind,
    size = 16,
    className,
}) => {
    const ref = useRef<HTMLCanvasElement | null>(null)

    useEffect(() => {
        const cvs = ref.current
        if (!cvs) return
        const ctx = cvs.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, 12, 12)
        paintGrid(ctx, ICON_GRIDS[kind], {
            '.': null,
            k: '#0e0b16',
            g: '#e0a84c',
            h: '#fff3c4',
            d: '#8c6438',
            r: '#d94841',
            b: '#4fa3d9',
        })
    }, [kind])

    return (
        <canvas
            ref={ref}
            width={12}
            height={12}
            className={className}
            aria-hidden="true"
            style={{
                width: size,
                height: size,
                imageRendering: 'pixelated',
                display: 'block',
                flexShrink: 0,
            }}
        />
    )
}
