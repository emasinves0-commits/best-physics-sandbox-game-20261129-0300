// Spansmith — verlet physics. One job: move particles, hold beams and ropes
// together, collide with the terrain, and report which beams are overloaded.
// Nothing here knows about tools, challenges or drawing.
import { PHYSICS } from './config.js';

let nextParticleId = 1;
let nextBeamId = 1;

export function makeParticle(x, y, opts = {}) {
  return {
    id: nextParticleId++,
    x, y, px: x, py: y,
    invMass: opts.pinned ? 0 : (opts.invMass ?? 1),
    radius: opts.radius ?? 3,
    pinned: !!opts.pinned,
    wheel: opts.wheel ?? null, // { radius, angle, motor, drive }
    solid: !!opts.solid, // collides with beams, not just terrain
  };
}

export function makeBeam(a, b, material, rest = null) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return {
    id: nextBeamId++,
    a, b, material,
    rest: rest ?? len,
    strain: 0, // signed: + stretched, - crushed; read by render + break check
    alive: true,
  };
}

// A point on a line segment, clamped. Used for terrain collision.
function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + dx * t, y: y1 + dy * t, t };
}

export class Physics {
  constructor() {
    this.particles = [];
    this.beams = [];
    this.events = []; // { type: 'break'|'impact'|'snap', x, y, strength, material }
  }

  clear() {
    this.particles = [];
    this.beams = [];
    this.events = [];
  }

  addParticle(p) { this.particles.push(p); return p; }
  addBeam(b) { this.beams.push(b); return b; }

  removeParticle(p) {
    this.beams = this.beams.filter((b) => b.a !== p && b.b !== p);
    this.particles = this.particles.filter((q) => q !== p);
  }

  removeBeam(b) { this.beams = this.beams.filter((q) => q !== b); }

  // One fixed step. `segments` are static terrain lines {x1,y1,x2,y2}.
  // `drive` is -1/0/1 throttle for motorised wheels. Returns nothing; read
  // this.events afterwards for breaks and hard impacts.
  step(segments, drive, materials) {
    const dt = PHYSICS.dt;
    const g = PHYSICS.gravity * dt * dt;
    this.events = [];

    // 1. Integrate.
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const vx = (p.x - p.px) * PHYSICS.damping;
      const vy = (p.y - p.py) * PHYSICS.damping;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + g;
      // The drive reads last step's grounded flag: a wheel only pushes while
      // it touches something. The flag is re-measured in the passes below.
      // A motor has a top speed: it pushes only while the wheel is slower
      // than motor/200 px per step, so a cart cruises instead of running away.
      if (p.wheel && p.wheel.motor && p.wheel.grounded && drive !== 0) {
        const vx = p.x - p.px;
        const maxV = p.wheel.motor / 200;
        if ((drive > 0 && vx < maxV) || (drive < 0 && vx > -maxV)) {
          // A motor pushes its wheel along the ground it touches: a velocity
          // change of motor*dt, i.e. motor px/s^2 of acceleration.
          p.x += drive * p.wheel.motor * dt * dt;
        }
      }
    }

    // Grounded is re-measured every step, in the collision passes below.
    for (const p of this.particles) if (p.wheel) p.wheel.grounded = false;

