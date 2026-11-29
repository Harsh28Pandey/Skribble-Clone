import { Point, Stroke } from '../types';

export const LOGICAL_WIDTH = 800;
export const LOGICAL_HEIGHT = 600;

export function clearCanvasSurface(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.restore();
}

export function drawPointDot(
  ctx: CanvasRenderingContext2D,
  pt: Point,
  color: string,
  size: number
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(pt.x, pt.y, size / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawLineSegment(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  color: string,
  size: number
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.restore();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function floodFill(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillColorHex: string
): void {
  const x0 = Math.floor(Math.max(0, Math.min(LOGICAL_WIDTH - 1, startX)));
  const y0 = Math.floor(Math.max(0, Math.min(LOGICAL_HEIGHT - 1, startY)));

  const imageData = ctx.getImageData(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  const data = imageData.data;

  const startOffset = (y0 * LOGICAL_WIDTH + x0) * 4;
  const targetR = data[startOffset];
  const targetG = data[startOffset + 1];
  const targetB = data[startOffset + 2];

  const [fillR, fillG, fillB] = hexToRgb(fillColorHex);

  if (
    Math.abs(targetR - fillR) <= 4 &&
    Math.abs(targetG - fillG) <= 4 &&
    Math.abs(targetB - fillB) <= 4
  ) {
    return;
  }

  const tolerance = 32;
  const visited = new Uint8Array(LOGICAL_WIDTH * LOGICAL_HEIGHT);
  const stack = new Int32Array(LOGICAL_WIDTH * LOGICAL_HEIGHT);
  let stackPtr = 0;

  const startIdx = y0 * LOGICAL_WIDTH + x0;
  stack[stackPtr++] = startIdx;
  visited[startIdx] = 1;

  const matchesTarget = (pixelIdx: number): boolean => {
    const offset = pixelIdx * 4;
    return (
      Math.abs(data[offset] - targetR) <= tolerance &&
      Math.abs(data[offset + 1] - targetG) <= tolerance &&
      Math.abs(data[offset + 2] - targetB) <= tolerance
    );
  };

  while (stackPtr > 0) {
    const idx = stack[--stackPtr];
    const x = idx % LOGICAL_WIDTH;
    const y = (idx - x) / LOGICAL_WIDTH;

    const offset = idx * 4;
    data[offset] = fillR;
    data[offset + 1] = fillG;
    data[offset + 2] = fillB;
    data[offset + 3] = 255;

    if (x > 0) {
      const left = idx - 1;
      if (!visited[left] && matchesTarget(left)) {
        visited[left] = 1;
        stack[stackPtr++] = left;
      }
    }
    if (x < LOGICAL_WIDTH - 1) {
      const right = idx + 1;
      if (!visited[right] && matchesTarget(right)) {
        visited[right] = 1;
        stack[stackPtr++] = right;
      }
    }
    if (y > 0) {
      const up = idx - LOGICAL_WIDTH;
      if (!visited[up] && matchesTarget(up)) {
        visited[up] = 1;
        stack[stackPtr++] = up;
      }
    }
    if (y < LOGICAL_HEIGHT - 1) {
      const down = idx + LOGICAL_WIDTH;
      if (!visited[down] && matchesTarget(down)) {
        visited[down] = 1;
        stack[stackPtr++] = down;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

export function renderStroke(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke
): void {
  if (stroke.points.length === 0) return;

  if (stroke.tool === 'fill') {
    const pt = stroke.points[0];
    floodFill(ctx, pt.x, pt.y, stroke.color);
    return;
  }

  const color = stroke.tool === 'eraser' ? '#FFFFFF' : stroke.color;
  if (stroke.points.length === 1) {
    drawPointDot(ctx, stroke.points[0], color, stroke.size);
    return;
  }

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
  for (let i = 1; i < stroke.points.length; i++) {
    ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
  }
  ctx.stroke();
  ctx.restore();
}

export function redrawAllStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[]
): void {
  clearCanvasSurface(ctx);
  for (const stroke of strokes) {
    renderStroke(ctx, stroke);
  }
}
