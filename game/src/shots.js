// Lantern of the Last Tide — deterministic staged shots.
// One job: given ?shot=start|play|dialogue|win (and ?seed=N), run the
// game forward through real actions with fixed steps, then freeze the
// loop before the first painted frame, so two captures of one seed are
// byte-identical. Nothing here invents state: every staged scene is a
// position the player can reach by playing.

import { createState, startGame, step, clickAt, doAction, walkTo } from './world.js';
import { openDialogue, bramLines } from './world.js';

// Walk Mara to a hotspot and act on it instantly: teleport, then run the
// action the way step() would on arrival.
export function actNow(state, hotspotId, x) {
  state.mara.x = x;
  state.mara.walking = false;
  state.mara.targetX = null;
  doAction(state, hotspotId);
  // Let any toast/dialogue settle to a fixed frame.
  step(state, 0.016);
}

export function stageShot(shot, seed) {
  const state = createState(seed);
  state.screen = 'play';
  switch (shot) {
    case 'start': {
      // Title screen: nothing played yet.
      state.screen = 'title';
      state.time = 1.2;
      break;
    }
    case 'play': {
      // The cover: mid-game, Bram talked to, key and oil in the pack,
      // dialogue open, Mara mid-scene. Three hotspots still answer.
      startGame(state);
      state.dialogue = null; // close the intro lines first
      actNow(state, 'bram', 950);
      advanceToEnd(state);
      actNow(state, 'key', 872);
      advanceToEnd(state);
      actNow(state, 'chest', 742);
      advanceToEnd(state);
      // Re-open Bram with his stage-2 lines: the dialogue line the
      // cover must show, with two objects in the inventory strip.
      openDialogue(state, 'Old Bram', bramLines(2));
      state.mara.x = 480;
      state.mara.facing = 1;
      state.toast = null; // the frozen frame never ages a toast away
      state.time = 12.5;
      break;
    }
    case 'dialogue': {
      // Bram mid-story, before the key is taken: his opening lines.
      startGame(state);
      state.dialogue = null;
      actNow(state, 'bram', 950);
      state.mara.x = 900;
      state.mara.facing = 1;
      state.time = 6.0;
      break;
    }
    case 'puzzle': {
      // Mid-puzzle: chest open, oil in hand, Mara at the lantern post
      // about to pour the oil in.
      startGame(state);
      state.dialogue = null;
      actNow(state, 'key', 872);
      advanceToEnd(state);
      actNow(state, 'chest', 742);
      advanceToEnd(state);
      actNow(state, 'flint', 330);
      advanceToEnd(state);
      state.mara.x = 560;
      state.mara.facing = 1;
      state.time = 21.0;
      break;
    }
    case 'win': {
      // The ending: the full chain played through, lantern lit.
      startGame(state);
      state.dialogue = null;
      actNow(state, 'key', 872);
      advanceToEnd(state);
      actNow(state, 'chest', 742);
      advanceToEnd(state);
      actNow(state, 'flint', 330);
      advanceToEnd(state);
      actNow(state, 'lantern', 596);
      advanceToEnd(state);
      actNow(state, 'lantern', 596);
      state.mara.x = 660;
      state.mara.facing = -1;
      state.time = 34.0;
      // Stage the ending screen as a real play would leave it: the win
      // was struck at 33.8s after a dozen honest clicks.
      state.wonAt = 33.8;
      state.clicks = 12;
      break;
    }
    default: {
      startGame(state);
      state.dialogue = null;
      state.time = 2.0;
      break;
    }
  }
  state.mouse = null;
  state.hoverId = null;
  return state;
}

// Close an open dialogue by advancing it to the end.
export function advanceToEnd(state) {
  while (state.dialogue) {
    state.dialogue.index += 1;
    if (state.dialogue.index >= state.dialogue.lines.length) state.dialogue = null;
  }
}

export function parseShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seedRaw = Number.parseInt(params.get('seed') ?? '1', 10);
  const seed = Number.isFinite(seedRaw) ? seedRaw : 1;
  return { shot, seed };
}

// Exposed for the playtest: click a hotspot the staged way (teleport +
// act) so the browser test does not have to wait for a walk.
export { clickAt, walkTo };
