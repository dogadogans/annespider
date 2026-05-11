import React, { useEffect, useRef } from 'react';

interface CardSprite {
    rank: number;
    suit: string;
    x: number;
    y: number;
    vx: number;
    vy: number;
}

interface WinCascadeProps {
    completedSuitsCount: number;
    isScorpion?: boolean;
    onFinished?: () => void;
}

const GRAVITY = 0.6;
const BOUNCE = -0.7;

export const WinCascade: React.FC<WinCascadeProps> = ({ completedSuitsCount, isScorpion, onFinished }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const frameRef = useRef<number | undefined>(undefined);

    const stateRef = useRef({
        activeSprites: [] as CardSprite[],
        suitIndex: 0,
        rankIndex: 13,
        lastLaunchTime: 0,
        finished: false,
        cardCanvases: {} as Record<string, HTMLCanvasElement>
    });

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d', { alpha: true });
        if (!ctx) return;

        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const vh = window.innerHeight / 100;
        const cardH = 20 * vh;
        const cardW = cardH * (5 / 7);

        // PRE-RENDER cards to offscreen canvases for performance
        const getCardCanvas = (rank: number) => {
            const key = `rank-${rank}`;
            if (stateRef.current.cardCanvases[key]) return stateRef.current.cardCanvases[key];

            const offscreen = document.createElement('canvas');
            offscreen.width = cardW;
            offscreen.height = cardH;
            const oCtx = offscreen.getContext('2d');
            if (!oCtx) return offscreen;

            // Draw the card once
            oCtx.fillStyle = '#ffffff';
            oCtx.beginPath();
            (oCtx as any).roundRect(0, 0, cardW, cardH, 6);
            oCtx.fill();
            oCtx.strokeStyle = '#2c4c3b';
            oCtx.lineWidth = 1;
            oCtx.stroke();

            const rankToText = (r: number) => {
                if (r === 1) return 'A';
                if (r === 11) return 'J';
                if (r === 12) return 'Q';
                if (r === 13) return 'K';
                return r.toString();
            };

            oCtx.fillStyle = '#E72731';
            oCtx.font = `bold ${Math.floor(cardH * 0.25)}px Fredoka, sans-serif`;
            oCtx.textAlign = 'center';
            oCtx.fillText(rankToText(rank), cardW / 2, cardH / 2 + (cardH * 0.08));

            stateRef.current.cardCanvases[key] = offscreen;
            return offscreen;
        };

        const getLaunchPos = (suitIdx: number) => {
            const maxBoardWidth = window.innerHeight * 1.35;
            const actualBoardWidth = Math.min(window.innerWidth, maxBoardWidth);
            const boardLeft = (window.innerWidth - actualBoardWidth) / 2;
            const numCols = isScorpion ? 7 : 10;
            const colWidth = actualBoardWidth / numCols;
            const startCol = isScorpion ? 3 : 2;
            return {
                x: boardLeft + (startCol + suitIdx) * colWidth + (colWidth - cardW) / 2,
                y: 60
            };
        };

        const animate = (time: number) => {
            const s = stateRef.current;

            // Launch logic
            if (s.suitIndex < completedSuitsCount && time - s.lastLaunchTime > 150) {
                const pos = getLaunchPos(s.suitIndex);
                s.activeSprites.push({
                    rank: s.rankIndex,
                    suit: 'spades',
                    x: pos.x,
                    y: pos.y,
                    vx: (Math.random() - 0.5) * 8,
                    vy: -Math.random() * 5 - 2,
                });
                s.lastLaunchTime = time;
                s.rankIndex--;
                if (s.rankIndex < 1) {
                    s.rankIndex = 13;
                    s.suitIndex++;
                }
            }

            // Physics and Trail drawing
            for (let i = s.activeSprites.length - 1; i >= 0; i--) {
                const sprite = s.activeSprites[i];
                sprite.x += sprite.vx;
                sprite.y += sprite.vy;
                sprite.vy += GRAVITY;

                if (sprite.y + cardH > canvas.height) {
                    sprite.y = canvas.height - cardH;
                    sprite.vy *= BOUNCE;
                }

                // DRAW using pre-rendered canvas (extremely fast)
                const cardImg = getCardCanvas(sprite.rank);
                ctx.drawImage(cardImg, sprite.x, sprite.y);

                // Remove if off screen
                if (sprite.x < -cardW || sprite.x > canvas.width) {
                    s.activeSprites.splice(i, 1);
                }
            }

            if (!s.finished || s.activeSprites.length > 0) {
                frameRef.current = requestAnimationFrame(animate);
            }
        };

        frameRef.current = requestAnimationFrame(animate);
        return () => {
            if (frameRef.current) cancelAnimationFrame(frameRef.current);
        };
    }, [completedSuitsCount, isScorpion]);

    return (
        <canvas
            ref={canvasRef}
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 200,
                pointerEvents: 'none',
                imageRendering: 'pixelated'
            }}
        />
    );
};