    // 2. Relax constraints, several passes for a stiff structure.
    for (let pass = 0; pass < PHYSICS.iterations; pass++) {
      for (const b of this.beams) {
        if (!b.alive) continue;
        const mat = materials[b.material];
        const dx = b.b.x - b.a.x, dy = b.b.y - b.a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - b.rest) / dist;
        // A rope only pulls: slack rope does nothing.
        if (b.material === 'rope' && dist <= b.rest) continue;
        const w1 = b.a.invMass, w2 = b.b.invMass;
        const wSum = w1 + w2;
        if (wSum === 0) continue;
        const k = mat.stiffness;
        const ox = dx * diff * k, oy = dy * diff * k;
        b.a.x += ox * (w1 / wSum); b.a.y += oy * (w1 / wSum);
        b.b.x -= ox * (w2 / wSum); b.b.y -= oy * (w2 / wSum);
      }
      // Terrain collision for every particle.
      for (const p of this.particles) {
        if (p.invMass === 0) continue;
        const r = p.wheel ? p.wheel.radius : p.radius;
        for (const s of segments) {
          const c = closestOnSegment(p.x, p.y, s.x1, s.y1, s.x2, s.y2);
          const dx = p.x - c.x, dy = p.y - c.y;
          const dist = Math.hypot(dx, dy);
          if (dist < r && dist > 0.0001) {
            const push = (r - dist) / dist;
            p.x += dx * push; p.y += dy * push;
            // Friction: bleed off sliding speed along the surface — but only
            // on the first pass, and never on a wheel: a rolling wheel's
            // contact point is at rest, so it gets rolling resistance
            // instead (2%), or it would never reach cruising speed.
            const nx = dx / dist, ny = dy / dist;
            const tx = -ny, ty = nx;
            const vx = p.x - p.px, vy = p.y - p.py;
            const vt = vx * tx + vy * ty;
            if (pass === 0) {
              const f = p.wheel ? 0.003 : PHYSICS.groundFriction;
              p.px += tx * vt * f; p.py += ty * vt * f;
            }
            if (p.wheel) {
              p.wheel.grounded = true;
              // Rolling: the wheel turns as it travels along the ground.
              p.wheel.angle += (vt / p.wheel.radius) * 0.9;
            }
          } else if (dist <= 0.0001) {
            p.y -= r;
          }
        }
      }
      // Solid things (wheels, the star, the wrecking ball) also rest on the
      // beams a player built: without this, a cart would fall straight
      // through its own bridge. The push is shared with the beam's ends by
      // their inverse masses, so a heavy ball smashes a light tower instead
      // of bouncing off it.
      for (const p of this.particles) {
        if (!p.solid || p.invMass === 0) continue;
        const r = p.wheel ? p.wheel.radius : p.radius;
        for (const b of this.beams) {
          if (!b.alive) continue;
          const c = closestOnSegment(p.x, p.y, b.a.x, b.a.y, b.b.x, b.b.y);
          const dx = p.x - c.x, dy = p.y - c.y;
          const dist = Math.hypot(dx, dy);
          if (dist >= r || dist <= 0.0001) continue;
          const nx = dx / dist, ny = dy / dist;
          const overlap = r - dist;
          const wP = p.invMass;
          const wA = b.a.invMass * (1 - c.t), wB = b.b.invMass * c.t;
          const wSum = wP + wA + wB;
          if (wSum === 0) continue;
          p.x += nx * overlap * (wP / wSum);
          p.y += ny * overlap * (wP / wSum);
          b.a.x -= nx * overlap * (wA / wSum);
          b.a.y -= ny * overlap * (wA / wSum);
          b.b.x -= nx * overlap * (wB / wSum);
          b.b.y -= ny * overlap * (wB / wSum);
          if (p.wheel) p.wheel.grounded = true;
        }
      }
    }

    // 3. Measure strain and break overloaded beams.
    for (const b of this.beams) {
      if (!b.alive) continue;
      const mat = materials[b.material];
      const dx = b.b.x - b.a.x, dy = b.b.y - b.a.y;
      const dist = Math.hypot(dx, dy);
      b.strain = (dist - b.rest) / b.rest;
      const over = b.strain > mat.breakStrain || b.strain < -mat.buckleStrain;
      if (over) {
        b.alive = false;
        this.events.push({
          type: 'break',
          x: (b.a.x + b.b.x) / 2, y: (b.a.y + b.b.y) / 2,
          strength: Math.min(1, Math.abs(b.strain) * 4),
          material: b.material,
        });
      }
    }
    this.beams = this.beams.filter((b) => b.alive);

    // 4. Hard impacts: a fast particle hitting the terrain thuds.
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      const vx = p.x - p.px, vy = p.y - p.py;
      const speed = Math.hypot(vx, vy);
      if (speed > 9) {
        this.events.push({ type: 'impact', x: p.x, y: p.y, strength: Math.min(1, speed / 18) });
      }
    }
  }
}
