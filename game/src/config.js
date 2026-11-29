// Spansmith — configuration: canvas, physics constants, materials, costs, challenges.
// One job: every tunable number lives here so the rest of the code reads as rules, not magic.
export const CANVAS = { width: 1280, height: 720 };

export const PHYSICS = {
  gravity: 1500, // px / s^2
  dt: 1 / 60,
  iterations: 10, // constraint relaxation passes per step
  damping: 0.999, // air drag on verlet velocity
  groundFriction: 0.25,
  maxStepParticles: 600,
};

// Materials: what a beam is made of decides its look, price and breaking point.
// strain = (length - rest) / rest. A beam breaks when strain passes breakStrain
// (stretched) or drops below -buckleStrain (crushed). Steel is stiffer, so the same
// load strains it less — that is why it is stronger, not a bigger threshold alone.
export const MATERIALS = {
  wood: {
    label: 'Wood beam', costPerPx: 0.35, stiffness: 1.0,
    breakStrain: 0.10, buckleStrain: 0.09, color: '#8a5a2b', dark: '#6b4420',
    grain: '#a9743c', width: 7,
  },
  steel: {
    label: 'Steel beam', costPerPx: 0.9, stiffness: 1.0,
    breakStrain: 0.055, buckleStrain: 0.05, color: '#7d8ea3', dark: '#5a6b80',
    grain: '#9fb0c3', width: 6,
  },
  rope: {
    label: 'Rope', costPerPx: 0.12, stiffness: 1.0,
    breakStrain: 0.16, buckleStrain: 1, // rope never buckles: it only pulls
    color: '#c9a86a', dark: '#a8874e', grain: '#d9bd85', width: 3,
  },
};

export const PART_COSTS = { wheel: 60, motor: 80, anchor: 0 };

// The canyon. Left yard is flat ground, then a gap down to a river, then the far
// ground with the flag. All heights are canvas pixels (y grows downward).
export const TERRAIN = {
  groundY: 560, // deck height on both sides of the canyon
  canyonLeft: 420,
  canyonRight: 860,
  valleyY: 680, // river bed
  flagX: 1140,
  ramp: { x0: 300, y0: 560, x1: 420, y1: 490 }, // launch ramp at the canyon lip
};

export const CHALLENGES = {
  span: {
    id: 'span', name: 'Span the Gap', budget: 1200,
    blurb: 'Bridge the canyon. The cart must reach the flag.',
    goal: 'cart-to-flag',
  },
  tower: {
    id: 'tower', name: 'Guard the Star', budget: null,
    blurb: 'Build a shelter around the star. Survive 3 ball swings.',
    goal: 'star-survives',
  },
  launch: {
    id: 'launch', name: 'Launch the Rover', budget: 900,
    blurb: 'Build a wheeled rover, drive it off the ramp, land it on the far side.',
    goal: 'rover-lands',
  },
  free: {
    id: 'free', name: 'Free Build', budget: null,
    blurb: 'No budget, no goal. Build, break, rebuild.',
    goal: 'none',
  },
};

export const TOOLS = [
  { id: 'beam', key: '1', label: 'Wood beam' },
  { id: 'steel', key: '2', label: 'Steel beam' },
  { id: 'rope', key: '3', label: 'Rope' },
  { id: 'wheel', key: '4', label: 'Wheel' },
  { id: 'motor', key: '5', label: 'Motor' },
  { id: 'cart', key: '6', label: 'Test cart' },
  { id: 'ball', key: '7', label: 'Wrecking ball' },
  { id: 'hand', key: '8', label: 'Grab / move' },
  { id: 'erase', key: '9', label: 'Erase' },
];

export const COLORS = {
  skyTop: '#7ec3e8', skyMid: '#bfe3f2', skyLow: '#f2e3c0',
  hillFar: '#9db8a4', hillNear: '#7da184',
  rock: '#8d7d6b', rockDark: '#6e6053', rockLight: '#a8947f',
  river: '#4f8fb5', riverLight: '#7fb6d4',
  yard: '#7d9b5a', yardDark: '#5f7a44',
  flag: '#e0483e', star: '#ffd94a',
  ink: '#22303c', panel: 'rgba(20,32,44,0.82)', panelEdge: '#3d556b',
};
