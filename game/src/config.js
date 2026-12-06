// Lantern of the Last Tide — shared constants for the whole game.
// One job: every number and string the other modules agree on lives here,
// so the scene layout, the palette and the puzzle text stay in one place.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const FLOOR_Y = 596; // sand line Mara and Bram walk on
export const SEA_TOP = 430; // where the sea band begins
export const HORIZON_Y = 430;

// Dusk palette, picked for one painted look: indigo sky, amber low sun,
// teal sea, warm cottage light.
export const PALETTE = {
  skyTop: '#1c2350',
  skyMid: '#4a3a72',
  skyLow: '#c96f3f',
  sunCore: '#ffd98a',
  sunGlow: '#ff9e57',
  seaDeep: '#17384f',
  seaLight: '#2e6b7a',
  sand: '#c9a06b',
  sandDark: '#a87f4e',
  wood: '#6b4a2c',
  woodDark: '#4a3018',
  cottageWall: '#e8d9b0',
  cottageRoof: '#8a3b2e',
  towerStone: '#d8cbb2',
  towerBand: '#8a3b2e',
  lanternGlass: '#ffe9a8',
  ink: '#241d18',
  panel: '#1d150f',
  panelEdge: '#c9a06b',
  text: '#f4ead2',
  textDim: '#cbb98f',
  accent: '#ffd98a',
};

// How fast Mara walks (px per second) and how close she must get before
// an action fires.
export const WALK_SPEED = 430;
export const ARRIVE_DIST = 26;

// The puzzle, in order. Each step names the flag world.js tracks.
export const PUZZLE_STEPS = [
  'take-key', // brass key off the cottage wall hook
  'open-chest', // key opens the locked sea chest
  'take-flint', // flint from the beach stones
  'oil-lantern', // oil flask poured into the lamp
  'light-lantern', // flint sparks the wick — the win
];

// Item catalogue: id, display name, short verb line, inventory colour.
export const ITEMS = {
  key: { name: 'Brass Key', blurb: 'Heavy, salt-worn, warm from the wall hook.' },
  oil: { name: 'Oil Flask', blurb: 'Lamp oil, thick and smelling of whale and pine.' },
  flint: { name: 'Flint', blurb: 'A grey shard that throws sparks when struck.' },
};

// Hotspot layout. x/y are the anchor point Mara walks to; rx/ry/rw/rh is
// the clickable box in scene coordinates; label is the hover verb line.
export const HOTSPOTS = [
  {
    id: 'bram', kind: 'talk', x: 1010, y: FLOOR_Y,
    rx: 968, ry: 380, rw: 92, rh: 220,
    label: 'Talk to Old Bram', short: 'Bram',
  },
  {
    id: 'key', kind: 'take', x: 872, y: FLOOR_Y,
    rx: 846, ry: 352, rw: 52, rh: 60,
    label: 'Take the Brass Key', short: 'Brass Key',
  },
  {
    id: 'chest', kind: 'use', x: 742, y: FLOOR_Y,
    rx: 690, ry: 520, rw: 108, rh: 84,
    label: 'Open the Sea Chest', short: 'Sea Chest',
  },
  {
    id: 'lantern', kind: 'use', x: 596, y: FLOOR_Y,
    rx: 566, ry: 300, rw: 62, rh: 150,
    label: 'Light the Harbour Lantern', short: 'Lantern',
  },
  {
    id: 'flint', kind: 'take', x: 330, y: FLOOR_Y,
    rx: 288, ry: 566, rw: 88, rh: 40,
    label: 'Take a Flint Stone', short: 'Flint Stones',
  },
  {
    id: 'boat', kind: 'look', x: 210, y: FLOOR_Y,
    rx: 120, ry: 540, rw: 170, rh: 70,
    label: 'Look at the Rowboat', short: 'Rowboat',
  },
  {
    id: 'chart', kind: 'look', x: 960, y: FLOOR_Y,
    rx: 930, ry: 392, rw: 46, rh: 58,
    label: 'Look at the Tide Chart', short: 'Tide Chart', labelPos: 'below',
  },
];
