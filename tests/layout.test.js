import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutCallouts } from '../src/index.js';

function rectangle(x, y, width, height) {
  return [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }];
}

function fixture() {
  return {
    width: 600, height: 400,
    parts: [{ owners: ['a'], points: rectangle(200, 120, 200, 160) }],
    labels: [{ id: 'a', anchor: { x: 300, y: 200 }, width: 120, height: 48 }],
  };
}

function separate(a, b, gap = 0) {
  return a.x + a.width + gap <= b.x || b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y || b.y + b.height + gap <= a.y;
}

// Parametric intersection, excluding shared ends and parallel segments.
function crosses({ start: a, end: b }, { start: c, end: d }) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const ex = d.x - c.x, ey = d.y - c.y;
  const determinant = dx * ey - dy * ex;
  if (!determinant) return false;
  const t = ((c.x - a.x) * ey - (c.y - a.y) * ex) / determinant;
  const u = ((c.x - a.x) * dy - (c.y - a.y) * dx) / determinant;
  return t > 0 && t < 1 && u > 0 && u < 1;
}

function checkPlacement(input, boxes) {
  const { labels, width, height, padding = 4, markers = [], obstacles = [] } = input;
  assert.ok(boxes);
  assert.deepEqual(boxes.map(b => b.id), labels.map(l => l.id));
  for (const [i, box] of boxes.entries()) {
    const { x, y, width: w, height: h, leader } = box;
    assert.equal(w, labels[i].width);
    assert.equal(h, labels[i].height);
    assert.ok(x >= padding && y >= padding && x + w <= width - padding && y + h <= height - padding);
    assert.deepEqual(leader.start, labels[i].anchor);
    assert.deepEqual(leader.end, {
      x: Math.min(x + w, Math.max(x, leader.start.x)),
      y: Math.min(y + h, Math.max(y, leader.start.y)),
    });
    for (const obstacle of obstacles) assert.ok(separate(box, obstacle, 3));
    for (const marker of markers) assert.ok(separate(box, marker));
    for (const other of boxes) {
      if (box === other) continue;
      assert.ok(separate(box, other, 2));
      assert.ok(!crosses(leader, other.leader));
      const corners = rectangle(other.x, other.y, other.width, other.height);
      for (const [k, start] of corners.entries()) {
        assert.ok(!crosses(leader, { start, end: corners[(k + 1) % 4] }));
      }
    }
  }
}

test('rotating four groups through 36 angles keeps labels and leaders clear', () => {
  const groups = [[-110, -80], [110, -80], [-110, 80], [110, 80]]
    .map(([x, y], i) => ({ x, y, id: 'group-' + i }));
  const parts = groups.map(({ x, y, id }) => ({
    owners: [id], points: rectangle(x - 85, y - 60, 170, 120),
  }));
  const obstacles = [{ x: 20, y: 20, width: 250, height: 110 }];
  let previous;
  for (let i = 0; i < 36; i++) {
    const cos = Math.cos(i * Math.PI / 18), sin = Math.sin(i * Math.PI / 18);
    const project = ({ x, y }) => ({ x: 540 + x * cos - y * sin, y: 420 + x * sin + y * cos });
    const labels = groups.map((g, k) => {
      const label = { id: g.id, anchor: project(g), width: 112, height: 65 };
      if (previous) label.offset = { x: previous[k].x - label.anchor.x, y: previous[k].y - label.anchor.y };
      return label;
    });
    const input = { width: 1080, height: 840, parts, labels, project, obstacles, padding: 6 };
    previous = layoutCallouts(input);
    checkPlacement(input, previous);
    for (const box of previous) {
      for (const { points } of parts) {
        for (const vertex of points.map(project)) {
          assert.ok(separate(box, { ...vertex, width: 0, height: 0 }));
        }
      }
    }
  }
});

test('identity projection and unordered hull leave caller geometry untouched', () => {
  const input = fixture();
  const points = input.parts[0].points;
  input.parts[0].points = [points[1], points[3], points[0], points[2], points[0]];
  const before = structuredClone(input);
  const output = layoutCallouts(input);
  checkPlacement(input, output);
  assert.deepEqual(input, before);
  assert.deepEqual(output, layoutCallouts(input));
  const ring = fixture();
  ring.parts[0].ring = true;
  assert.deepEqual(output, layoutCallouts(ring));
  assert.ok(separate(output[0], { x: 200, y: 120, width: 200, height: 160 }, 2));
  output[0].leader.start.x = 0;
  assert.deepEqual(input, before);
});

