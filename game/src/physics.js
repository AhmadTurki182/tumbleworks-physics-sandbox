// Tumbleworks physics: a small rigid-body engine for circles and boxes.
// No library: gravity, impulse collisions (SAT for box-box, closest-point
// for circle-box), positional correction, friction and a mouse spring.
// Bodies are plain objects so the world can snapshot and replay them.

export function makeCircle(x, y, r, opts = {}) {
  const density = opts.density ?? 1;
  const mass = Math.PI * r * r * density * 0.001;
  return {
    shape: 'circle', kind: opts.kind ?? 'ball',
    x, y, vx: 0, vy: 0, angle: 0, va: 0,
    r, w: r * 2, h: r * 2, mass, invMass: mass > 0 ? 1 / mass : 0,
    restitution: opts.restitution ?? 0.35, friction: opts.friction ?? 0.4,
    static: false, particle: !!opts.particle, color: opts.color ?? '#e8b64c',
    id: 0,
  };
}

export function makeBox(x, y, w, h, opts = {}) {
  const density = opts.density ?? 1;
  const mass = w * h * density * 0.001;
  return {
    shape: 'box', kind: opts.kind ?? 'box',
    x, y, vx: 0, vy: 0, angle: opts.angle ?? 0, va: 0,
    r: Math.hypot(w, h) / 2, w, h, mass, invMass: mass > 0 ? 1 / mass : 0,
    restitution: opts.restitution ?? 0.1, friction: opts.friction ?? 0.6,
    static: false, particle: false, color: opts.color ?? '#7fb2e5',
    id: 0,
  };
}

export function makeStaticBox(x, y, w, h, opts = {}) {
  const body = makeBox(x, y, w, h, opts);
  body.static = true;
  body.invMass = 0;
  body.mass = Infinity;
  return body;
}

/** Corners of a box in world space, clockwise from top-left. */
function boxCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
  return pts.map(([px, py]) => [b.x + px * c - py * s, b.y + px * s + py * c]);
}

function project(corners, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const [x, y] of corners) {
    const d = x * ax + y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

/**
 * SAT test between two boxes. Returns the minimum-translation vector
 * {nx, ny, depth} pushing `a` out of `b`, or null when separated.
 */
function boxBox(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const angle of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push([Math.cos(angle), Math.sin(angle)]);
  }
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const [ax, ay] of axes) {
    const [minA, maxA] = project(ca, ax, ay);
    const [minB, maxB] = project(cb, ax, ay);
    const overlap = Math.min(maxA, maxB) - Math.max(minA, minB);
    if (overlap <= 0) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = [ax, ay];
    }
  }
  // Face the axis from b toward a.
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  if (bestAxis[0] * dx + bestAxis[1] * dy < 0) {
    bestAxis = [-bestAxis[0], -bestAxis[1]];
  }
  return { nx: bestAxis[0], ny: bestAxis[1], depth: bestDepth };
}

/** Circle vs box: closest point on the box to the circle centre. */
function circleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.w / 2, Math.min(box.w / 2, lx));
  const cy = Math.max(-box.h / 2, Math.min(box.h / 2, ly));
  const inside = lx === cx && ly === cy;
  let nx;
  let ny;
  let depth;
  if (inside) {
    // Centre inside the box: push out along the shallowest axis.
    const pushX = box.w / 2 - Math.abs(lx);
    const pushY = box.h / 2 - Math.abs(ly);
    const la = Math.cos(box.angle);
    const lb = Math.sin(box.angle);
    if (pushX < pushY) {
      const sign = lx >= 0 ? 1 : -1;
      nx = la * sign;
      ny = lb * sign;
      depth = pushX + circle.r;
    } else {
      const sign = ly >= 0 ? 1 : -1;
      nx = -lb * sign;
      ny = la * sign;
      depth = pushY + circle.r;
    }
  } else {
    const wx = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
    const wy = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
    let ddx = circle.x - wx;
    let ddy = circle.y - wy;
    const dist = Math.hypot(ddx, ddy);
    if (dist >= circle.r) return null;
    if (dist < 0.0001) {
      nx = 0;
      ny = -1;
    } else {
      nx = ddx / dist;
      ny = ddy / dist;
    }
    depth = circle.r - dist;
  }
  return { nx, ny, depth };
}

