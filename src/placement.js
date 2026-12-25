const GAP = 2;
const STEP = 5;
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const cross = (ax, ay, bx, by) => ax * by - ay * bx;

function overlaps(a, b, gap = 0) {
  return a.x < b.x + b.width + gap && a.x + a.width > b.x - gap &&
    a.y < b.y + b.height + gap && a.y + a.height > b.y - gap;
}

function linesCross(a, b) {
  const turn = (p, q, r) => cross(q.x - p.x, q.y - p.y, r.x - p.x, r.y - p.y);
  return turn(a.start, a.end, b.start) * turn(a.start, a.end, b.end) < 0 &&
    turn(b.start, b.end, a.start) * turn(b.start, b.end, a.end) < 0;
}

function enters({ start, end }, rect) {
  if (Math.max(start.x, end.x) <= rect.x || Math.min(start.x, end.x) >= rect.x + rect.width ||
      Math.max(start.y, end.y) <= rect.y || Math.min(start.y, end.y) >= rect.y + rect.height) {
    return false;
  }
  // X and Y overlap. The last separating axis is the normal of the segment.
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const mx = rect.x + rect.width / 2 - start.x;
  const my = rect.y + rect.height / 2 - start.y;
  return Math.abs(cross(dx, dy, mx, my)) < (Math.abs(dx) * rect.height + Math.abs(dy) * rect.width) / 2;
}

// Near a corner two labels can form a stack even if they came from different
// sweeps. Preserve the order of their anchors along the stack.
function reversedStack(a, b, axis, size, tangent, extent) {
  const shared = Math.min(a[axis] + a[size], b[axis] + b[size]) - Math.max(a[axis], b[axis]);
  if (shared < Math.min(a[size], b[size]) / 2) return false;
  const p = a.leader.start;
  const q = b.leader.start;
  const before = a[axis] + a[size] <= p[axis] && b[axis] + b[size] <= q[axis];
  const after = a[axis] >= p[axis] && b[axis] >= q[axis];
  if (!before && !after) return false;
  const delta = p[tangent] - q[tangent];
  const labelDelta = a[tangent] - b[tangent] + (a[extent] - b[extent]) / 2;
  return Math.abs(delta) > 1 && delta * labelDelta < 0;
}

function conflict(a, b) {
  const r = a.rect;
  const s = b.rect;
  if (overlaps(r, s, GAP)) return true;
  if (a.side && b.side) {
    const delta = a.order - b.order;
    if (a.side === b.side && Math.abs(delta) > 1 && delta * (a.slot - b.slot) < 0) return true;
    if (reversedStack(r, s, 'x', 'width', 'y', 'height') ||
        reversedStack(r, s, 'y', 'height', 'x', 'width')) return true;
  }
  return linesCross(r.leader, s.leader) || enters(r.leader, s) || enters(s.leader, r);
}

// Sweep a label along both sides. Use the silhouette over its full span so
// the corners clear even a diagonal edge.
function edgeChoices(label, axis, { profiles, bounds }, outsets, extend, add) {
  const vertical = axis === 'y';
  const length = vertical ? label.height : label.width;
  const depth = vertical ? label.width : label.height;
  const start = vertical ? bounds.top : bounds.left;
  const end = vertical ? bounds.bottom : bounds.right;
  const own = profiles.byId.get(label.id)[axis];
  const whole = profiles.scene[axis];
  const first = extend ? own.min.findIndex(Number.isFinite) : -1;
  const last = extend ? own.min.findLastIndex(Number.isFinite) : -1;

  for (let pos = start; pos + length <= end; pos += STEP) {
    const lo = Math.max(0, Math.floor(pos - GAP));
    const hi = Math.min(whole.min.length - 1, Math.floor(pos + length + GAP));
    let min = Infinity, max = -Infinity, ownMin = Infinity, ownMax = -Infinity;
    for (let i = lo; i <= hi; i++) {
      min = Math.min(min, whole.min[i]);
      max = Math.max(max, whole.max[i]);
      ownMin = Math.min(ownMin, own.min[i]);
      ownMax = Math.max(ownMax, own.max[i]);
    }
    if (!Number.isFinite(min)) continue;
    if (!Number.isFinite(ownMin)) {
      // Later attempts also try nearby slots just past this owner's span.
      const nearest = hi < first ? first : last;
      if (!extend || nearest < lo - length || nearest > hi + length || nearest < 0) continue;
      ownMin = own.min[nearest];
      ownMax = own.max[nearest];
    }
    for (const sign of [-1, 1]) {
      const edge = sign < 0 ? min : max;
      const ownEdge = sign < 0 ? ownMin : ownMax;
      const side = vertical ? (sign < 0 ? 'left' : 'right') : (sign < 0 ? 'top' : 'bottom');
      const order = label.anchor[axis];
      const slot = pos + length / 2;
      for (const extra of outsets) {
        const face = edge + sign * (GAP + extra);
        const across = sign < 0 ? face - depth : face;
        const cost = Math.abs(face - ownEdge) * 2.2 + extra * 2 + Math.abs(slot - order) * 0.8;
        add(vertical ? across : pos, vertical ? pos : across, cost, side, order, slot);
      }
    }
  }
}

