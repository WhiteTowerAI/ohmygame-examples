import React, { useEffect, useRef, useState } from 'react';
import { OrbitControls, Environment, useEnvironment } from '@react-three/drei';
import { Board } from './Board';
import { Square } from 'chess.js';
import { useFrame, useThree } from '@react-three/fiber';
import { PieceState, PieceTheme, EnvironmentPreset } from '../hooks/useChessGame';

const FOREST_HDR_URL = './hdri/forest_slope_1k.hdr';
useEnvironment.preload({ files: FOREST_HDR_URL });

interface SceneProps {
    onMove: (from: Square, to: Square) => boolean;
    turn: string;
    getPossibleMoves: (square: Square) => string[];
    pieces: PieceState[];
    lastMove: { from: Square; to: Square } | null;
    checkSquare: Square | null;
    playerColor: 'w' | 'b';
    hintMove: { from: Square; to: Square } | null;
    attackedSquares: Square[];
    disabled?: boolean;
    pieceTheme: PieceTheme;
    environmentPreset?: EnvironmentPreset;
    blindfoldMode: boolean;
    isCoverMode?: boolean;
}

const CameraController = ({
    playerColor,
    isCoverMode = false,
}: {
    playerColor: 'w' | 'b';
    isCoverMode?: boolean;
}) => {
    const { camera, scene } = useThree();
    const settledFrames = useRef(0);

    useEffect(() => {
        if (isCoverMode) {
            camera.position.set(3.95, 3.6, 5.45);
            if ('fov' in camera) {
                (camera as any).fov = 34;
                camera.updateProjectionMatrix();
            }
            camera.lookAt(-0.4, 0.24, -0.18);
        } else if (playerColor === 'b') {
            camera.position.set(0, 8, -8);
            camera.lookAt(0, 0, 0);
        } else {
            camera.position.set(0, 8, 8);
            camera.lookAt(0, 0, 0);
        }
    }, [playerColor, isCoverMode, camera]);

    useFrame(() => {
        if (!isCoverMode) return;
        // Wait until the real HDR environment texture and GLB piece meshes have settled
        if (scene.environment) {
            settledFrames.current += 1;
            if (settledFrames.current === 16 && document.documentElement.dataset.coverReady !== 'true') {
                document.documentElement.dataset.coverReady = 'true';
            }
        }
    });

    return null;
};

export const Scene = ({
    onMove,
    turn,
    getPossibleMoves,
    pieces,
    lastMove,
    checkSquare,
    playerColor,
    hintMove,
    attackedSquares,
    disabled = false,
    pieceTheme,
    blindfoldMode,
    isCoverMode = false,
}: SceneProps) => {
    const [isInteracting, setIsInteracting] = useState(false);

    return (
        <>
            <CameraController playerColor={playerColor} isCoverMode={isCoverMode} />
            <OrbitControls
                enabled={!isInteracting && !isCoverMode}
                minPolarAngle={0}
                maxPolarAngle={Math.PI / 2.1}
            />
            <ambientLight intensity={0.2} />
            <pointLight position={[10, 10, 10]} intensity={1.5} castShadow />
            <React.Suspense fallback={null}>
                <Environment files={FOREST_HDR_URL} background blur={0.5} />
            </React.Suspense>

            <Board
                onMove={onMove}
                turn={turn}
                getPossibleMoves={getPossibleMoves}
                pieces={pieces}
                lastMove={lastMove}
                checkSquare={checkSquare}
                hintMove={hintMove}
                attackedSquares={attackedSquares}
                onInteractionChange={setIsInteracting}
                disabled={disabled}
                pieceTheme={pieceTheme}
                blindfoldMode={blindfoldMode}
            />
        </>
    );
};