function circleCircle(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min || dist < 0.0001) return dist < 0.0001 ? { nx: 1, ny: 0, depth: min } : null;
  return { nx: dx / dist, ny: dy / dist, depth: min - dist };
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return circleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') return circleBox(a, b);
  if (a.shape === 'box' && b.shape === 'circle') {
    const hit = circleBox(b, a);
    return hit ? { nx: -hit.nx, ny: -hit.ny, depth: hit.depth } : null;
  }
  return boxBox(a, b);
}

/** Resolve one contact with an impulse plus friction and positional split. */
function resolveContact(a, b, hit, events) {
  const inv = a.invMass + b.invMass;
  if (inv === 0) return;
  const { nx, ny, depth } = hit;
  // Positional correction, split by inverse mass.
  const percent = 0.8;
  const slop = 0.5;
  const correction = (Math.max(depth - slop, 0) / inv) * percent;
  a.x += nx * correction * a.invMass;
  a.y += ny * correction * a.invMass;
  b.x -= nx * correction * b.invMass;
  b.y -= ny * correction * b.invMass;

  const rvx = a.vx - b.vx;
  const rvy = a.vy - b.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const restitution = Math.min(a.restitution, b.restitution);
    const impulse = (-(1 + restitution) * vn) / inv;
    a.vx += nx * impulse * a.invMass;
    a.vy += ny * impulse * a.invMass;
    b.vx -= nx * impulse * b.invMass;
    b.vy -= ny * impulse * b.invMass;
    if (events && -vn > 260) events.push({ a, b, speed: -vn });
    // Friction along the tangent.
    const tx = -ny;
    const ty = nx;
    const vt = rvx * tx + rvy * ty;
    const mu = Math.sqrt(a.friction * b.friction);
    const jt = Math.max(-mu * impulse, Math.min(mu * impulse, -vt / inv));
    a.vx += tx * jt * a.invMass;
    a.vy += ty * jt * a.invMass;
    b.vx -= tx * jt * b.invMass;
    b.vy -= ty * jt * b.invMass;
  }
}

/**
 * Advance all bodies by dt seconds. `gravity` is signed (flip with G).
 * `events` collects hard impacts for sound and effects.
 */
export function stepPhysics(bodies, dt, gravity, bounds, events) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s += 1) {
    for (const b of bodies) {
      if (b.static) continue;
      b.vy += gravity * h;
      b.vx *= 0.999;
      b.vy *= 0.999;
      b.va *= 0.995;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.va * h;
      // Walls and floor/ceiling.
      if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.4; }
      if (b.x + b.r > bounds.width) { b.x = bounds.width - b.r; b.vx = -Math.abs(b.vx) * 0.4; }
      if (b.y - b.r < bounds.top) { b.y = bounds.top + b.r; b.vy = Math.abs(b.vy) * 0.4; }
      if (b.y + b.r > bounds.ground) {
        b.y = bounds.ground - b.r;
        b.vy = -Math.abs(b.vy) * b.restitution;
        if (Math.abs(b.vy) < 12) b.vy = 0;
        b.vx *= 0.92;
        b.va *= 0.9;
      }
    }
    // Pairwise contacts, two solver passes for stabler stacks.
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < bodies.length; i += 1) {
        const a = bodies[i];
        for (let j = i + 1; j < bodies.length; j += 1) {
          const b = bodies[j];
          if (a.static && b.static) continue;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const rr = a.r + b.r;
          if (dx * dx + dy * dy > rr * rr) continue;
          const hit = collide(a, b);
          if (hit) resolveContact(a, b, hit, pass === 0 ? events : null);
        }
      }
    }
  }
  // Put near-still bodies to rest so stacks stop jittering.
  for (const b of bodies) {
    if (b.static) continue;
    if (Math.abs(b.vx) < 3 && Math.abs(b.vy) < 3 && Math.abs(b.va) < 0.05) {
      b.vx = 0;
      b.vy = 0;
      b.va = 0;
    }
  }
}
