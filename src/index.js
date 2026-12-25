import { buildProfiles } from './profiles.js';
import { placeLabels } from './placement.js';

function array(value, name) {
  if (!Array.isArray(value)) throw new TypeError(`${name} must be an array`);
}

function size({ width, height }, name) {
  for (const [key, value] of Object.entries({ width, height })) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(`${name}.${key} must be positive and finite`);
    }
  }
}

function point(value, name) {
  if (!Number.isFinite(value?.x) || !Number.isFinite(value?.y)) {
    throw new TypeError(`${name} must have finite x and y coordinates`);
  }
  return { x: value.x, y: value.y };
}

function id(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(`${name} must be a nonempty string`);
  }
}

function optionalFlag(value, name) {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new TypeError(`${name} must be a boolean`);
  }
}

/**
 * Place screen-space labels around the silhouette of projected parts.
 * Only part vertices go through project(). All other positions are in pixels,
 * measured from the viewport's top-left corner. A bounded search can return
 * null even when an exhaustive packing would find a solution.
 */
export function layoutCallouts({
  width, height, parts, labels, project = p => p,
  obstacles = [], markers = [], padding = 4,
}) {
  size({ width, height }, 'viewport');
  if (!Number.isFinite(padding) || padding < 0) {
    throw new RangeError('padding must be nonnegative and finite');
  }
  if (typeof project !== 'function') throw new TypeError('project must be a function');

  for (const [name, boxes] of Object.entries({ obstacles, markers })) {
    array(boxes, name);
    for (const box of boxes) {
      point(box, name);
      size(box, name);
    }
  }

  array(labels, 'labels');
  const ids = new Set();
  for (const label of labels) {
    id(label?.id, 'label.id');
    if (ids.has(label.id)) throw new TypeError(`Duplicate label id: ${label.id}`);
    ids.add(label.id);
    size(label, 'label');
    point(label.anchor, 'label.anchor');
    optionalFlag(label.allowInside, 'label.allowInside');
    if (label.offset !== undefined) point(label.offset, 'label.offset');
  }

  array(parts, 'parts');
  const owners = new Set();
  const projected = [];
  for (const part of parts) {
    array(part?.owners, 'part.owners');
    array(part.points, 'part.points');
    if (!part.owners.length || !part.points.length) {
      throw new TypeError('Each part needs at least one owner and one point');
    }
    optionalFlag(part.ring, 'part.ring');
    for (const owner of part.owners) {
      id(owner, 'part owner');
      owners.add(owner);
    }
    // Snapshot each projection so even a callback reusing a vector is safe.
    const points = Array.from(part.points, p => point(project(p), 'projected point'));
    projected.push({ points, ring: part.ring, owners: new Set(part.owners) });
  }
  for (const key of ids) {
    if (!owners.has(key)) throw new TypeError(`No part has owner: ${key}`);
  }
  if (!labels.length) return [];

  const bounds = { left: padding, top: padding, right: width - padding, bottom: height - padding };
  if (labels.some(label => label.width > width - 2 * padding || label.height > height - 2 * padding)) {
    return null;
  }

  const profiles = buildProfiles(projected, ids, width, height);
  return placeLabels(labels, { bounds, profiles, obstacles, markers });
}
