// Spansmith — the world: what the player built, what it costs, which
// challenge is running and whether it is won. One job: game state and rules.
// Physics lives in physics.js, drawing in render.js.
import { MATERIALS, PART_COSTS, CHALLENGES, TERRAIN } from './config.js';
import { Physics, makeParticle, makeBeam } from './physics.js';
import { SEGMENTS, ANCHORS, groundHeightAt } from './terrain.js';

export const MODE = { BUILD: 'build', RUN: 'run' };

export class World {
  constructor(seed = 1) {
    this.seed = seed;
    this.physics = new Physics();
    this.challengeId = 'span';
    this.mode = MODE.BUILD;
    this.spent = 0;
    this.time = 0; // seconds of simulation in the current run
    this.message = '';
    this.messageUntil = 0;
    this.won = false;
    this.wonAt = 0;
    this.cart = null; // { wheels:[p,p], body:[p,p], motor }
    this.ball = null; // { pivot, particle, rope }
    this.ballSwings = 0;
    this.star = null; // { particle } — the Guard-the-Star objective
    this.rover = null; // { wheels:[...] } — the Launch objective
    this.particles = []; // dust / chips, drawn by render.js
    this.shake = 0;
    this.reset();
  }

  challenge() { return CHALLENGES[this.challengeId]; }
  budget() { return this.challenge().budget; }
  remaining() {
    const b = this.budget();
    return b === null ? null : Math.max(0, b - this.spent);
  }

  reset() {
    this.physics.clear();
    this.spent = 0;
    this.time = 0;
    this.won = false;
    this.wonAt = 0;
    this.cart = null;
    this.ball = null;
    this.ballSwings = 0;
    this.star = null;
    this.rover = null;
    this.particles = [];
    this.shake = 0;
    this.mode = MODE.BUILD;
    this.message = '';
    if (this.challengeId === 'tower') this.spawnStar();
  }

  setChallenge(id) {
    this.challengeId = id;
    this.reset();
  }

