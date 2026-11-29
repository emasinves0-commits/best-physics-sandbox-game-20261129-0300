// Spansmith — boot and the game loop. One job: wire the world, renderer,
// input and audio together, and advance physics on a fixed 60 Hz timestep
// so the same seed always plays the same way.
import { CANVAS } from './config.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const audio = new Audio();
const world = new World();
const renderer = new Renderer(canvas);
const input = new Input(canvas, world, audio);

window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = parseInt(params.get('seed') || '1', 10);
let frozen = false;
let shotGhost = null;
if (shotName) {
  world.seed = seed;
  const staged = stageShot(shotName, world);
  frozen = staged.frozen === true;
  shotGhost = staged.ghost || null;
  // The staged scene is already played forward; mark the page ready so a
  // screenshot script can take the shot immediately.
  document.title = 'done';
}

// Fixed-timestep loop with an accumulator: physics always steps at 1/60 s,
// rendering interpolates nothing (the world is drawn as it is).
let last = performance.now();
let acc = 0;
const STEP = 1000 / 60;
let lastFrame = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(100, now - last);
  last = now;
  if (!frozen) {
    acc += elapsed;
    while (acc >= STEP) {
      world.step(input.drive());
      acc -= STEP;
    }
  }
  const ui = { tool: input.tool, ghost: shotGhost || input.ghost };
  renderer.draw(world, ui);
  // A creak when the structure is under real strain.
  let maxStrain = 0;
  for (const b of world.physics.beams) maxStrain = Math.max(maxStrain, Math.abs(b.strain));
  if (maxStrain > 0.6) audio.creak();
  if (now - lastFrame > 500) {
    lastFrame = now;
    // Keep the tab title honest about the state for screenshot tooling.
    if (!shotName) document.title = world.mode === 'run' ? 'Spansmith — running' : 'Spansmith';
  }
}

requestAnimationFrame(frame);
