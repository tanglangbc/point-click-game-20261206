// Lantern of the Last Tide — mouse, touch and keyboard input.
// One job: translate pointer and key events into game actions. It owns
// the canvas listeners and the hover state; the decisions (what a click
// does) live in world.js, the sounds in audio.js.

import { HOTSPOTS } from './config.js';
import { clickAt, hotspotAt, hotspotAvailable, advanceDialogue, restart, walkTo } from './world.js';
import { ensureAudio, setMuted, sfx } from './audio.js';

export function attachInput(canvas, state, onAction) {
  // Convert a client-space pointer event to 1280x720 scene coordinates.
  function toScene(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toScene(event);
    state.mouse = p;
    if (state.screen !== 'play') {
      state.hoverId = null;
      canvas.style.cursor = state.screen === 'title' ? 'pointer' : 'default';
      return;
    }
    const hit = hotspotAt(p.x, p.y);
    state.hoverId = hit && hotspotAvailable(state, hit) ? hit.id : null;
    canvas.style.cursor = state.hoverId ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerleave', () => {
    state.mouse = null;
    state.hoverId = null;
  });

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const p = toScene(event);
    state.mouse = p;
    if (state.screen === 'title') {
      state.screen = 'play';
      sfx.click();
      onAction('start');
      return;
    }
    if (state.screen === 'win') return;
    const result = clickAt(state, p.x, p.y);
    if (result === 'dialogue') sfx.click();
    else if (result === 'walk') sfx.step();
    else if (result) sfx.click();
    onAction(result);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'm') {
      state.muted = !state.muted;
      setMuted(state.muted);
      return;
    }
    if (key === 'r') {
      if (state.screen !== 'title') {
        restart(state);
        sfx.click();
        onAction('restart');
      }
      return;
    }
    if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
      ensureAudio();
      state.screen = 'play';
      sfx.click();
      onAction('start');
      return;
    }
    if (state.screen === 'win' && key === 'enter') {
      restart(state);
      onAction('restart');
      return;
    }
    if (state.screen !== 'play') return;
    if (key === 'enter' || key === ' ') {
      ensureAudio();
      if (state.dialogue) {
        advanceDialogue(state);
        sfx.click();
        onAction('dialogue');
      }
      return;
    }
    // Number keys 1-7 jump straight to a hotspot and act on it, so the
    // whole game is playable from the keyboard alone.
    const index = Number.parseInt(key, 10);
    if (index >= 1 && index <= 7) {
      ensureAudio();
      const h = HOTSPOTS[index - 1];
      if (h && hotspotAvailable(state, h)) {
        state.pendingAction = h.id;
        walkTo(state, h.x);
        sfx.click();
        onAction(h.id);
      }
    }
  });
}