test('only vertices are projected, once each, even with a reused output vector', () => {
  const input = fixture();
  input.parts[0].points = input.parts[0].points.map(({ x, y }) => [x / 2, y / 2, 0]);
  let calls = 0;
  const scratch = {};
  input.project = ([x, y]) => {
    calls++;
    return Object.assign(scratch, { x: x * 2, y: y * 2 });
  };
  assert.deepEqual(layoutCallouts(input), layoutCallouts(fixture()));
  assert.equal(calls, 4);
});

test('obstacles and markers force a second and a third distinct placement', () => {
  const input = fixture();
  input.obstacles = layoutCallouts(input);
  input.markers = layoutCallouts(input);
  assert.ok(separate(input.obstacles[0], input.markers[0], 3));
  checkPlacement(input, layoutCallouts(input));
});

test('shared and unlabelled geometry contribute to the full silhouette', () => {
  const input = fixture();
  input.parts[0].owners = ['a', '__proto__'];
  input.labels.push({ id: '__proto__', anchor: { x: 375, y: 170 }, width: 80, height: 28 });
  const outer = { x: 120, y: 80, width: 360, height: 240 };
  input.parts.push({ owners: ['background'], points: rectangle(120, 80, 360, 240) });
  const boxes = layoutCallouts(input);
  checkPlacement(input, boxes);
  for (const box of boxes) assert.ok(separate(box, outer, 2));
});

test('allowInside is opt-in and still respects reserved areas', () => {
  const input = fixture();
  input.parts[0].points = rectangle(0, 0, input.width, input.height);
  assert.equal(layoutCallouts(input), null);
  input.labels[0].allowInside = true;
  input.markers = [{ x: 260, y: 140, width: 80, height: 120 }];
  checkPlacement(input, layoutCallouts(input));
  input.obstacles = [{ x: 0, y: 0, width: input.width, height: input.height }];
  assert.equal(layoutCallouts(input), null);
});

test('single point geometry, fractional dimensions and zero padding', () => {
  const input = { ...fixture(), width: 600.5, height: 400.75, padding: 0 };
  input.parts[0].points = [input.labels[0].anchor];
  checkPlacement(input, layoutCallouts(input));
});

test('empty output is distinct from a failed search, with no partial placements', () => {
  assert.deepEqual(layoutCallouts({ width: 10, height: 10, parts: [], labels: [] }), []);
  const input = fixture();
  input.labels.push({ ...input.labels[0], id: 'b', width: 600 });
  input.parts[0].owners.push('b');
  assert.equal(layoutCallouts(input), null);
  assert.equal(layoutCallouts({ ...fixture(), padding: 240 }), null);
});

test('invalid geometry, dimensions and ownership are rejected before placement', () => {
  const input = fixture();
  const [label] = input.labels;
  const [part] = input.parts;
  assert.throws(() => layoutCallouts({ ...input, width: 0 }), RangeError);
  assert.throws(() => layoutCallouts({ ...input, padding: -1 }), RangeError);
  assert.throws(() => layoutCallouts({ ...input, labels: [label, label] }), /Duplicate/);
  assert.throws(() => layoutCallouts({ ...input, parts: [] }), /owner/);
  assert.throws(() => layoutCallouts({ ...input, parts: [{ ...part, points: [] }] }), /point/);
  assert.throws(() => layoutCallouts({ ...input, labels: [{ ...label, anchor: null }] }), /anchor/);
  assert.throws(() => layoutCallouts({ ...input, markers: [{ ...label, x: 0, y: NaN }] }), /markers/);
  assert.throws(() => layoutCallouts({ ...input, project: () => ({ x: Infinity, y: 0 }) }), /projected/);
});

test('an anchor just outside its part stays visible', () => {
  const input = fixture();
  input.labels[0].anchor.x = 190;
  const result = layoutCallouts(input);
  checkPlacement(input, result);
  const { start, end } = result[0].leader;
  assert.ok(Math.hypot(end.x - start.x, end.y - start.y) >= 2);
});

test('a reserved rectangle blocks a leader even when the label is outside', () => {
  const input = fixture();
  const center = input.labels[0].anchor;
  // Fence off all four sides of the anchor, leaving the outside for labels.
  input.obstacles = [
    { x: 250, y: 135, width: 100, height: 20 },
    { x: 250, y: 245, width: 100, height: 20 },
    { x: 250, y: 135, width: 20, height: 130 },
    { x: 330, y: 135, width: 20, height: 130 },
  ];
  assert.equal(layoutCallouts(input), null);
  input.obstacles.shift();
  const result = layoutCallouts(input);
  checkPlacement(input, result);
  assert.ok(result[0].leader.end.y < center.y);
});
