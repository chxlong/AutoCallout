import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutBoard, renderBoard } from '../examples/board.js';

test('both languages fit the example on narrow and wide screens', () => {
  for (const [w, h] of [[298, 260], [480, 260], [840, 414], [958, 517]]) {
    for (const lang of ['en', 'zh']) {
      for (let angle = 0; angle < 360; angle += 15) {
        const { layout } = layoutBoard(w, h, angle, lang);
        assert.equal(layout?.length, 5, [w, h, lang, angle].join('/'));
      }
    }
  }
  const svg = renderBoard(840, 414, 24, 'en');
  assert.match(svg, /Processor/);
  assert.doesNotMatch(svg, /undefined|NaN|Infinity/);
});
