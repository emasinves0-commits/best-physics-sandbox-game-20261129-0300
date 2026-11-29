// Spansmith — the ground the game stands on. One job: the static terrain
// segments the physics collides with, the anchor bolts a player can build
// from, and the ramp. Nothing here moves.
import { TERRAIN } from './config.js';

const { groundY, canyonLeft, canyonRight, valleyY } = TERRAIN;

// Static colliders, as line segments. The canyon walls are steep but not
// vertical, so a dropped part slides into the river instead of sticking.
export const SEGMENTS = [
  { x1: -50, y1: groundY, x2: canyonLeft, y2: groundY }, // left yard
  { x1: canyonLeft, y1: groundY, x2: canyonLeft + 26, y2: valleyY }, // left cliff
  { x1: canyonLeft + 26, y1: valleyY, x2: canyonRight - 26, y2: valleyY }, // river bed
  { x1: canyonRight - 26, y1: valleyY, x2: canyonRight, y2: groundY }, // right cliff
  { x1: canyonRight, y1: groundY, x2: 1330, y2: groundY }, // far ground
  // Launch ramp on the left yard.
  { x1: TERRAIN.ramp.x0, y1: TERRAIN.ramp.y0, x2: TERRAIN.ramp.x1, y2: TERRAIN.ramp.y1 },
];

// Bolts a beam can start from: cliff lips, cliff faces, the yard and the ramp.
export const ANCHORS = [
  { x: canyonLeft - 4, y: groundY, label: 'cliff lip' },
  { x: canyonLeft + 2, y: groundY + 40, label: 'cliff face' },
  { x: canyonRight + 4, y: groundY, label: 'cliff lip' },
  { x: canyonRight - 2, y: groundY + 40, label: 'cliff face' },
  { x: 120, y: groundY, label: 'yard' },
  { x: 240, y: groundY, label: 'yard' },
  { x: 300, y: groundY, label: 'yard' },
  { x: 980, y: groundY, label: 'yard' },
  { x: TERRAIN.ramp.x1, y: TERRAIN.ramp.y1, label: 'ramp top' },
];
// The river surface, for drawing only (the bed segment above is the collider).
export const RIVER = {
  x1: canyonLeft + 26, x2: canyonRight - 26, y: valleyY - 14,
};

// Is a point close enough to an anchor to snap to it? Returns the anchor or null.
export function nearestAnchor(x, y, maxDist = 22) {
  let best = null, bestD = maxDist;
  for (const a of ANCHORS) {
    const d = Math.hypot(a.x - x, a.y - y);
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

// Height of the terrain surface at a given x (for placing parts on the ground).
export function groundHeightAt(x) {
  if (x < canyonLeft) return groundY;
  if (x < canyonLeft + 26) {
    const t = (x - canyonLeft) / 26;
    return groundY + t * (valleyY - groundY);
  }
  if (x < canyonRight - 26) return valleyY;
  if (x < canyonRight) {
    const t = (x - (canyonRight - 26)) / 26;
    return valleyY - t * (valleyY - groundY);
  }
  return groundY;
}
