// Spansmith — input. One job: turn mouse and keyboard into build actions.
// It owns the current tool, the drag in progress and the ghost preview the
// renderer draws. It never touches physics directly except through world.
import { MATERIALS, TOOLS } from './config.js';
import { nearestAnchor } from './terrain.js';

export class Input {
  constructor(canvas, world, audio) {
    this.canvas = canvas;
    this.world = world;
    this.audio = audio;
    this.tool = 'beam';
    this.dragStart = null; // {x,y} while a beam/rope drag is in progress
    this.ghost = null; // {kind,x1,y1,x2,y2,x,y,r,ok,cost} for the renderer
    this.mouse = { x: 0, y: 0, down: false };
    this.keys = new Set();
    this.grabbed = null; // particle being dragged by the hand tool
    this.bind();
  }

  bind() {
    const canvas = this.canvas;
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      const sx = canvas.width / r.width, sy = canvas.height / r.height;
      return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
    };
    canvas.addEventListener('pointerdown', (e) => {
      const p = pos(e);
      this.mouse.down = true;
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.onDown(p.x, p.y, e.button);
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = pos(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.onMove(p.x, p.y);
    });
    canvas.addEventListener('pointerup', (e) => {
      const p = pos(e);
      this.mouse.down = false;
      this.onUp(p.x, p.y, e.button);
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.key.toLowerCase());
      this.onKey(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  snap(x, y) {
    const a = nearestAnchor(x, y);
    if (a) return { x: a.x, y: a.y, snapped: true };
    const grid = 10;
    return { x: Math.round(x / grid) * grid, y: Math.round(y / grid) * grid, snapped: false };
  }

  onDown(x, y, button) {
    const world = this.world;
    if (world.mode === 'run' && this.tool !== 'hand') return;
    // HUD buttons: run/stop and reset live in the top-right corner.
    if (y >= 52 && y <= 82 && x >= 1030 && x <= 1140) { this.toggleRun(); return; }
    if (y >= 52 && y <= 82 && x >= 1152 && x <= 1266) { world.reset(); this.audio.click(); return; }
    // Challenge tabs (widths measured exactly as the renderer draws them).
    if (y >= 8 && y <= 36 && x >= 330 && x < 880) {
      const tabs = ['span', 'tower', 'launch', 'free'];
      const names = { span: 'Span', tower: 'Guard', launch: 'Launch', free: 'Free' };
      const ctx = this.canvas.getContext('2d');
      ctx.font = 'bold 13px sans-serif';
      let tx = 330;
      for (const id of tabs) {
        const w = ctx.measureText(names[id]).width + 22;
        if (x >= tx && x < tx + w + 8) {
          if (world.challengeId !== id) { world.setChallenge(id); this.audio.click(); }
          return;
        }
        tx += w + 8;
      }
    }
    // Toolbar.
    if (y >= 656 && y <= 710) {
      let bx = 14;
      for (const tool of TOOLS) {
        if (x >= bx && x < bx + 118) { this.tool = tool.id; this.audio.click(); return; }
        bx += 126;
      }
    }
    if (button === 2 || this.tool === 'erase') {
      if (world.eraseAt(x, y)) this.audio.click();
      return;
    }
    if (this.tool === 'wheel') {
      const s = this.snap(x, y);
      if (world.addWheel(s.x, s.y)) this.audio.click();
      return;
    }
    if (this.tool === 'motor') {
      if (world.addMotor(x, y)) this.audio.click();
      return;
    }
    if (this.tool === 'cart') {
      world.spawnCart();
      this.audio.click();
      return;
    }
    if (this.tool === 'ball') {
      world.spawnBall();
      world.releaseBall();
      this.audio.click();
      return;
    }
    if (this.tool === 'hand') {
      // Grab the nearest particle and drag it.
      let best = null, bestD = 30;
      for (const p of world.physics.particles) {
        if (p.pinned) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = p; }
      }
      this.grabbed = best;
      return;
    }
    // Beam / steel / rope: start a drag.
    const s = this.snap(x, y);
    this.dragStart = s;
    this.updateGhost(x, y);
  }

  onMove(x, y) {
    if (this.grabbed) {
      this.grabbed.x = x; this.grabbed.y = y;
      this.grabbed.px = x; this.grabbed.py = y;
      return;
    }
    if (this.dragStart) this.updateGhost(x, y);
    else if (this.tool === 'wheel' || this.tool === 'motor') {
      const s = this.snap(x, y);
      this.ghost = { kind: 'circle', x: s.x, y: s.y, r: this.tool === 'wheel' ? 24 : 14, ok: true };
    } else this.ghost = null;
  }

  onUp(x, y, button) {
    if (this.grabbed) { this.grabbed = null; return; }
    if (!this.dragStart) return;
    const s = this.snap(x, y);
    const material = this.tool === 'steel' ? 'steel' : this.tool === 'rope' ? 'rope' : 'wood';
    const beam = this.world.addBeam(this.dragStart.x, this.dragStart.y, s.x, s.y, material);
    if (beam) this.audio.click();
    this.dragStart = null;
    this.ghost = null;
  }

  updateGhost(x, y) {
    if (!this.dragStart) return;
    const s = this.snap(x, y);
    const material = this.tool === 'steel' ? 'steel' : this.tool === 'rope' ? 'rope' : 'wood';
    const len = Math.hypot(s.x - this.dragStart.x, s.y - this.dragStart.y);
    const mat = MATERIALS[material];
    const cost = Math.round(len * mat.costPerPx);
    const budget = this.world.budget();
    this.ghost = {
      kind: 'beam',
      x1: this.dragStart.x, y1: this.dragStart.y, x2: s.x, y2: s.y,
      ok: len >= 12 && len <= 420 && (budget === null || this.world.spent + cost <= budget),
      cost,
    };
  }

  onKey(key) {
    const world = this.world;
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) { this.tool = tool.id; return; }
    if (key === ' ') { this.toggleRun(); }
    if (key === 'r') { world.reset(); this.audio.click(); }
    if (key === 'escape') { this.dragStart = null; this.ghost = null; this.grabbed = null; }
  }

  toggleRun() {
    const world = this.world;
    if (world.mode === 'run') world.stopRun();
    else world.startRun();
    this.audio.click();
  }

  // -1/0/1 throttle from the arrow keys, for motorised wheels.
  drive() {
    if (this.keys.has('arrowleft') || this.keys.has('a')) return -1;
    if (this.keys.has('arrowright') || this.keys.has('d')) return 1;
    return 0;
  }
}
