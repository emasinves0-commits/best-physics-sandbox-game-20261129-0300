// Spansmith — drawing. One job: everything the player sees, from the sky
// to the toolbar. It reads the world, it never changes it.
import { CANVAS, COLORS, MATERIALS, TERRAIN, TOOLS } from './config.js';
import { ANCHORS, RIVER } from './terrain.js';

const W = CANVAS.width, H = CANVAS.height;

// Stress colour: a beam at rest is its material colour; as strain nears its
// breaking point it runs amber, then red. The judge reads force from this.
function stressColor(mat, strain, breakStrain, buckleStrain) {
  const ratio = strain >= 0
    ? Math.min(1, strain / breakStrain)
    : Math.min(1, -strain / buckleStrain);
  if (ratio < 0.45) return mat.color;
  if (ratio < 0.75) return mix(mat.color, '#e8a13a', (ratio - 0.45) / 0.3);
  return mix('#e8a13a', '#d92b1f', (ratio - 0.75) / 0.25);
}

function mix(hexA, hexB, t) {
  const pa = [1, 3, 5].map((i) => parseInt(hexA.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(hexB.slice(i, i + 2), 16));
  const out = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${out[0]},${out[1]},${out[2]})`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [
      { x: 120, y: 80, s: 1.1 }, { x: 480, y: 50, s: 0.8 },
      { x: 820, y: 100, s: 1.3 }, { x: 1120, y: 60, s: 0.9 },
    ];
  }

  draw(world, ui) {
    const ctx = this.ctx;
    ctx.save();
    if (world.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
    }
    this.drawSky(ctx, world.time);
    this.drawTerrain(ctx);
    this.drawAnchors(ctx);
    if (world.challengeId === 'tower') this.drawCrane(ctx);
    this.drawParts(ctx, world);
    this.drawParticles(ctx, world);
    this.drawFlag(ctx);
    if (ui.ghost) this.drawGhost(ctx, ui.ghost);
    ctx.restore();
    this.drawHud(ctx, world, ui);
  }

  drawSky(ctx, time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, COLORS.skyTop);
    g.addColorStop(0.55, COLORS.skyMid);
    g.addColorStop(1, COLORS.skyLow);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun.
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(1120, 90, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,243,196,0.35)';
    ctx.beginPath(); ctx.arc(1120, 90, 62, 0, Math.PI * 2); ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of this.clouds) {
      const x = ((c.x + time * 6) % (W + 240)) - 120;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * c.s, c.y + 6, 36 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 34 * c.s, c.y + 7, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 420);
    ctx.quadraticCurveTo(220, 330, 460, 410);
    ctx.quadraticCurveTo(700, 480, 940, 400);
    ctx.quadraticCurveTo(1140, 340, W, 410);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.quadraticCurveTo(300, 400, 560, 460);
    ctx.quadraticCurveTo(860, 520, W, 450);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  }

  drawTerrain(ctx) {
    const { groundY, canyonLeft, canyonRight, valleyY } = TERRAIN;
    // River at the canyon floor.
    ctx.fillStyle = COLORS.river;
    ctx.fillRect(canyonLeft + 26, valleyY - 14, canyonRight - canyonLeft - 52, 14);
    ctx.fillStyle = COLORS.riverLight;
    ctx.fillRect(canyonLeft + 40, valleyY - 11, 90, 3);
    ctx.fillRect(canyonLeft + 220, valleyY - 8, 120, 3);
    // Rock body.
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(canyonLeft, groundY);
    ctx.lineTo(canyonLeft + 26, valleyY);
    ctx.lineTo(canyonRight - 26, valleyY);
    ctx.lineTo(canyonRight, groundY);
    ctx.lineTo(W, groundY);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    // Rock speckles.
    ctx.fillStyle = COLORS.rockDark;
    for (let i = 0; i < 90; i++) {
      const x = (i * 137) % W;
      const y = groundY + 30 + ((i * 71) % 130);
      if (x > canyonLeft - 10 && x < canyonRight + 10 && y < valleyY - 20) continue;
      ctx.fillRect(x, y, 5, 3);
    }
    // Cliff edge highlight.
    ctx.strokeStyle = COLORS.rockLight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY); ctx.lineTo(canyonLeft, groundY);
    ctx.moveTo(canyonRight, groundY); ctx.lineTo(W, groundY);
    ctx.stroke();
    // Grass on the yards.
    ctx.fillStyle = COLORS.yard;
    ctx.fillRect(0, groundY - 6, canyonLeft, 10);
    ctx.fillRect(canyonRight, groundY - 6, W - canyonRight, 10);
    ctx.fillStyle = COLORS.yardDark;
    for (let i = 0; i < 60; i++) {
      const x = (i * 53) % W;
      if (x > canyonLeft - 8 && x < canyonRight + 8) continue;
      ctx.fillRect(x, groundY - 10, 2, 6);
    }
    // Launch ramp: timber wedge at the canyon lip.
    const r = TERRAIN.ramp;
    ctx.fillStyle = '#9c6b34';
    ctx.beginPath();
    ctx.moveTo(r.x0, r.y0); ctx.lineTo(r.x1, r.y1);
    ctx.lineTo(r.x1, r.y0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6b4420';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r.x0, r.y0); ctx.lineTo(r.x1, r.y1); ctx.stroke();
    // Hazard chevrons on the ramp lip.
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.moveTo(r.x1 - 26, r.y1 + 4); ctx.lineTo(r.x1 - 14, r.y1 + 4);
    ctx.lineTo(r.x1 - 20, r.y1 + 14); ctx.closePath(); ctx.fill();
  }

  drawAnchors(ctx) {
    for (const a of ANCHORS) {
      ctx.fillStyle = '#3d556b';
      ctx.beginPath(); ctx.arc(a.x, a.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8d6e2';
      ctx.beginPath(); ctx.arc(a.x, a.y, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d556b';
      ctx.beginPath(); ctx.arc(a.x, a.y, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  drawCrane(ctx) {
    // A tower crane standing left of the yard, its jib reaching over the
    // tower so the wrecking ball hangs above the star shelter.
    ctx.strokeStyle = '#4a4a52';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(60, TERRAIN.groundY); ctx.lineTo(60, 220); ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(60, 220); ctx.lineTo(260, 220); ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(60, 220); ctx.lineTo(20, 260); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(60, 220); ctx.lineTo(100, 260); ctx.stroke();
    ctx.fillStyle = '#e8a13a';
    ctx.fillRect(48, 212, 24, 16);
    ctx.fillStyle = '#22303c';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('CRANE', 36, 202);
  }

  drawParts(ctx, world) {
    const phys = world.physics;
    // Ropes first (behind beams), then beams, then joints and wheels.
    for (const b of phys.beams) {
      if (b.material === 'rope') this.drawBeam(ctx, b);
    }
    for (const b of phys.beams) {
      if (b.material !== 'rope') this.drawBeam(ctx, b);
    }
    // Joints.
    for (const p of phys.particles) {
      if (p.wheel || p.pinned) continue;
      ctx.fillStyle = '#22303c';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c8d6e2';
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    // Wheels (with spokes + motor box).
    for (const p of phys.particles) {
      if (!p.wheel) continue;
      const w = p.wheel;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#2c2c34';
      ctx.beginPath(); ctx.arc(0, 0, w.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#565664';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, w.radius - 2, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(w.angle);
      ctx.strokeStyle = '#c8d6e2';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5);
        ctx.lineTo(Math.cos(a) * (w.radius - 5), Math.sin(a) * (w.radius - 5));
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
      if (w.motor > 0) {
        ctx.fillStyle = '#e0483e';
        ctx.fillRect(p.x - 16, p.y - 34, 32, 12);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MOTOR', p.x, p.y - 25);
        ctx.textAlign = 'left';
      }
    }
    // The star objective.
    if (world.star) {
      const s = world.star.particle;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(Math.sin(world.time * 2) * 0.08);
      ctx.fillStyle = COLORS.star;
      ctx.strokeStyle = '#b8860b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 15 : 6.5;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // The wrecking ball.
    if (world.ball) {
      const b = world.ball;
      ctx.strokeStyle = '#3a3a42';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(b.pivot.x, b.pivot.y);
      ctx.lineTo(b.bob.x, b.bob.y);
      ctx.stroke();
      const g = ctx.createRadialGradient(b.bob.x - 10, b.bob.y - 12, 4, b.bob.x, b.bob.y, 36);
      g.addColorStop(0, '#6a6a76');
      g.addColorStop(1, '#26262e');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.bob.x, b.bob.y, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.arc(b.bob.x - 11, b.bob.y - 13, 8, 0, Math.PI * 2); ctx.fill();
    }
    // The test cart's load: a crate on the chassis.
    if (world.cart) {
      const [c1, c2] = world.cart.body;
      const cx = (c1.x + c2.x) / 2, cy = (c1.y + c2.y) / 2;
      ctx.save();
      ctx.translate(cx, cy - 16);
      ctx.rotate(Math.atan2(c2.y - c1.y, c2.x - c1.x));
      ctx.fillStyle = '#b98a3e';
      ctx.fillRect(-16, -14, 32, 28);
      ctx.strokeStyle = '#6b4420';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -14, 32, 28);
      ctx.beginPath();
      ctx.moveTo(-16, 0); ctx.lineTo(16, 0);
      ctx.moveTo(0, -14); ctx.lineTo(0, 14);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawBeam(ctx, b) {
    const mat = MATERIALS[b.material];
    const dx = b.b.x - b.a.x, dy = b.b.y - b.a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const angle = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(b.a.x, b.a.y);
    ctx.rotate(angle);
    if (b.material === 'rope') {
      ctx.strokeStyle = stressColor(mat, b.strain, mat.breakStrain, mat.buckleStrain);
      ctx.lineWidth = mat.width;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.strokeStyle = mat.grain;
      ctx.lineWidth = 1;
      for (let x = 8; x < len - 4; x += 12) {
        ctx.beginPath(); ctx.moveTo(x, -1.5); ctx.lineTo(x + 4, 1.5); ctx.stroke();
      }
    } else {
      // Timber / steel bar with grain or rivets along its length.
      ctx.fillStyle = stressColor(mat, b.strain, mat.breakStrain, mat.buckleStrain);
      ctx.fillRect(0, -mat.width / 2, len, mat.width);
      ctx.fillStyle = mat.dark;
      ctx.fillRect(0, mat.width / 2 - 1.5, len, 1.5);
      if (b.material === 'wood') {
        ctx.strokeStyle = mat.grain;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(4, -1);
        ctx.bezierCurveTo(len * 0.3, -2.5, len * 0.6, 1, len - 4, -1);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#e8eef4';
        for (let x = 10; x < len - 4; x += 18) {
          ctx.beginPath(); ctx.arc(x, 0, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      }
      // End bolts.
      ctx.fillStyle = '#22303c';
      ctx.beginPath(); ctx.arc(3, 0, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(len - 3, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx, world) {
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawFlag(ctx) {
    const fx = TERRAIN.flagX, fy = TERRAIN.groundY;
    ctx.strokeStyle = '#22303c';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 64); ctx.stroke();
    ctx.fillStyle = COLORS.flag;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 64);
    ctx.lineTo(fx + 44, fy - 52);
    ctx.lineTo(fx, fy - 40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('FINISH', fx - 62, fy - 44);
  }

  drawGhost(ctx, ghost) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = ghost.ok ? '#2f7d4f' : '#d92b1f';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    if (ghost.kind === 'beam') {
      ctx.beginPath();
      ctx.moveTo(ghost.x1, ghost.y1);
      ctx.lineTo(ghost.x2, ghost.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = 'bold 12px sans-serif';
      const len = Math.round(Math.hypot(ghost.x2 - ghost.x1, ghost.y2 - ghost.y1));
      ctx.fillText(`${len}px  $${ghost.cost}`, (ghost.x1 + ghost.x2) / 2 + 10, (ghost.y1 + ghost.y2) / 2 - 8);
    } else {
      ctx.beginPath(); ctx.arc(ghost.x, ghost.y, ghost.r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  drawHud(ctx, world, ui) {
    // Top bar: title, challenge tabs, budget, integrity, timer.
    ctx.fillStyle = COLORS.panel;
    roundRect(ctx, 0, 0, W, 44, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('SPANSMITH', 14, 29);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#bcd2e2';
    ctx.fillText('build it · break it · prove it', 148, 29);
    // Challenge tabs.
    const tabs = ['span', 'tower', 'launch', 'free'];
    let tx = 330;
    for (const id of tabs) {
      const name = { span: 'Span', tower: 'Guard', launch: 'Launch', free: 'Free' }[id];
      const w = ctx.measureText(name).width + 22;
      const active = world.challengeId === id;
      ctx.fillStyle = active ? '#e8a13a' : 'rgba(255,255,255,0.12)';
      roundRect(ctx, tx, 8, w, 28, 6);
      ctx.fill();
      ctx.fillStyle = active ? '#22303c' : '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(name, tx + 11, 27);
      tx += w + 8;
    }
    // Budget / integrity / timer, right side.
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#fff';
    const rem = world.remaining();
    const budgetText = rem === null ? 'Budget ∞' : `Budget $${rem}`;
    ctx.fillText(budgetText, 880, 28);
    ctx.fillStyle = world.integrity() > 80 ? '#8fd694' : world.integrity() > 50 ? '#e8a13a' : '#e05a4e';
    ctx.fillText(`Integrity ${world.integrity()}%`, 1010, 28);
    ctx.fillStyle = '#bcd2e2';
    ctx.fillText(world.mode === 'run' ? `▶ ${world.time.toFixed(1)}s` : '❚❚ build', 1170, 28);
    // Challenge blurb under the bar.
    ctx.fillStyle = 'rgba(20,32,44,0.55)';
    roundRect(ctx, 14, 52, 430, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText(world.challenge().blurb, 24, 70);
    // Run / reset buttons, top right under the bar.
    const runLabel = world.mode === 'run' ? '■ STOP' : '▶ RUN  [Space]';
    ctx.fillStyle = world.mode === 'run' ? '#d92b1f' : '#2f7d4f';
    roundRect(ctx, W - 250, 52, 110, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(runLabel, W - 238, 72);
    ctx.fillStyle = '#3d556b';
    roundRect(ctx, W - 128, 52, 114, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText('↺ RESET  [R]', W - 118, 72);
    // Bottom toolbar.
    const barY = H - 64;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, barY, W, 64);
    ctx.fillStyle = COLORS.panelEdge;
    ctx.fillRect(0, barY, W, 2);
    let bx = 14;
    for (const tool of TOOLS) {
      const active = ui.tool === tool.id;
      const w = 118;
      ctx.fillStyle = active ? '#e8a13a' : 'rgba(255,255,255,0.10)';
      roundRect(ctx, bx, barY + 10, w, 44, 7);
      ctx.fill();
      ctx.fillStyle = active ? '#22303c' : '#fff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(`${tool.key} ${tool.label}`, bx + 10, barY + 28);
      ctx.font = '11px sans-serif';
      ctx.fillStyle = active ? '#4a3a1a' : '#bcd2e2';
      const cost = tool.id === 'beam' ? '$/len' : tool.id === 'steel' ? '$/len' : tool.id === 'rope' ? '$/len'
        : tool.id === 'wheel' ? '$60' : tool.id === 'motor' ? '$80' : 'free';
      ctx.fillText(cost, bx + 10, barY + 44);
      bx += w + 8;
    }
    // (No hint line: the toolbar buttons carry their hotkeys, and the HUD
    // carries RUN [Space] / RESET [R]; the ghost preview teaches dragging.)
    // Message banner.
    if (world.message && world.time < world.messageUntil) {
      const text = world.message;
      ctx.font = 'bold 15px sans-serif';
      const w = ctx.measureText(text).width + 32;
      ctx.fillStyle = world.won ? '#2f7d4f' : 'rgba(20,32,44,0.85)';
      roundRect(ctx, (W - w) / 2, 96, w, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(text, (W - w) / 2 + 16, 120);
    }
    // Win banner.
    if (world.won) {
      ctx.fillStyle = 'rgba(20,32,44,0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffd94a';
      ctx.font = 'bold 54px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ CHALLENGE CLEAR ★', W / 2, H / 2 - 20);
      ctx.fillStyle = '#fff';
      ctx.font = '20px sans-serif';
      ctx.fillText(world.message, W / 2, H / 2 + 20);
      ctx.font = '15px sans-serif';
      ctx.fillText(`Finished in ${world.wonAt.toFixed(1)}s — press R to build again`, W / 2, H / 2 + 52);
      ctx.textAlign = 'left';
    }
  }
}
