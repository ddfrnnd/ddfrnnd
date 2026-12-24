import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_POINTS,
  MAX_STROKES,
  type StrokeLine,
} from './drawboard-ink.ts';

export type PaperPreset = 0 | 1 | 2;

export interface DraftState {
  version: 2;
  paper: PaperPreset;
  strokes: StrokeLine[];
}

export interface CanvasRectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface StrokeHistory {
  readonly lines: StrokeLine[];
  readonly pointCount: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly hasLines: boolean;
  canStartStroke(): boolean;
  canAppendPoint(activeLine: StrokeLine): boolean;
  appendPoint(activeLine: StrokeLine, x: number, y: number): boolean;
  pushStroke(line: StrokeLine): boolean;
  undo(): boolean;
  redo(): boolean;
  clear(): boolean;
  reset(): void;
  restoreStrokes(strokes: StrokeLine[]): void;
}

export function countStrokePoints(line: StrokeLine): number {
  return Math.max(0, Math.floor((line.length - 3) / 2));
}

export function clampCanvasPoint(
  clientX: number,
  clientY: number,
  rect: CanvasRectLike,
): [number, number] {
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const x = Math.max(
    0,
    Math.min(CANVAS_WIDTH, Math.round(((clientX - rect.left) * CANVAS_WIDTH) / width)),
  );
  const y = Math.max(
    0,
    Math.min(CANVAS_HEIGHT, Math.round(((clientY - rect.top) * CANVAS_HEIGHT) / height)),
  );
  return [x, y];
}

export function serializeDraft(paper: PaperPreset, strokes: readonly StrokeLine[]): string {
  const draft: DraftState = {
    version: 2,
    paper,
    strokes: [...strokes],
  };
  return JSON.stringify(draft);
}

export function parseDraft(raw: string | null): Partial<Pick<DraftState, 'paper' | 'strokes'>> {
  if (!raw) return {};
  try {
    const saved = JSON.parse(raw) as Partial<DraftState>;
    const out: Partial<Pick<DraftState, 'paper' | 'strokes'>> = {};
    if (saved.paper === 0 || saved.paper === 1 || saved.paper === 2) {
      out.paper = saved.paper;
    }
    if (Array.isArray(saved.strokes) && saved.strokes.length > 0) {
      const validStrokes = saved.strokes
        .filter((item): item is StrokeLine => Array.isArray(item) && item.length >= 5)
        .slice(0, MAX_STROKES);
      if (validStrokes.length > 0) {
        out.strokes = validStrokes;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function createStrokeHistory(): StrokeHistory {
  let lines: StrokeLine[] = [];
  let undoStack: StrokeLine[][] = [];
  let redoStack: StrokeLine[][] = [];
  let pointCount = 0;

  const recount = () => {
    pointCount = lines.reduce((sum, line) => sum + countStrokePoints(line), 0);
  };

  const pushUndoSnapshot = () => {
    undoStack.push(lines);
    if (undoStack.length > MAX_STROKES) undoStack.shift();
    redoStack = [];
  };

  return {
    get lines() {
      return lines;
    },
    get pointCount() {
      return pointCount;
    },
    get canUndo() {
      return undoStack.length > 0;
    },
    get canRedo() {
      return redoStack.length > 0;
    },
    get hasLines() {
      return lines.length > 0;
    },
    canStartStroke() {
      return lines.length < MAX_STROKES && pointCount < MAX_POINTS;
    },
    canAppendPoint(activeLine) {
      return pointCount + countStrokePoints(activeLine) < MAX_POINTS;
    },
    appendPoint(activeLine, x, y) {
      if (!this.canAppendPoint(activeLine)) return false;
      if (
        activeLine.length >= 5 &&
        activeLine[activeLine.length - 2] === x &&
        activeLine[activeLine.length - 1] === y
      ) {
        return true;
      }
      activeLine.push(x, y);
      return true;
    },
    pushStroke(line) {
      if (line.length < 5) return false;
      pushUndoSnapshot();
      lines = [...lines, line];
      pointCount += countStrokePoints(line);
      return true;
    },
    undo() {
      if (!undoStack.length) return false;
      redoStack.push(lines);
      lines = undoStack.pop()!;
      recount();
      return true;
    },
    redo() {
      if (!redoStack.length) return false;
      undoStack.push(lines);
      lines = redoStack.pop()!;
      recount();
      return true;
    },
    clear() {
      if (!lines.length) return false;
      pushUndoSnapshot();
      lines = [];
      pointCount = 0;
      return true;
    },
    reset() {
      lines = [];
      undoStack = [];
      redoStack = [];
      pointCount = 0;
    },
    restoreStrokes(strokes) {
      const clamped = strokes.slice(0, MAX_STROKES);
      lines = clamped;
      undoStack = clamped.map((_, idx) => clamped.slice(0, idx));
      redoStack = [];
      recount();
    },
  };
}
