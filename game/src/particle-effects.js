// particle-effects.js — dust motes in the lantern light, embers, pickup
// sparkles, rubble from a broken wall, wraith smoke. One pooled array,
// additive drawing, capped so a busy depth never slows the frame.

const MAX_PARTICLES = 420;

export function createParticles() {
  return [];
}

export function spawnBurst(particles, x, y, count, opts = {}) {
  const {
    color = '#ffd166', speed = 90, life = 0.7, size = 3,
    gravity = 0, drag = 2.2, spread = Math.PI * 2, angle = 0, rise = 0,
  } = opts;
  for (let i = 0; i < count; i++) {
    if (particles.length >= MAX_PARTICLES) particles.shift();
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed * (0.3 + Math.random() * 0.9);
    particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - rise,
      t: 0, life: life * (0.6 + Math.random() * 0.8),
      size: size * (0.6 + Math.random() * 0.9),
      color, gravity, drag,
    });
  }
}

/** Ambient dust drifting inside the lantern radius. */
export function spawnDust(particles, cx, cy, radius) {
  if (particles.length >= MAX_PARTICLES || Math.random() > 0.5) return;
  const a = Math.random() * Math.PI * 2;
  const r = Math.sqrt(Math.random()) * radius;
  particles.push({
    x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r,
    vx: (Math.random() - 0.5) * 12, vy: -6 - Math.random() * 10,
    t: 0, life: 1.6 + Math.random() * 1.6, size: 1.4,
    color: '#ffe9b8', gravity: 0, drag: 0.4,
  });
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.t += dt;
    if (p.t >= p.life) { particles.splice(i, 1); continue; }
    const damp = Math.max(0, 1 - p.drag * dt);
    p.vx *= damp;
    p.vy = p.vy * damp + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

export function drawParticles(ctx, particles, camX, camY) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    const fade = 1 - p.t / p.life;
    ctx.globalAlpha = Math.min(1, fade * 1.4) * 0.85;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camX, p.y - camY, p.size * (0.5 + fade * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
