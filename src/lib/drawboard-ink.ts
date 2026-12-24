export const CANVAS_WIDTH = 1600;
export const CANVAS_HEIGHT = 1000;
export const MAX_STROKES = 240;
export const MAX_POINTS = 24000;
export const MAX_TOOL_INDEX = 3;
export const MIN_BRUSH_SIZE = 1;
export const MAX_BRUSH_SIZE = 100;
export const MAX_ARTIST_LENGTH = 28;

export const INK_PALETTE = [
  '#161616',
  '#575757',
  '#999995',
  '#ffffff',
  '#a83129',
  '#e03131',
  '#f76707',
  '#f59f00',
  '#ffda26',
  '#74b816',
  '#2f9e44',
  '#0ca678',
  '#1098ad',
  '#1c7ed6',
  '#395eea',
  '#7048e8',
  '#ae3ec9',
  '#d6336c',
] as const;

export const MAX_COLOR_INDEX = INK_PALETTE.length - 1;

/** Stroke tuple: [colorIndex, toolIndex (0=pen,1=marker,2=highlighter,3=eraser), size, x0, y0, x1, y1, ...] */
export type StrokeLine = number[];

export interface SketchEntry {
  id: string;
  artist: string;
  createdAt: string;
  paper: 0 | 1 | 2;
  strokes: StrokeLine[];
  mine?: boolean;
  canDelete?: boolean;
}

export function drawPaperBackground(ctx: CanvasRenderingContext2D, paper: number) {
  ctx.fillStyle = ['#fdfbf6', '#ffffff', '#fbf9f2'][paper] ?? '#fbf9f2';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  if (paper === 0) {
    ctx.fillStyle = '#c3ced999';
    for (let y = 48; y < CANVAS_HEIGHT; y += 48) {
      ctx.fillRect(0, y, CANVAS_WIDTH, 1.6);
    }
    ctx.fillStyle = '#f09b9b99';
    ctx.fillRect(140, 0, 2, CANVAS_HEIGHT);
  }
}

export function drawStroke(ctx: CanvasRenderingContext2D, line: StrokeLine) {
  if (line.length < 5) return;
  const [color, tool, size] = line;
  const start = 3;

  ctx.save();
  ctx.globalCompositeOperation = tool === 3 ? 'destination-out' : 'source-over';
  ctx.globalAlpha = tool === 2 ? 0.45 : 1;
  ctx.lineWidth = size;
  ctx.lineCap = tool === 2 ? 'square' : 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK_PALETTE[color] ?? '#161616';

  ctx.beginPath();
  if (line.length === start + 2) {
    ctx.fillStyle = ctx.strokeStyle;
    if (tool === 2) {
      ctx.fillRect(line[start] - size / 2, line[start + 1] - size / 2, size, size);
    } else {
      ctx.arc(line[start], line[start + 1], size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.moveTo(line[start], line[start + 1]);
  for (let j = start + 2; j < line.length - 2; j += 2) {
    ctx.quadraticCurveTo(
      line[j],
      line[j + 1],
      (line[j] + line[j + 2]) / 2,
      (line[j + 1] + line[j + 3]) / 2
    );
  }
  ctx.lineTo(line[line.length - 2], line[line.length - 1]);
  ctx.stroke();
  ctx.restore();
}

export function renderSketch(canvas: HTMLCanvasElement, entry: Pick<SketchEntry, 'paper' | 'strokes'>) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.scale(canvas.width / CANVAS_WIDTH, canvas.height / CANVAS_HEIGHT);
  for (const line of entry.strokes) {
    drawStroke(ctx, line);
  }
  ctx.restore();

  ctx.save();
  ctx.scale(canvas.width / CANVAS_WIDTH, canvas.height / CANVAS_HEIGHT);
  ctx.globalCompositeOperation = 'destination-over';
  if (entry.paper === 0) {
    const sheet = document.createElement('canvas');
    sheet.width = CANVAS_WIDTH;
    sheet.height = CANVAS_HEIGHT;
    const sctx = sheet.getContext('2d');
    if (sctx) {
      drawPaperBackground(sctx, 0);
      ctx.drawImage(sheet, 0, 0);
    }
  } else {
    drawPaperBackground(ctx, entry.paper ?? 2);
  }
  ctx.restore();
}
