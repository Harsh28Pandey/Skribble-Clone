import { useEffect, useRef } from 'react';
import { Stroke } from '../types';
import {
  clearCanvasSurface,
  drawLineSegment,
  drawPointDot,
  floodFill,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
} from '../utils/canvasRenderer';

interface ReplayModalProps {
  word: string;
  strokes: Stroke[];
  onClose: () => void;
}

export function ReplayModal({ word, strokes, onClose }: ReplayModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    clearCanvasSurface(ctx);

    let cancelled = false;
    let strokeIdx = 0;
    let pointIdx = 0;

    const step = () => {
      if (cancelled || strokeIdx >= strokes.length) return;
      const stroke = strokes[strokeIdx];

      if (stroke.tool === 'fill' && stroke.points.length > 0) {
        floodFill(ctx, stroke.points[0].x, stroke.points[0].y, stroke.color);
        strokeIdx++;
        pointIdx = 0;
        window.setTimeout(step, 80);
        return;
      }

      const color = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
      if (stroke.points.length === 0) {
        strokeIdx++;
        pointIdx = 0;
        requestAnimationFrame(step);
        return;
      }

      if (pointIdx === 0) {
        drawPointDot(ctx, stroke.points[0], color, stroke.size);
        pointIdx = 1;
        if (stroke.points.length === 1) {
          strokeIdx++;
          pointIdx = 0;
        }
      } else {
        const end = Math.min(stroke.points.length, pointIdx + 3);
        for (let i = pointIdx; i < end; i++) {
          drawLineSegment(
            ctx,
            stroke.points[i - 1],
            stroke.points[i],
            color,
            stroke.size
          );
        }
        pointIdx = end;
        if (pointIdx >= stroke.points.length) {
          strokeIdx++;
          pointIdx = 0;
        }
      }

      requestAnimationFrame(step);
    };

    const raf = requestAnimationFrame(step);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [strokes]);

  return (
    <div className="overlay-backdrop" onClick={onClose}>
      <div className="modal-card replay-modal" onClick={(e) => e.stopPropagation()}>
        <div className="card-header-row">
          <h3>
            Last Round Replay: <span className="highlight-word">{word}</span>
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕ Close
          </button>
        </div>
        <canvas
          ref={canvasRef}
          width={LOGICAL_WIDTH}
          height={LOGICAL_HEIGHT}
          className="replay-canvas"
        />
      </div>
    </div>
  );
}
