// Spansmith — preset structures. One job: the starting builds the game and
// its screenshots use, written through the same build API a player uses.
// A preset is a list of parts: [material, x1, y1, x2, y2] beams, wheels and
// motors. Coordinates are canvas pixels; the canyon spans x 420–860 at y 560.
import { TERRAIN } from './config.js';

// A Warren-style truss bridge across the canyon: top and bottom chords with
// diagonal bracing. Cheap enough for the $1200 budget, strong enough to
// carry the cart — the bridge the cover screenshot crosses.
export function bridgePreset() {
  const parts = [];
  const deck = TERRAIN.groundY;
  const top = deck - 56;
  const xs = [];
  for (let x = 400; x <= 880; x += 60) xs.push(x);
  // Bottom chord along the deck.
  for (let i = 0; i < xs.length - 1; i++) parts.push(['wood', xs[i], deck, xs[i + 1], deck]);
  // Top chord.
  for (let i = 0; i < xs.length - 1; i++) parts.push(['wood', xs[i], top, xs[i + 1], top]);
  // Verticals.
  for (const x of xs) parts.push(['wood', x, deck, x, top]);
  // Diagonals, alternating.
  for (let i = 0; i < xs.length - 1; i++) {
    if (i % 2 === 0) parts.push(['wood', xs[i], deck, xs[i + 1], top]);
    else parts.push(['wood', xs[i], top, xs[i + 1], deck]);
  }
  // Two steel chords where the load peaks, over the middle of the span.
  parts.push(['steel', 520, deck, 580, deck]);
  parts.push(['steel', 700, deck, 760, deck]);
  // Tie the deck ends to the cliff-lip anchor bolts.
  parts.push(['wood', 416, deck, 400, deck]);
  parts.push(['wood', 864, deck, 880, deck]);
  return parts;
}

// A tower around the star on the left yard: four legs, cross bracing, a roof
// the ball has to get through. Built to be hit, not to be pretty.
export function towerPreset() {
  const parts = [];
  const cx = 180, base = TERRAIN.groundY;
  // Legs.
  parts.push(['wood', cx - 60, base, cx - 46, base - 150]);
  parts.push(['wood', cx + 60, base, cx + 46, base - 150]);
  parts.push(['wood', cx - 60, base, cx - 30, base - 150]);
  parts.push(['wood', cx + 60, base, cx + 30, base - 150]);
  // Roof beams.
  parts.push(['wood', cx - 46, base - 150, cx + 46, base - 150]);
  parts.push(['steel', cx - 46, base - 150, cx + 46, base - 150]);
  // Cross bracing on both faces.
  parts.push(['wood', cx - 60, base - 75, cx + 60, base - 75]);
  // Rope guys to the yard anchors.
  parts.push(['rope', cx - 46, base - 150, cx - 120, base]);
  parts.push(['rope', cx + 46, base - 150, cx + 120, base]);
  return parts;
}

// A rover on the flat yard before the launch ramp: two driven wheels, a
// chassis, a mast with a flag. It is built to fly, not to last. It drives
// right, climbs the ramp at the canyon lip and launches across.
export function roverPreset() {
  const parts = [];
  const rx = 110, ry = TERRAIN.groundY - 24;
  parts.push(['wheel', rx, ry]);
  parts.push(['wheel', rx + 90, ry]);
  parts.push(['steel', rx, ry - 38, rx + 90, ry - 38]);
  parts.push(['steel', rx, ry, rx, ry - 38]);
  parts.push(['steel', rx + 90, ry, rx + 90, ry - 38]);
  parts.push(['steel', rx, ry, rx + 90, ry - 38]);
  parts.push(['steel', rx + 90, ry, rx, ry - 38]);
  parts.push(['wood', rx + 45, ry - 38, rx + 45, ry - 84]);
  parts.push(['motor', rx, ry]);
  parts.push(['motor', rx + 90, ry]);
  return parts;
}

// Build a preset into a world. Returns the parts the world accepted.
export function buildPreset(world, parts) {
  const built = [];
  for (const p of parts) {
    if (p[0] === 'wheel') {
      const w = world.addWheel(p[1], p[2]);
      if (w) built.push(w);
    } else if (p[0] === 'motor') {
      if (world.addMotor(p[1], p[2])) built.push('motor');
    } else {
      const b = world.addBeam(p[1], p[2], p[3], p[4], p[0]);
      if (b) built.push(b);
    }
  }
  return built;
}
