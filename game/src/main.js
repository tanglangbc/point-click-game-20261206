// Lantern of the Last Tide — bootstrap and game loop.
// One job: create the canvas state, wire input and rendering together,
// run the animation loop, and expose a small debug hook the playtest
// uses (window.__lantern). Staged shots (?shot=...) render one frozen
// frame instead of looping, so captures are byte-identical.

import { VIEW_W, VIEW_H, HOTSPOTS } from './config.js';
import { createState, startGame, step, progressStage, restart, clickAt } from './world.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { stageShot, parseShotParams, actNow, advanceToEnd } from './shots.js';
import { sfx, ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const { shot, seed } = parseShotParams(window.location.search);
const frozen = shot !== null;

// A staged shot is built by playing the game forward deterministically;
// a normal visit starts on the title screen.
const state = frozen ? stageShot(shot, seed) : createState(seed);
state.frozen = frozen;

attachInput(canvas, state, (action) => {
  if (action === 'start') startGame(state);
  else if (action === 'restart') { /* restart() already ran in input.js */ }
  else if (action === 'bram' || action === 'key' || action === 'chest' ||
           action === 'flint' || action === 'lantern') {
    // Sounds fire when the action lands, not on the click; the loop
    // watches the flags and plays the matching sound once.
  }
});

// Play the sound for the action that just landed.
let lastSoundStage = 0;
function playLandingSounds() {
  const stage = progressStage(state);
  if (stage === lastSoundStage) return;
  if (stage === 5) { sfx.light(); sfx.win(); }
  else if (stage === 4) sfx.spark();
  else if (stage === 3) sfx.pickup();
  else if (stage === 2) sfx.unlock();
  else if (stage === 1) sfx.pickup();
  lastSoundStage = stage;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(state, dt);
  playLandingSounds();
  render(ctx, state);
  if (!state.frozen) requestAnimationFrame(frame);
}

if (frozen) {
  // One fixed frame, no loop, no clock: the same seed always paints the
  // same pixels.
  render(ctx, state);
} else {
  requestAnimationFrame(frame);
}

// Debug hook for the playtest harness. Everything it needs to drive the
// game without a mouse: read state, teleport-act on a hotspot, restart.
window.__lantern = {
  state() {
    return {
      screen: state.screen,
      time: Math.round(state.time * 1000) / 1000,
      clicks: state.clicks,
      stage: progressStage(state),
      inventory: [...state.inventory],
      flags: { ...state.flags },
      maraX: Math.round(state.mara.x),
      maraWalking: state.mara.walking,
      dialogue: state.dialogue
        ? { speaker: state.dialogue.speaker, line: state.dialogue.lines[state.dialogue.index], index: state.dialogue.index, total: state.dialogue.lines.length }
        : null,
      toast: state.toast ? state.toast.text : null,
      hoverId: state.hoverId,
    };
  },
  screen() { return state.screen; },
  // Teleport Mara to a hotspot and act, the way the staged shots do.
  act(id) {
    const spots = { bram: 950, key: 872, chest: 742, lantern: 596, flint: 330, boat: 210, chart: 960 };
    ensureAudio();
    actNow(state, id, spots[id] ?? 640);
    render(ctx, state);
    return this.state();
  },
  closeDialogue() {
    advanceToEnd(state);
    render(ctx, state);
    return this.state();
  },
  restart() {
    restart(state);
    lastSoundStage = 0;
    render(ctx, state);
    return this.state();
  },
  // Full puzzle chain, driven the honest way: click each hotspot's box
  // centre and let the walk finish. Used by the playtest to prove
  // solvability.
  async playThrough() {
    const order = ['bram', 'key', 'chest', 'flint', 'lantern', 'lantern'];
    const log = [];
    for (const id of order) {
      const h = HOTSPOTS.find((item) => item.id === id);
      const cx = h.rx + h.rw / 2;
      const cy = h.ry + h.rh / 2;
      clickAt(state, cx, cy);
      // Walk in fixed steps until Mara arrives and the action lands.
      for (let i = 0; i < 600 && (state.mara.walking || state.pendingAction); i += 1) {
        step(state, 1 / 60);
        playLandingSounds();
      }
      render(ctx, state);
      log.push({ id, ...this.state() });
      advanceToEnd(state);
    }
    return log;
  },
};
