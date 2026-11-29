// Screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, driven by a
// scripted sequence of spawns, so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { STEP, TOOL_BALL, TOOL_BOMB, TOOL_BOX, TOOL_PLANK, TOOL_SAND, TOOL_WATER } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 9;
const END_SECONDS = 16;

/** Run the world forward `seconds`, calling `script(t)` each step. */
function runFor(world, seconds, script) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (script) script(i * STEP, i);
    world.step(STEP);
  }
}

/** True once every `interval` steps, so pours stay sparse, not a flood. */
function every(stepIndex, interval) {
  return stepIndex % interval === 0;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over a settled demo scene.
 * play: mid-chaos — a bomb has just gone off beside the tower, sand pouring.
 * end: a tall tower standing with a sand pile and a water pool, goal reached.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    runFor(world, START_SECONDS, null);
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    runFor(world, 2, null);
    let bombed = false;
    runFor(world, PLAY_SECONDS, (t, i) => {
      if (t > 1.2 && !bombed) {
        bombed = true;
        world.spawnAt(TOOL_BOMB, 480, 480);
      }
      if (t > 2 && t < 5 && every(i, 3)) world.spawnAt(TOOL_SAND, 1000, 180);
      if (t > 3 && t < 4.5 && every(i, 3)) world.spawnAt(TOOL_WATER, 220, 160);
      if (t > 5 && t < 6 && every(i, 6)) world.spawnAt(TOOL_BALL, 300 + (i % 3) * 420, 120);
    });
    return { screen: SCREEN_PLAY };
  }
  // end: carefully stack extra boxes on the demo tower, then let it settle.
  const baseX = 480;
  const extra = [
    [baseX - 28, 5], [baseX + 28, 5], [baseX, 6],
    [baseX - 14, 7], [baseX + 14, 7], [baseX, 8],
  ];
  let placed = 0;
  let planks = 0;
  runFor(world, END_SECONDS, (t, i) => {
    if (placed < extra.length && t > placed * 0.9 + 0.5) {
      const [x, row] = extra[placed];
      // Drop the box gently from above its resting row.
      const y = 668 - 27 - row * 56 - 120;
      world.spawnAt(TOOL_BOX, x, y);
      placed += 1;
    }
    if (t > 6 && t < 9 && every(i, 4)) world.spawnAt(TOOL_SAND, 1120, 200);
    if (t > 10 && t < 12 && every(i, 4)) world.spawnAt(TOOL_WATER, 180, 180);
    if (planks < 3 && t > 13 + planks * 0.4) {
      world.spawnAt(TOOL_PLANK, 900, 300);
      planks += 1;
    }
  });
  return { screen: SCREEN_PLAY };
}
