// Tumbleworks: shared constants for the physics sandbox.
export const GAME_TITLE = 'Tumbleworks';
// The play field is a fixed logical size; the renderer scales it to the window.
export const FIELD = { width: 1280, height: 720 };
export const TOOLBAR_HEIGHT = 64;
export const GROUND_Y = 668;
export const STEP = 1 / 60;
export const GRAVITY = 980;
export const MAX_BODIES = 420;
export const MAX_PARTICLES = 650;

// Tool ids, in toolbar order. Keys 1-8 select them.
export const TOOL_BALL = 'ball';
export const TOOL_BOX = 'box';
export const TOOL_PLANK = 'plank';
export const TOOL_SAND = 'sand';
export const TOOL_WATER = 'water';
export const TOOL_BOMB = 'bomb';
export const TOOL_GRAB = 'grab';
export const TOOL_ERASE = 'erase';
export const TOOLS = [
  TOOL_BALL, TOOL_BOX, TOOL_PLANK, TOOL_SAND,
  TOOL_WATER, TOOL_BOMB, TOOL_GRAB, TOOL_ERASE,
];
export const TOOL_LABELS = {
  [TOOL_BALL]: 'Ball', [TOOL_BOX]: 'Box', [TOOL_PLANK]: 'Plank',
  [TOOL_SAND]: 'Sand', [TOOL_WATER]: 'Water', [TOOL_BOMB]: 'Bomb',
  [TOOL_GRAB]: 'Grab', [TOOL_ERASE]: 'Erase',
};
export const TOOL_KEYS = {
  [TOOL_BALL]: '1', [TOOL_BOX]: '2', [TOOL_PLANK]: '3', [TOOL_SAND]: '4',
  [TOOL_WATER]: '5', [TOOL_BOMB]: '6', [TOOL_GRAB]: '7', [TOOL_ERASE]: '8',
};

// The tower challenge: stack boxes so the highest box top crosses this line.
export const TOWER_LINE_Y = 300;
export const BEST_KEY = 'tumbleworks-best-tower-cm';
