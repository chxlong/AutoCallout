// Each pixel column stores top/bottom and each row stores left/right.
// Empty scanlines retain the sentinels and can be skipped during placement.
function scanlines(length) {
  const count = Math.ceil(length);
  return {
    min: new Float64Array(count).fill(Infinity),
    max: new Float64Array(count).fill(-Infinity),
  };
}

function trace(profile, x0, y0, x1, y1) {
  if (x0 > x1) {
    [x0, x1] = [x1, x0];
    [y0, y1] = [y1, y0];
  }
  const start = Math.max(0, Math.floor(x0));
  const end = Math.min(profile.min.length - 1, Math.floor(x1));
  const slope = x1 > x0 ? (y1 - y0) / (x1 - x0) : 0;
  for (let i = start; i <= end; i++) {
    const first = y0 + (Math.max(x0, i) - x0) * slope;
    const last = x1 === x0 ? y1 : y0 + (Math.min(x1, i + 1) - x0) * slope;
    profile.min[i] = Math.min(profile.min[i], first, last);
    profile.max[i] = Math.max(profile.max[i], first, last);
  }
}

// Monotone chain for unordered geometry. The points are private projected copies.
function convexOutline(points) {
  if (points.length < 3) return points;
  points.sort((a, b) => a.x - b.x || a.y - b.y);
  const turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  function half(ordered) {
    const chain = [];
    for (const p of ordered) {
      while (chain.length >= 2 && turn(chain.at(-2), chain.at(-1), p) <= 0) chain.pop();
      chain.push(p);
    }
    chain.pop();
    return chain;
  }
  return [...half(points), ...half(points.reverse())];
}

export function buildProfiles(parts, ids, width, height) {
  const make = () => ({ x: scanlines(width), y: scanlines(height) });
  const scene = make();
  const byId = new Map();
  for (const id of ids) byId.set(id, make());

  for (const { owners, points, ring } of parts) {
    // Unlabelled geometry still contributes to the outer silhouette.
    const targets = [scene];
    for (const id of owners) {
      if (byId.has(id)) targets.push(byId.get(id));
    }
    const polygon = ring ? points : convexOutline(points);
    for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i];
      const b = polygon[(i + 1) % polygon.length];
      for (const target of targets) {
        trace(target.x, a.x, a.y, b.x, b.y);
        trace(target.y, a.y, a.x, b.y, b.x);
      }
    }
  }
  return { scene, byId };
}
