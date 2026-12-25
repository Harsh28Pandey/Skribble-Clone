import { PointerEvent, useCallback, useEffect, useRef } from 'react';
import { useGame } from '../context/GameContext';
import { socket } from '../socket';
import { DrawDataPayload, DrawTool, Point, Stroke } from '../types';
import {
  drawLineSegment,
  drawPointDot,
  floodFill,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  redrawAllStrokes,
} from '../utils/canvasRenderer';

interface CanvasProps {
  isDrawer: boolean;
  canDraw: boolean;
  color: string;
  size: number;
  tool: DrawTool;
}

export function Canvas({ isDrawer, canDraw, color, size, tool }: CanvasProps) {
  const { strokesRef, subscribeCanvas } = useGame();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<boolean>(false);
  const activePointerIdRef = useRef<number | null>(null);
  const lastLocalPointRef = useRef<Point | null>(null);
  const pendingMovePointsRef = useRef<Point[]>([]);
  const lastFlushTimeRef = useRef<number>(0);
  const flushTimerRef = useRef<number | null>(null);
  const remoteLastPointsRef = useRef<Map<string, { pt: Point; color: string; size: number }>>(
    new Map()
  );

  const getContext2d = useCallback((): CanvasRenderingContext2D | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return canvas.getContext('2d', { willReadFrequently: true });
  }, []);

  useEffect(() => {
    const ctx = getContext2d();
    if (ctx) {
      redrawAllStrokes(ctx, strokesRef.current);
    }

    const unsubscribe = subscribeCanvas({
      onDrawData: (payload: DrawDataPayload) => {
        const context = getContext2d();
        if (!context) return;

        if (payload.type === 'fill') {
          floodFill(context, payload.x, payload.y, payload.color);
          return;
        }

        if (payload.type === 'start') {
          const strokeColor = payload.tool === 'eraser' ? '#FFFFFF' : payload.color;
          const pt = { x: payload.x, y: payload.y };
          drawPointDot(context, pt, strokeColor, payload.size);
          remoteLastPointsRef.current.set(payload.strokeId, {
            pt,
            color: strokeColor,
            size: payload.size,
          });
          return;
        }

        if (payload.type === 'move') {
          const tracker = remoteLastPointsRef.current.get(payload.strokeId);
          if (!tracker) return;
          for (const nextPt of payload.points) {
            drawLineSegment(
              context,
              tracker.pt,
              nextPt,
              tracker.color,
              tracker.size
            );
            tracker.pt = nextPt;
          }
          return;
        }

        if (payload.type === 'end') {
          remoteLastPointsRef.current.delete(payload.strokeId);
        }
      },
      onCanvasState: (strokes: Stroke[]) => {
        const context = getContext2d();
        remoteLastPointsRef.current.clear();
        if (context) {
          redrawAllStrokes(context, strokes);
        }
      },
    });

    return () => {
      unsubscribe();
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    };
  }, [getContext2d, strokesRef, subscribeCanvas]);

  useEffect(() => {
    if (!isDrawer || !canDraw) {
      drawingRef.current = false;
      activePointerIdRef.current = null;
      lastLocalPointRef.current = null;
      pendingMovePointsRef.current = [];
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    }
  }, [isDrawer, canDraw]);

  const toLogicalPoint = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: 0, y: 0 };
    }
    const x = ((e.clientX - rect.left) * LOGICAL_WIDTH) / rect.width;
    const y = ((e.clientY - rect.top) * LOGICAL_HEIGHT) / rect.height;
    return {
      x: Math.round(Math.max(0, Math.min(LOGICAL_WIDTH, x)) * 100) / 100,
      y: Math.round(Math.max(0, Math.min(LOGICAL_HEIGHT, y)) * 100) / 100,
    };
  };

  const flushPendingMoves = useCallback(() => {
    if (flushTimerRef.current !== null) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const pts = pendingMovePointsRef.current;
    if (pts.length === 0) return;
    pendingMovePointsRef.current = [];
    lastFlushTimeRef.current = performance.now();
    socket.emit('draw_move', { points: pts });
  }, []);

  const effectiveSize = tool === 'eraser' ? Math.max(size * 1.8, 16) : size;
  const effectiveColor = tool === 'eraser' ? '#FFFFFF' : color;

  const handlePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || !canDraw || !e.isPrimary || e.button > 0) return;
    const canvas = canvasRef.current;
    const ctx = getContext2d();
    if (!canvas || !ctx) return;

    const pt = toLogicalPoint(e);

    if (tool === 'fill') {
      floodFill(ctx, pt.x, pt.y, color);
      strokesRef.current.push({
        id: `local-${Date.now()}`,
        color,
        size: 1,
        tool: 'fill',
        points: [pt],
      });
      socket.emit('draw_start', {
        x: pt.x,
        y: pt.y,
        color,
        size: effectiveSize,
        tool: 'fill',
      });
      return;
    }

    canvas.setPointerCapture(e.pointerId);
    activePointerIdRef.current = e.pointerId;
    drawingRef.current = true;
    lastLocalPointRef.current = pt;
    pendingMovePointsRef.current = [];

    drawPointDot(ctx, pt, effectiveColor, effectiveSize);
    strokesRef.current.push({
      id: `local-${Date.now()}`,
      color: effectiveColor,
      size: effectiveSize,
      tool,
      points: [pt],
    });

    socket.emit('draw_start', {
      x: pt.x,
      y: pt.y,
      color: effectiveColor,
      size: effectiveSize,
      tool,
    });
  };

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !isDrawer || !canDraw) return;
    if (activePointerIdRef.current !== e.pointerId) return;

    const ctx = getContext2d();
    if (!ctx || !lastLocalPointRef.current) return;

    const pt = toLogicalPoint(e);
    drawLineSegment(
      ctx,
      lastLocalPointRef.current,
      pt,
      effectiveColor,
      effectiveSize
    );
    lastLocalPointRef.current = pt;

    const latestStroke = strokesRef.current[strokesRef.current.length - 1];
    if (latestStroke) {
      latestStroke.points.push(pt);
    }

    pendingMovePointsRef.current.push(pt);
    const elapsed = performance.now() - lastFlushTimeRef.current;
    if (elapsed >= 16) {
      flushPendingMoves();
    } else if (flushTimerRef.current === null) {
      flushTimerRef.current = window.setTimeout(flushPendingMoves, 16 - elapsed);
    }
  };

  const finishStroke = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    if (
      activePointerIdRef.current !== null &&
      e.pointerId !== activePointerIdRef.current
    ) {
      return;
    }

    drawingRef.current = false;
    activePointerIdRef.current = null;
    lastLocalPointRef.current = null;

    if (canvasRef.current?.hasPointerCapture(e.pointerId)) {
      canvasRef.current.releasePointerCapture(e.pointerId);
    }

    flushPendingMoves();
    socket.emit('draw_end', {});
  };

  return (
    <div className="canvas-frame">
      <canvas
        ref={canvasRef}
        width={LOGICAL_WIDTH}
        height={LOGICAL_HEIGHT}
        className={`drawing-canvas ${isDrawer && canDraw ? 'can-draw' : 'locked'}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
      />
    </div>
  );
}
