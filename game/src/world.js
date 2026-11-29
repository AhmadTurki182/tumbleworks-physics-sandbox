// Tumbleworks world: the bodies, the tools, the tower challenge and the
// demo scene the game opens with. Everything the renderer draws lives here.
import {
  FIELD, GROUND_Y, GRAVITY, MAX_BODIES, MAX_PARTICLES, STEP, TOOLBAR_HEIGHT,
  TOOL_BALL, TOOL_BOX, TOOL_BOMB, TOOL_ERASE, TOOL_GRAB, TOOL_PLANK,
  TOOL_SAND, TOOL_WATER, TOWER_LINE_Y,
} from './config.js';
import { makeBox, makeCircle, makeStaticBox, stepPhysics } from './physics.js';
import { pick, randRange } from './random.js';

export const EVENT_OVER = 1;

const BALL_COLORS = ['#e8b64c', '#e26d5a', '#7fb2e5', '#7fd08a', '#c084fc', '#f2f2f2'];
const BOX_COLORS = ['#7fb2e5', '#e8b64c', '#7fd08a', '#e26d5a', '#c084fc'];
const PLANK_COLORS = ['#c98f5a', '#a9764f', '#d9a86c'];

let nextId = 1;

export function createWorld(rng) {
  const state = {
    rng,
    bodies: [],
    particles: [],
    tool: TOOL_BALL,
    paused: false,
    gravitySign: 1,
    wind: 0,
    time: 0,
    spawned: 0,
    knocked: 0,
    explosions: 0,
    towerCm: 0,
    bestTowerCm: 0,
    towerDone: false,
    message: '',
    messageAt: 0,
    flash: 0,
    grabbed: null,
    mouse: { x: FIELD.width / 2, y: 300, down: false },
    stats: { steps: 0 },
  };

  function addBody(body) {
    body.id = nextId;
    nextId += 1;
    state.bodies.push(body);
    state.spawned += 1;
    return body;
  }

  function addParticle(body) {
    body.id = nextId;
    nextId += 1;
    state.particles.push(body);
    return body;
  }

  function buildRoom() {
    state.bodies.length = 0;
    state.particles.length = 0;
    // Ground slab and two side ledges, static.
    addBody(makeStaticBox(FIELD.width / 2, GROUND_Y + 26, FIELD.width, 52, { color: '#2b3040' }));
    addBody(makeStaticBox(120, 560, 180, 18, { color: '#2b3040' }));
    addBody(makeStaticBox(FIELD.width - 120, 560, 180, 18, { color: '#2b3040' }));
    addBody(makeStaticBox(FIELD.width / 2, 420, 200, 16, { color: '#2b3040' }));
  }

  function buildDemo() {
    buildRoom();
    // A starter tower of boxes on the ground, centre-left.
    const baseX = 480;
    for (let row = 0; row < 4; row += 1) {
      const count = 4 - row;
      for (let i = 0; i < count; i += 1) {
        const w = 54;
        const x = baseX + (i - (count - 1) / 2) * (w + 2);
        const y = GROUND_Y - 27 - row * 56;
        addBody(makeBox(x, y, w, 54, { color: pick(rng, BOX_COLORS), angle: (rng() - 0.5) * 0.04 }));
      }
    }
    // A plank ramp and a few balls waiting above it.
    addBody(makeBox(830, 470, 190, 16, { kind: 'plank', color: pick(rng, PLANK_COLORS), angle: -0.42 }));
    addBody(makeCircle(700, 300, 22, { color: pick(rng, BALL_COLORS) }));
    addBody(makeCircle(760, 240, 18, { color: pick(rng, BALL_COLORS) }));
    addBody(makeCircle(880, 200, 26, { color: pick(rng, BALL_COLORS) }));
    // A sand pile in the corner.
    for (let i = 0; i < 40; i += 1) {
      addParticle(makeCircle(1120 + (rng() - 0.5) * 90, GROUND_Y - 6 - Math.floor(i / 10) * 9, 4.5, {
        kind: 'sand', particle: true, color: '#d9b36c', restitution: 0.05, friction: 0.9, density: 1.4,
      }));
    }
  }

  function countBodies() {
    return state.bodies.filter((b) => !b.static).length + state.particles.length;
  }

  function spawnAt(tool, x, y) {
    if (countBodies() >= MAX_BODIES + MAX_PARTICLES) {
      showMessage('Sandbox full — erase something first');
      return;
    }
    if (tool === TOOL_BALL) {
      const r = randRange(rng, 14, 30);
      addBody(makeCircle(x, y, r, { color: pick(rng, BALL_COLORS) }));
    } else if (tool === TOOL_BOX) {
      const w = 44 + rng() * 26;
      addBody(makeBox(x, y, w, w * (0.8 + rng() * 0.4), { color: pick(rng, BOX_COLORS) }));
    } else if (tool === TOOL_PLANK) {
      addBody(makeBox(x, y, 150 + rng() * 60, 14, {
        kind: 'plank', color: pick(rng, PLANK_COLORS), angle: (rng() - 0.5) * 0.7,
      }));
    } else if (tool === TOOL_SAND || tool === TOOL_WATER) {
      const isSand = tool === TOOL_SAND;
      for (let i = 0; i < 7; i += 1) {
        if (state.particles.length >= MAX_PARTICLES) break;
        addParticle(makeCircle(x + (rng() - 0.5) * 26, y + (rng() - 0.5) * 10, isSand ? 4.5 : 5, {
          kind: isSand ? 'sand' : 'water',
          particle: true,
          color: isSand ? '#d9b36c' : '#5aa9e6',
          restitution: isSand ? 0.05 : 0.2,
          friction: isSand ? 0.9 : 0.05,
          density: isSand ? 1.4 : 0.9,
        }));
      }
    } else if (tool === TOOL_BOMB) {
      explode(x, y);
    }
  }

  function explode(x, y) {
    state.explosions += 1;
    state.flash = 1;
    const radius = 260;
    for (const b of [...state.bodies, ...state.particles]) {
      if (b.static) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius || dist < 1) continue;
      const force = (1 - dist / radius) * 1500;
      b.vx += (dx / dist) * force;
      b.vy += (dy / dist) * force - 260;
      b.va += (rng() - 0.5) * 6;
    }
    showMessage('Boom!');
  }

  function eraseAt(x, y) {
    const lists = [state.bodies, state.particles];
    for (const list of lists) {
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const b = list[i];
        if (b.static) continue;
        const dx = b.x - x;
        const dy = b.y - y;
        if (dx * dx + dy * dy < (b.r + 34) * (b.r + 34)) list.splice(i, 1);
      }
    }
  }

  function pickBodyAt(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const b of [...state.bodies, ...state.particles]) {
      if (b.static) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < b.r + 14 && d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    return best;
  }

  function showMessage(text) {
    state.message = text;
    state.messageAt = state.time;
  }

  /** Highest non-static box top, in cm above the ground (10 px = 1 cm). */
  function measureTower() {
    let top = GROUND_Y;
    for (const b of state.bodies) {
      if (b.static || b.shape !== 'box' || b.kind !== 'box') continue;
      const boxTop = b.y - b.h / 2 - Math.abs(Math.sin(b.angle)) * b.w * 0.3;
      if (boxTop < top) top = boxTop;
    }
    state.towerCm = Math.max(0, Math.round((GROUND_Y - top) / 10));
    if (state.towerCm > state.bestTowerCm) state.bestTowerCm = state.towerCm;
    if (!state.towerDone && top < TOWER_LINE_Y) {
      state.towerDone = true;
      showMessage('Tower goal reached! Stack even higher!');
    }
  }

  function step(dt) {
    state.time += dt;
    state.stats.steps += 1;
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 3);
    if (state.paused) return [];
    const events = [];
    const gravity = GRAVITY * state.gravitySign;
    const all = [...state.bodies, ...state.particles];
    stepPhysics(all, dt, gravity, { width: FIELD.width, top: TOOLBAR_HEIGHT, ground: GROUND_Y }, events);
    // Wind pushes light particles sideways.
    if (state.wind !== 0) {
      for (const p of state.particles) p.vx += state.wind * dt * 60;
    }
    // Grabbed body follows the mouse on a spring.
    if (state.grabbed) {
      const g = state.grabbed;
      g.vx += (state.mouse.x - g.x) * 22 * dt * 10;
      g.vy += (state.mouse.y - g.y) * 22 * dt * 10;
      g.vx *= 0.86;
      g.vy *= 0.86;
    }
    measureTower();
    if (state.message && state.time - state.messageAt > 3) state.message = '';
    return events;
  }

  function reset() {
    nextId = 1;
    state.time = 0;
    state.spawned = 0;
    state.knocked = 0;
    state.explosions = 0;
    state.towerCm = 0;
    state.bestTowerCm = 0;
    state.towerDone = false;
    state.message = '';
    state.grabbed = null;
    state.paused = false;
    state.gravitySign = 1;
    state.wind = 0;
    buildDemo();
  }

  function clearDynamic() {
    state.bodies = state.bodies.filter((b) => b.static);
    state.particles.length = 0;
    state.grabbed = null;
    state.towerCm = 0;
    state.towerDone = false;
    showMessage('Cleared — build something new');
  }

  reset();
  return {
    state, reset, step, spawnAt, eraseAt, pickBodyAt, explode,
    clearDynamic, buildDemo, buildRoom, showMessage,
  };
}