function candidates(label, context, outsets, sideRule) {
  const { bounds, obstacles, markers } = context;
  const { id, width, height, anchor, offset } = label;
  const centerX = (bounds.left + bounds.right) / 2;
  const options = [];
  function add(x, y, cost, side, order, slot) {
    if (x < bounds.left || x + width > bounds.right || y < bounds.top || y + height > bounds.bottom) return;
    if (sideRule && side && Math.abs(anchor.x - centerX) > width / 2) {
      const direction = Math.sign(anchor.x - centerX);
      const middle = x + width / 2;
      const boundary = sideRule === 'outward' ? anchor.x : centerX;
      if (direction * (middle - boundary) < 0) return;
      cost += Math.max(0, direction * (anchor.x - middle)) * 2;
    }
    const rect = { id, x, y, width, height };
    if (obstacles.some(o => overlaps(rect, o, 3)) || markers.some(m => overlaps(rect, m))) return;
    const end = { x: clamp(anchor.x, x, x + width), y: clamp(anchor.y, y, y + height) };
    const distance = Math.hypot(anchor.x - end.x, anchor.y - end.y);
    // The caller may put an anchor just outside its projected geometry.
    if (distance < (label.allowInside ? 12 : GAP - 1e-8)) return;
    const leader = { start: { x: anchor.x, y: anchor.y }, end };
    if (obstacles.some(o => enters(leader, o))) return;
    cost += distance * 1.64 + Math.hypot(x + width / 2 - anchor.x, y + height / 2 - anchor.y) * 0.31;
    if (offset) cost += Math.min(7, Math.hypot(x - anchor.x - offset.x, y - anchor.y - offset.y) * 0.1);
    rect.leader = leader;
    options.push({ rect, cost, side, order, slot });
  }

  if (label.allowInside) {
    for (let dy = -height - 45; dy <= height + 45; dy += 8) {
      for (let dx = -width - 45; dx <= width + 45; dx += 8) {
        add(anchor.x - width / 2 + dx, anchor.y - height / 2 + dy, 0);
      }
    }
  } else {
    for (const axis of ['x', 'y']) edgeChoices(label, axis, context, outsets, !!sideRule, add);
  }
  return options.sort((a, b) => a.cost - b.cost);
}

function search(labels, choices) {
  if (choices.some(list => !list.length)) return null;
  const indices = labels.map((_, i) => i);
  const orders = [
    [...indices].sort((a, b) => choices[a].length - choices[b].length),
    [...indices].sort((a, b) => labels[b].height - labels[a].height),
    [...indices].sort((a, b) => choices[b][0].cost - choices[a][0].cost),
  ];
  for (const axis of ['x', 'y']) {
    const sorted = [...indices].sort((a, b) => labels[a].anchor[axis] - labels[b].anchor[axis]);
    orders.push(sorted, [...sorted].reverse());
  }

  let bestLayout = null;
  let bestTotal = Infinity;
  for (const order of orders) {
    const placed = new Array(labels.length);
    // Limit backtracking for interactive use. Once a solution exists, only
    // try greedy placements in subsequent orderings.
    let remaining = bestLayout ? labels.length : labels.length + 16;
    const fits = (i, option) => !placed.some((other, j) => i !== j && other && conflict(other, option));
    function place(k) {
      if (k === order.length) return true;
      if (--remaining < 0) return false;
      const i = order[k];
      for (const option of choices[i]) {
        if (!fits(i, option)) continue;
        placed[i] = option;
        if (place(k + 1)) return true;
        placed[i] = null;
        if (remaining <= 0) break;
      }
      return false;
    }
    if (!place(0)) continue;

    // Improve one label at a time while preserving feasibility.
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      for (const i of order) {
        const best = choices[i].find(option => fits(i, option));
        if (placed[i] !== best) {
          placed[i] = best;
          moved = true;
        }
      }
      if (!moved) break;
    }
    const total = placed.reduce((sum, option) => sum + option.cost, 0);
    if (total < bestTotal) {
      bestTotal = total;
      bestLayout = placed;
    }
  }
  return bestLayout;
}

export function placeLabels(labels, context) {
  const tight = [0];
  const wide = [0, 12, 28, 52, 88, 140];
  const solve = (outsets, rule) => search(labels, labels.map(label => candidates(label, context, outsets, rule)));
  const initial = solve(tight);
  const mid = (context.bounds.left + context.bounds.right) / 2;
  // Try alternative placements if a lateral anchor got sent across the center.
  const opposite = (option, i) => {
    const dx = labels[i].anchor.x - mid;
    const { x, width } = option.rect;
    return option.side && Math.abs(dx) > width / 2 && dx * (x + width / 2 - mid) < 0;
  };
  const result = initial && !initial.some(opposite) ? initial :
    solve(tight, 'outward') ?? solve(wide, 'outward') ?? solve(tight, 'same-half') ??
    initial ?? solve(wide, 'same-half') ?? solve(wide);
  return result?.map(option => option.rect) ?? null;
}
