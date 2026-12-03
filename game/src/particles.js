// Sunset Ridge Grand Prix — particles.
// One clear job: the small things that sell speed and contact — tyre
// smoke when a car drifts, sparks when it scrapes the edge, dust when it
// runs wide onto the grass. No gameplay lives here, only feedback.

export class Particles {
  constructor() {
    this.list = [];
  }

  spawnSmoke(x, y, vx, vy) {
    if (this.list.length > 320) return;
    this.list.push({
      kind: 'smoke',
      x, y,
      vx: vx + (Math.random() - 0.5) * 30,
      vy: vy + (Math.random() - 0.5) * 30,
      life: 0,
      maxLife: 0.7 + Math.random() * 0.4,
      size: 7 + Math.random() * 8,
    });
  }

  spawnSparks(x, y, nx, ny) {
    if (this.list.length > 320) return;
    for (let i = 0; i < 3; i++) {
      this.list.push({
        kind: 'spark',
        x, y,
        vx: nx * (120 + Math.random() * 160) + (Math.random() - 0.5) * 120,
        vy: ny * (120 + Math.random() * 160) + (Math.random() - 0.5) * 120,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.25,
        size: 2 + Math.random() * 2,
      });
    }
  }

  spawnDust(x, y) {
    if (this.list.length > 320) return;
    this.list.push({
      kind: 'dust',
      x, y,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40,
      life: 0,
      maxLife: 0.5 + Math.random() * 0.3,
      size: 5 + Math.random() * 6,
    });
  }

  update(dt) {
    for (const p of this.list) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke' || p.kind === 'dust') {
        p.size += 26 * dt;
        p.vx *= 1 - 2 * dt;
        p.vy *= 1 - 2 * dt;
      }
    }
    this.list = this.list.filter((p) => p.life < p.maxLife);
  }

  draw(ctx) {
    for (const p of this.list) {
      const fade = 1 - p.life / p.maxLife;
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(225,225,230,${0.5 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'dust') {
        ctx.fillStyle = `rgba(190,170,120,${0.45 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,200,60,${fade})`;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
  }
}
