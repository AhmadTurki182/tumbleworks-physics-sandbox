// Tumbleworks input: mouse and keyboard. The canvas scales the logical
// field to the window, so pointer positions are converted back to field
// coordinates before anything uses them.
import { FIELD, TOOLBAR_HEIGHT, TOOLS, TOOL_BOMB, TOOL_ERASE, TOOL_GRAB, TOOL_SAND, TOOL_WATER } from './config.js';
import { toolbarHit } from './render.js';

const NUMBER_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8'];

export function createInput(canvas, world, hooks) {
  const state = world.state;
  let spawnTimer = 0;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function pointerDown(event) {
    const p = toField(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    state.mouse.down = true;
    hooks.onFirstGesture();
    if (hooks.screen() === 'title') {
      hooks.startGame();
      return;
    }
    if (p.y < TOOLBAR_HEIGHT) {
      const hit = toolbarHit(p.x, p.y);
      if (hit) {
        if (hit.kind === 'tool') state.tool = hit.tool;
        else hooks.onToolbarButton(hit.name);
      }
      return;
    }
    if (state.tool === TOOL_GRAB) {
      state.grabbed = world.pickBodyAt(p.x, p.y);
      return;
    }
    if (state.tool === TOOL_ERASE) {
      world.eraseAt(p.x, p.y);
      return;
    }
    world.spawnAt(state.tool, p.x, p.y);
    spawnTimer = 0;
  }

  function pointerMove(event) {
    const p = toField(event);
    state.mouse.x = p.x;
    state.mouse.y = p.y;
    if (!state.mouse.down) return;
    if (hooks.screen() !== 'play' || state.paused) return;
    if (p.y < TOOLBAR_HEIGHT) return;
    if (state.tool === TOOL_ERASE) {
      world.eraseAt(p.x, p.y);
    } else if (state.tool === TOOL_SAND || state.tool === TOOL_WATER) {
      spawnTimer -= 1;
      if (spawnTimer <= 0) {
        world.spawnAt(state.tool, p.x, p.y);
        spawnTimer = 2;
      }
    } else if (state.tool === TOOL_GRAB) {
      // The grabbed body follows the mouse in world.step.
    } else if (state.tool !== TOOL_BOMB) {
      spawnTimer -= 1;
      if (spawnTimer <= 0) {
        world.spawnAt(state.tool, p.x, p.y);
        spawnTimer = 10;
      }
    }
  }

  function pointerUp() {
    state.mouse.down = false;
    state.grabbed = null;
  }

  function keyDown(event) {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      hooks.onToolbarButton('pause');
      return;
    }
    if (key === 'c') {
      world.clearDynamic();
      return;
    }
    if (key === 'r') {
      world.reset();
      hooks.startGame();
      return;
    }
    if (key === 'g') {
      hooks.onToolbarButton('flip');
      return;
    }
    if (key === 'w') {
      hooks.onToolbarButton('wind');
      return;
    }
    const toolIndex = NUMBER_KEYS.indexOf(key);
    if (toolIndex >= 0 && toolIndex < TOOLS.length) {
      state.tool = TOOLS[toolIndex];
    }
  }

  canvas.addEventListener('pointerdown', pointerDown);
  window.addEventListener('pointermove', pointerMove);
  window.addEventListener('pointerup', pointerUp);
  window.addEventListener('keydown', keyDown);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}
