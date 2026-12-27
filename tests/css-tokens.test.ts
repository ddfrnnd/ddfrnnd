import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCssDurationMs } from '../src/lib/css-tokens.ts';

describe('parseCssDurationMs', () => {
  it('parses millisecond and minified second values accurately', () => {
    assert.equal(parseCssDurationMs('1500ms', 0), 1500);
    assert.equal(parseCssDurationMs('1.5s', 0), 1500);
    assert.equal(parseCssDurationMs('.15s', 0), 150);
    assert.equal(parseCssDurationMs(' .18s ', 0), 180);
    assert.equal(parseCssDurationMs('3s', 0), 3000);
    assert.equal(parseCssDurationMs('80ms', 0), 80);
    assert.equal(parseCssDurationMs('0.4s', 0), 400);
    assert.equal(parseCssDurationMs('1s', 0), 1000);
  });

  it('falls back safely on empty or non-numeric strings', () => {
    assert.equal(parseCssDurationMs('', 250), 250);
    assert.equal(parseCssDurationMs('   ', 250), 250);
    assert.equal(parseCssDurationMs('auto', 250), 250);
    assert.equal(parseCssDurationMs('300', 250), 300);
  });
});
