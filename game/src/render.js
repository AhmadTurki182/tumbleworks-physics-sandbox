// Tumbleworks renderer: paints the world, the toolbar and the HUD on one
// 2D canvas. All UI is drawn in-canvas so screenshots show the whole game.
import {
  FIELD, GAME_TITLE, GROUND_Y, TOOLBAR_HEIGHT, TOOLS, TOOL_LABELS, TOOL_KEYS,
  TOWER_LINE_Y,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

const TOOLBAR_BUTTONS = [];
{
  let x = 12;
  for (const tool of TOOLS) {
    TOOLBAR_BUTTONS.push({ tool, x, y: 10, w: 86, h: 44 });
    x += 92;
  }
}
const BUTTONS = {
  pause: { x: FIELD.width - 330, y: 10, w: 76, h: 44, label: 'Pause' },
  wind: { x: FIELD.width - 246, y: 10, w: 76, h: 44, label: 'Wind' },
  flip: { x: FIELD.width - 162, y: 10, w: 76, h: 44, label: 'Flip G' },
  clear: { x: FIELD.width - 78, y: 10, w: 66, h: 44, label: 'Clear' },
};

export function toolbarHit(x, y) {
  for (const b of TOOLBAR_BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { kind: 'tool', tool: b.tool };
  }
  for (const [name, b] of Object.entries(BUTTONS)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return { kind: 'button', name };
  }
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#1b1e2a');
    grad.addColorStop(1, '#10121a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Faint workshop grid.
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= FIELD.width; x += 40) {
      ctx.moveTo(x, TOOLBAR_HEIGHT);
      ctx.lineTo(x, FIELD.height);
    }
    for (let y = TOOLBAR_HEIGHT; y <= FIELD.height; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
    }
    ctx.stroke();
    // Tower goal line.
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(127,208,138,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(60, TOWER_LINE_Y);
    ctx.lineTo(FIELD.width - 60, TOWER_LINE_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(127,208,138,0.9)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TOWER GOAL — stack boxes above this line', 70, TOWER_LINE_Y - 8);
  }

  function drawBody(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle || 0);
    if (b.shape === 'circle') {
      const grad = ctx.createRadialGradient(-b.r * 0.35, -b.r * 0.35, b.r * 0.1, 0, 0, b.r);
      grad.addColorStop(0, lighten(b.color));
      grad.addColorStop(1, b.color);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (!b.particle) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(b.r * 0.7, 0);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = b.color;
      roundRect(-b.w / 2, -b.h / 2, b.w, b.h, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.moveTo(-b.w / 2 + 5, -b.h / 2 + 4);
      ctx.lineTo(b.w / 2 - 5, -b.h / 2 + 4);
      ctx.stroke();
      if (b.kind === 'plank') {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.moveTo(-b.w / 2 + 6, 0);
        ctx.lineTo(b.w / 2 - 6, 0);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function lighten(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.min(255, ((n >> 16) & 255) + 70);
    const g = Math.min(255, ((n >> 8) & 255) + 70);
    const b = Math.min(255, (n & 255) + 70);
    return `rgb(${r},${g},${b})`;
  }

  function drawToolbar(state, screen) {
    ctx.fillStyle = '#20242f';
    ctx.fillRect(0, 0, FIELD.width, TOOLBAR_HEIGHT);
    ctx.fillStyle = '#31364a';
    ctx.fillRect(0, TOOLBAR_HEIGHT - 2, FIELD.width, 2);
    ctx.fillStyle = '#f2f2f2';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    for (const b of TOOLBAR_BUTTONS) {
      const active = state.tool === b.tool;
      ctx.fillStyle = active ? '#e8b64c' : '#2b3040';
      roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = active ? '#f2d492' : '#3d435c';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = active ? '#14161d' : '#dfe3ee';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(TOOL_LABELS[b.tool], b.x + b.w / 2, b.y + 20);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = active ? '#3a3a3a' : '#8a90a5';
      ctx.fillText(`[${TOOL_KEYS[b.tool]}]`, b.x + b.w / 2, b.y + 36);
    }
    for (const [name, b] of Object.entries(BUTTONS)) {
      const on = (name === 'pause' && state.paused) || (name === 'wind' && state.wind !== 0) || (name === 'flip' && state.gravitySign < 0);
      ctx.fillStyle = on ? '#7fd08a' : '#2b3040';
      roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = '#3d435c';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = on ? '#14161d' : '#dfe3ee';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 28);
    }
    // HUD line under the toolbar.
    const dynamic = state.bodies.filter((x) => !x.static).length + state.particles.length;
    ctx.fillStyle = '#c9cedd';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const hud = `Objects: ${dynamic}   Spawned: ${state.spawned}   Booms: ${state.explosions}   Tower: ${state.towerCm} cm (best ${state.bestTowerCm} cm)`;
    ctx.fillText(hud, 14, TOOLBAR_HEIGHT + 22);
    ctx.textAlign = 'right';
    ctx.fillText('G flip  •  Space pause  •  C clear  •  R reset', FIELD.width - 14, TOOLBAR_HEIGHT + 22);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(20,22,29,0.55)';
      ctx.fillRect(0, TOOLBAR_HEIGHT, FIELD.width, FIELD.height - TOOLBAR_HEIGHT);
      ctx.fillStyle = '#f2f2f2';
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Press Space or the Pause button to resume', FIELD.width / 2, FIELD.height / 2 + 26);
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(16,18,26,0.72)';
    ctx.fillRect(0, TOOLBAR_HEIGHT, FIELD.width, FIELD.height - TOOLBAR_HEIGHT);
    ctx.fillStyle = '#f2f2f2';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(GAME_TITLE.toUpperCase(), FIELD.width / 2, 250);
    ctx.fillStyle = '#e8b64c';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('a physics sandbox — build it, drop it, blow it up', FIELD.width / 2, 292);
    ctx.fillStyle = '#c9cedd';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Pick a tool, click and drag to build. Stack boxes past the green goal line.', FIELD.width / 2, 340);
    ctx.fillText('Pour sand and water, grab anything, flip gravity, and mind the bombs.', FIELD.width / 2, 366);
    ctx.fillStyle = '#e8b64c';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Click anywhere to start playing', FIELD.width / 2, 430);
  }

  function drawMessage(state) {
    if (!state.message) return;
    ctx.fillStyle = '#14161d';
    const w = ctx.measureText(state.message).width + 36;
    roundRect(FIELD.width / 2 - w / 2, 108, w, 40, 10);
    ctx.fillStyle = 'rgba(20,22,29,0.88)';
    ctx.fill();
    ctx.fillStyle = '#f2d492';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, FIELD.width / 2, 134);
  }

  function draw(state, screen) {
    resize();
    drawBackground();
    for (const b of state.bodies) drawBody(b);
    for (const p of state.particles) drawBody(p);
    // Grab highlight.
    if (state.grabbed) {
      ctx.strokeStyle = '#e8b64c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.grabbed.x, state.grabbed.y, state.grabbed.r + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(state.grabbed.x, state.grabbed.y);
      ctx.lineTo(state.mouse.x, state.mouse.y);
      ctx.stroke();
    }
    // Mouse cursor ring for the active spawn tool.
    if (screen === SCREEN_PLAY && !state.paused) {
      ctx.strokeStyle = 'rgba(232,182,76,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(state.mouse.x, state.mouse.y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255,240,200,${state.flash * 0.45})`;
      ctx.fillRect(0, TOOLBAR_HEIGHT, FIELD.width, FIELD.height - TOOLBAR_HEIGHT);
    }
    drawToolbar(state, screen);
    drawMessage(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    if (state.towerDone) {
      ctx.fillStyle = '#7fd08a';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TOWER GOAL REACHED — keep building!', FIELD.width / 2, TOOLBAR_HEIGHT + 48);
    }
  }

  return { draw, resize, toolbarHit };
}
