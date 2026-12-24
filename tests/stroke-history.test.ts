import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_POINTS,
  MAX_STROKES,
  type StrokeLine,
} from '../src/lib/drawboard-ink.ts';
import {
  clampCanvasPoint,
  countStrokePoints,
  createStrokeHistory,
  parseDraft,
  serializeDraft,
} from '../src/lib/stroke-history.ts';

describe('clampCanvasPoint & countStrokePoints', () => {
  it('maps pointer coordinates onto the 1600x1000 canvas and clamps out-of-bounds input', () => {
    const rect = { left: 100, top: 50, width: 800, height: 500 };
    assert.deepEqual(clampCanvasPoint(500, 300, rect), [800, 500]);
    assert.deepEqual(clampCanvasPoint(-50, 9999, rect), [0, CANVAS_HEIGHT]);
    assert.deepEqual(clampCanvasPoint(9999, -20, rect), [CANVAS_WIDTH, 0]);
  });

  it('counts coordinate pairs past the 3-element header', () => {
    assert.equal(countStrokePoints([0, 0, 10]), 0);
    assert.equal(countStrokePoints([0, 0, 10, 50, 60]), 1);
    assert.equal(countStrokePoints([0, 0, 10, 50, 60, 70, 80, 90, 100]), 3);
  });
});

describe('createStrokeHistory', () => {
  it('supports push, undo, redo, clear, and clears redo on new stroke', () => {
    const h = createStrokeHistory();
    assert.equal(h.canUndo, false);
    assert.equal(h.canRedo, false);
    assert.equal(h.hasLines, false);

    assert.equal(h.pushStroke([0, 0, 8]), false);
    assert.equal(h.pushStroke([0, 0, 8, 10, 20, 30, 40]), true);
    assert.equal(h.pushStroke([1, 1, 12, 50, 60]), true);
    assert.equal(h.lines.length, 2);
    assert.equal(h.pointCount, 3);
    assert.equal(h.canUndo, true);

    assert.equal(h.undo(), true);
    assert.equal(h.lines.length, 1);
    assert.equal(h.pointCount, 2);
    assert.equal(h.canRedo, true);

    assert.equal(h.redo(), true);
    assert.equal(h.lines.length, 2);
    assert.equal(h.pointCount, 3);
    assert.equal(h.canRedo, false);

    // Clear is undoable
    assert.equal(h.clear(), true);
    assert.equal(h.hasLines, false);
    assert.equal(h.pointCount, 0);
    assert.equal(h.undo(), true);
    assert.equal(h.lines.length, 2);

    // Pushing after undo discards redo stack
    assert.equal(h.undo(), true);
    assert.equal(h.canRedo, true);
    assert.equal(h.pushStroke([2, 0, 6, 5, 5]), true);
    assert.equal(h.canRedo, false);
  });

  it('deduplicates consecutive identical points and enforces MAX_STROKES / MAX_POINTS caps', () => {
    const h = createStrokeHistory();
    const active: StrokeLine = [0, 0, 6];
    assert.equal(h.appendPoint(active, 10, 20), true);
    assert.equal(h.appendPoint(active, 10, 20), true);
    assert.equal(active.length, 5); // duplicate ignored

    for (let i = 0; i < MAX_STROKES; i++) {
      h.pushStroke([0, 0, 6, i, i]);
    }
    assert.equal(h.canStartStroke(), false);

    h.reset();
    const giant: StrokeLine = [0, 0, 6];
    for (let i = 0; i < MAX_POINTS; i++) {
      giant.push(i % CANVAS_WIDTH, (i * 3) % CANVAS_HEIGHT);
    }
    h.pushStroke(giant);
    assert.equal(h.pointCount, MAX_POINTS);
    assert.equal(h.canStartStroke(), false);
    assert.equal(h.appendPoint([0, 0, 6], 1, 2), false);
  });

  it('restores strokes with step-by-step undo snapshots', () => {
    const h = createStrokeHistory();
    h.restoreStrokes([
      [0, 0, 6, 10, 10],
      [1, 0, 6, 20, 20],
    ]);
    assert.equal(h.lines.length, 2);
    assert.equal(h.pointCount, 2);
    assert.equal(h.undo(), true);
    assert.equal(h.lines.length, 1);
    assert.equal(h.undo(), true);
    assert.equal(h.lines.length, 0);
    assert.equal(h.undo(), false);
  });
});

describe('draft serialization', () => {
  it('round-trips valid drafts and ignores malformed or empty payloads', () => {
    const raw = serializeDraft(0, [[0, 0, 8, 10, 20]]);
    assert.deepEqual(parseDraft(raw), { paper: 0, strokes: [[0, 0, 8, 10, 20]] });
    assert.deepEqual(parseDraft('{bad-json'), {});
    assert.deepEqual(parseDraft(null), {});
    assert.deepEqual(parseDraft(JSON.stringify({ paper: 9, strokes: [[0, 0]] })), {});
  });
});
