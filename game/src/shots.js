// Spansmith — screenshot scenes. One job: stage each of the four screenshots
// by playing the real game forward from a fresh world, so every frame is a
// real render of the game's own code and the same seed always gives the same
// frame. ?shot=cover|collapse|flight|build&seed=1
import { TERRAIN } from './config.js';
import { bridgePreset, towerPreset, roverPreset, buildPreset } from './levels.js';
import { MODE } from './world.js';

// Run the physics `steps` times at 60 Hz with a fixed throttle.
function runSteps(world, steps, drive = 0) {
  for (let i = 0; i < steps; i++) world.step(drive);
}

// Stage a scene and return { mode } for the renderer. The world is left in
// RUN mode but frozen: main.js does not advance it further when a shot is set.
export function stageShot(name, world) {
  if (name === 'collapse') return stageCollapse(world);
  if (name === 'flight') return stageFlight(world);
  if (name === 'build') return stageBuild(world);
  return stageCover(world);
}

function stageCover(world) {
  // The bridge, mid-test: the cart is halfway across, the deck beams glowing
  // under load, the flag waiting on the far side.
  world.setChallenge('span');
  buildPreset(world, bridgePreset());
  world.startRun();
  runSteps(world, 132, 1); // ~2.2 s: the cart is mid-span on the deck
  world.mode = MODE.RUN; // frozen frame; the loop will not advance it
  return { frozen: true };
}

function stageCollapse(world) {
  // The tower, a heartbeat after the ball lands its first swing: beams
  // snapping, the roof coming down, dust in the air.
  world.setChallenge('tower');
  buildPreset(world, towerPreset());
  world.startRun(); // releases the ball from horizontal
  runSteps(world, 60, 0); // ~1 s: the ball is through the tower's flank
  world.mode = MODE.RUN;
  return { frozen: true };
}

function stageFlight(world) {
  // The rover, launched off the ramp and flying over the canyon, wheels
  // spinning, the far ground ahead.
  world.setChallenge('launch');
  buildPreset(world, roverPreset());
  world.startRun();
  runSteps(world, 42, 1); // ~0.7 s: up the ramp and into the air
  world.mode = MODE.RUN;
  return { frozen: true };
}

function stageBuild(world) {
  // Build mode: a half-finished bridge, the ghost of the next beam, the
  // toolbar lit. No physics running — this is the player's construction.
  world.setChallenge('span');
  const parts = bridgePreset().slice(0, 18); // deck + top chord, half done
  buildPreset(world, parts);
  world.mode = MODE.BUILD;
  return {
    frozen: true,
    ghost: {
      kind: 'beam',
      x1: 640, y1: TERRAIN.groundY, x2: 700, y2: TERRAIN.groundY - 56,
      ok: true, cost: 29,
    },
  };
}