  // --- building -----------------------------------------------------------
  // A beam costs by length; a joint is free. Returns the beam or null when
  // the budget cannot cover it.
  addBeam(x1, y1, x2, y2, material) {
    const mat = MATERIALS[material];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 12 || len > 420) return null;
    const cost = Math.round(len * mat.costPerPx);
    if (this.budget() !== null && this.spent + cost > this.budget()) {
      this.flash(`Need $${cost} — $${this.remaining()} left`);
      return null;
    }
    const a = this.jointAt(x1, y1);
    const b = this.jointAt(x2, y2);
    const beam = makeBeam(a, b, material);
    this.physics.addBeam(beam);
    this.spent += cost;
    return beam;
  }

  // Find a joint at a point (an existing particle, an anchor bolt, or a fresh
  // free particle). Beams share joints when their ends meet — and a beam end
  // on a wheel attaches TO the wheel, so vehicles are one connected machine.
  jointAt(x, y) {
    for (const p of this.physics.particles) {
      if (Math.hypot(p.x - x, p.y - y) < 10) return p;
    }
    for (const a of ANCHORS) {
      if (Math.hypot(a.x - x, a.y - y) < 12) {
        const p = makeParticle(a.x, a.y, { pinned: true });
        this.physics.addParticle(p);
        return p;
      }
    }
    const p = makeParticle(x, y);
    this.physics.addParticle(p);
    return p;
  }

  addWheel(x, y) {
    if (this.budget() !== null && this.spent + PART_COSTS.wheel > this.budget()) {
      this.flash(`Need $${PART_COSTS.wheel} — $${this.remaining()} left`);
      return null;
    }
    const p = makeParticle(x, y, { wheel: { radius: 24, angle: 0, motor: 0 }, radius: 24, solid: true });
    this.physics.addParticle(p);
    this.spent += PART_COSTS.wheel;
    return p;
  }

  // A motor bolts onto a wheel and drives it. Returns true when it attached.
  addMotor(x, y) {
    let best = null, bestD = 40;
    for (const p of this.physics.particles) {
      if (!p.wheel) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (!best) { this.flash('A motor needs a wheel — place one first'); return false; }
    if (best.wheel.motor > 0) { this.flash('That wheel already has a motor'); return false; }
    if (this.budget() !== null && this.spent + PART_COSTS.motor > this.budget()) {
      this.flash(`Need $${PART_COSTS.motor} — $${this.remaining()} left`);
      return false;
    }
    best.wheel.motor = 5000; // px/s^2: a motorised wheel tops out at ~1250 px/s
    this.spent += PART_COSTS.motor;
    return true;
  }

  eraseAt(x, y) {
    // Nearest beam within 10px of the point goes first; else nearest particle.
    let bestB = null, bestD = 12;
    for (const b of this.physics.beams) {
      const mx = (b.a.x + b.b.x) / 2, my = (b.a.y + b.b.y) / 2;
      const d = Math.hypot(mx - x, my - y);
      if (d < bestD) { bestD = d; bestB = b; }
    }
    if (bestB) {
      this.refundBeam(bestB);
      this.physics.removeBeam(bestB);
      return true;
    }
    let bestP = null; bestD = 14;
    for (const p of this.physics.particles) {
      if (p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; bestP = p; }
    }
    if (bestP) {
      if (bestP.wheel) this.spent = Math.max(0, this.spent - PART_COSTS.wheel);
      this.physics.removeParticle(bestP);
      return true;
    }
    return false;
  }

  refundBeam(b) {
    const mat = MATERIALS[b.material];
    const len = Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y);
    this.spent = Math.max(0, this.spent - Math.round(len * mat.costPerPx));
  }

  // --- spawns ---------------------------------------------------------------
  spawnCart() {
    if (this.cart) return this.cart;
    const gy = TERRAIN.groundY;
    const w1 = makeParticle(150, gy - 24, { wheel: { radius: 24, angle: 0, motor: 1200 }, radius: 24, solid: true });
    const w2 = makeParticle(230, gy - 24, { wheel: { radius: 24, angle: 0, motor: 1200 }, radius: 24, solid: true });
    const c1 = makeParticle(150, gy - 62, {});
    const c2 = makeParticle(230, gy - 62, {});
    for (const p of [w1, w2, c1, c2]) this.physics.addParticle(p);
    const beams = [
      makeBeam(w1, w2, 'steel'), makeBeam(c1, c2, 'steel'),
      makeBeam(w1, c1, 'steel'), makeBeam(w2, c2, 'steel'),
      makeBeam(w1, c2, 'steel'), makeBeam(w2, c1, 'steel'),
    ];
    for (const b of beams) this.physics.addBeam(b);
    this.cart = { wheels: [w1, w2], body: [c1, c2], beams };
    return this.cart;
  }

  spawnStar() {
    const p = makeParticle(180, TERRAIN.groundY - 14, { radius: 14, solid: true });
    this.physics.addParticle(p);
    this.star = { particle: p, homeX: 180, homeY: TERRAIN.groundY - 14 };
  }

  // The wrecking ball hangs from the crane on the left yard and swings when
  // the run starts. One release = one swing across the yard.
  spawnBall() {
    if (this.ball) return this.ball;
    // Crane pivot high above the yard; the bob hangs at tower-heart height,
    // so its swing ploughs through the tower instead of wedging on a flank.
    const pivot = makeParticle(180, 220, { pinned: true });
    const bob = makeParticle(180, 460, { radius: 34, solid: true });
    bob.invMass = 0.05; // heavy: it hits like a wrecking ball should
    this.physics.addParticle(pivot);
    this.physics.addParticle(bob);
    const rope = makeBeam(pivot, bob, 'rope');
    rope.rest = 240;
    this.physics.addBeam(rope);
    this.ball = { pivot, bob, rope, released: false, swingsDone: 0 };
    return this.ball;
  }

  releaseBall() {
    if (!this.ball || this.ball.released) return;
    this.ball.released = true;
    // Start the swing from horizontal: the bob falls and gathers speed.
    this.ball.bob.x = 420; this.ball.bob.y = 220;
    this.ball.bob.px = 420; this.ball.bob.py = 220;
  }

  // --- simulation -----------------------------------------------------------
  startRun() {
    if (this.mode === MODE.RUN) return;
    this.mode = MODE.RUN;
    this.time = 0;
    if (this.challengeId === 'span') this.spawnCart();
    if (this.challengeId === 'tower') {
      this.spawnBall();
      this.releaseBall();
    }
  }

  stopRun() { this.mode = MODE.BUILD; }

  step(drive) {
    if (this.mode !== MODE.RUN) return;
    this.time += 1 / 60;
    this.physics.step(SEGMENTS, drive, MATERIALS);
    this._broken = (this._broken ?? 0)
      + this.physics.events.filter((e) => e.type === 'break').length;
    for (const e of this.physics.events) {
      if (e.type === 'break') {
        this.shake = Math.max(this.shake, 6 * e.strength);
        this.burst(e.x, e.y, e.strength, e.material);
      } else if (e.type === 'impact' && e.strength > 0.55) {
        this.shake = Math.max(this.shake, 3 * e.strength);
      }
    }
    this.shake *= 0.88;
    this.updateParticles();
    this.checkGoals();
  }

  burst(x, y, strength, material) {
    const n = Math.round(6 + 14 * strength);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 160 * strength;
      this.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: 0.5 + Math.random() * 0.5, max: 1,
        size: 2 + Math.random() * 4,
        color: material === 'steel' ? '#9fb0c3' : material === 'rope' ? '#c9a86a' : '#a9743c',
      });
    }
  }

  updateParticles() {
    const dt = 1 / 60;
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > TERRAIN.valleyY) { p.y = TERRAIN.valleyY; p.vy *= -0.3; p.vx *= 0.7; }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  // --- goals ------------------------------------------------------------------
  checkGoals() {
    if (this.won) return;
    const c = this.challengeId;
    if (c === 'span' && this.cart) {
      const front = this.cart.wheels[1];
      if (front.x > TERRAIN.flagX - 20 && front.y < TERRAIN.groundY + 30) {
        this.win('The cart crossed! The bridge holds.');
      }
    }
    if (c === 'tower' && this.star) {
      const moved = Math.hypot(this.star.particle.x - this.star.homeX, this.star.particle.y - this.star.homeY);
      if (this.time > 14) {
        if (moved < 40) this.win('The star never moved. Shelter holds!');
        else this.flash('The star was knocked loose — build thicker walls');
      }
    }
    if (c === 'launch') {
      // Any motorised wheel counts as the rover: the player builds their own,
      // so the goal tracks the vehicle, not a fixed object.
      const onFarSide = this.physics.particles.some(
        (p) => p.wheel && p.wheel.motor > 0
          && p.x > TERRAIN.canyonRight + 10 && Math.abs(p.y - TERRAIN.groundY) < 60,
      );
      if (onFarSide) this.win('Touchdown on the far side!');
    }
    // The ball counts a swing each time it passes the yard going right.
    if (this.ball && this.ball.released) {
      if (this.ball.bob.x > 320 && !this.ball.counted) {
        this.ball.counted = true;
        this.ball.swingsDone += 1;
      }
      if (this.ball.bob.x < 180) this.ball.counted = false;
    }
  }

  win(text) {
    this.won = true;
    this.wonAt = this.time;
    this.message = text;
    this.messageUntil = this.time + 6;
  }

  flash(text) {
    this.message = text;
    this.messageUntil = this.time + 2.5;
  }

  // Integrity: share of the beams that are still standing.
  integrity() {
    const total = this.physics.beams.length + (this._broken ?? 0);
    if (total === 0) return 100;
    return Math.round((this.physics.beams.length / total) * 100);
  }
}
