// Lantern of the Last Tide — game state and puzzle logic.
// One job: own the mutable state (screen, flags, inventory, Mara's walk)
// and decide what happens when the player acts on a hotspot. It draws
// nothing and touches no DOM; render.js reads this state, input.js calls
// into it.

import { FLOOR_Y, HOTSPOTS, ITEMS, WALK_SPEED, ARRIVE_DIST } from './config.js';

// mulberry32: small deterministic PRNG so a seed fixes the gulls, the
// wave phase and every other ambient detail.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createState(seed = 1) {
  const rng = makeRng(seed);
  const gulls = [];
  for (let i = 0; i < 5; i += 1) {
    gulls.push({
      x: 80 + rng() * 1120,
      y: 70 + rng() * 130,
      speed: 12 + rng() * 22,
      phase: rng() * Math.PI * 2,
      size: 0.7 + rng() * 0.6,
    });
  }
  return {
    seed,
    screen: 'title', // title | play | win
    time: 0, // seconds since play began (frozen for staged shots)
    clicks: 0,
    startedAt: 0,
    // Mara, the player character.
    mara: { x: 470, y: FLOOR_Y, facing: 1, walking: false, targetX: null, bob: 0 },
    // Puzzle flags. The chain: key -> chest -> oil -> flint -> light.
    flags: {
      talked: false,
      hasKey: false,
      chestOpen: false,
      hasOil: false,
      hasFlint: false,
      oilInLantern: false,
      lit: false,
    },
    inventory: [], // item ids, in pickup order
    dialogue: null, // { speaker, lines: string[], index } or null
    toast: null, // { text, until } one-line feedback above the inventory
    hoverId: null,
    pendingAction: null, // hotspot id Mara is walking to act on
    message: null, // last action result line, for the playtest hook
    gulls,
    wavePhase: rng() * Math.PI * 2,
    muted: false,
    wonAt: null,
  };
}

// Which puzzle step the player is on, 0..5. The NPC and the hints read this.
export function progressStage(state) {
  const f = state.flags;
  if (f.lit) return 5;
  if (f.oilInLantern) return 4;
  if (f.hasFlint) return 3;
  if (f.chestOpen) return 2;
  if (f.hasKey) return 1;
  return 0;
}

export function hasItem(state, id) {
  return state.inventory.includes(id);
}

export function addItem(state, id) {
  if (!hasItem(state, id)) state.inventory.push(id);
  return state.inventory;
}

export function startGame(state) {
  state.screen = 'play';
  state.time = 0;
  state.startedAt = Date.now();
  state.dialogue = {
    speaker: 'Mara',
    lines: [
      'The tide is coming in, and the harbour lantern is dark.',
      'Old Bram is waiting by the cottage. He will know what to do.',
    ],
    index: 0,
  };
  state.message = 'game started';
}

export function restart(state) {
  const seed = state.seed;
  const fresh = createState(seed);
  fresh.muted = state.muted;
  Object.assign(state, fresh);
  state.screen = 'play';
  state.message = 'restarted';
}

export function winGame(state) {
  state.flags.lit = true;
  state.screen = 'win';
  state.wonAt = state.time;
  state.dialogue = null;
  state.toast = null;
  state.message = 'lantern lit — you win';
}

export function showToast(state, text) {
  state.toast = { text, until: state.time + 3.2 };
}

export function openDialogue(state, speaker, lines) {
  state.dialogue = { speaker, lines, index: 0 };
}

export function advanceDialogue(state) {
  if (!state.dialogue) return false;
  state.dialogue.index += 1;
  if (state.dialogue.index >= state.dialogue.lines.length) {
    state.dialogue = null;
    return false;
  }
  return true;
}

// Tell Mara to walk to a hotspot, then do its action on arrival.
// Clicking empty sand just walks there; clicking a hotspot queues the act.
export function clickAt(state, x, y) {
  if (state.screen !== 'play') return null;
  state.clicks += 1;
  if (state.dialogue) {
    advanceDialogue(state);
    return 'dialogue';
  }
  const hit = hotspotAt(x, y);
  if (hit) {
    state.pendingAction = hit.id;
    walkTo(state, hit.x);
    state.message = `walking to ${hit.id}`;
    return hit.id;
  }
  walkTo(state, clampX(x));
  state.pendingAction = null;
  state.message = 'walking';
  return 'walk';
}

export function clampX(x) {
  return Math.max(60, Math.min(1220, x));
}

export function walkTo(state, x) {
  state.mara.targetX = clampX(x);
  state.mara.walking = true;
}

export function hotspotAt(x, y) {
  for (const h of HOTSPOTS) {
    if (x >= h.rx && x <= h.rx + h.rw && y >= h.ry && y <= h.ry + h.rh) return h;
  }
  return null;
}

// Hotspots the player can still meaningfully use right now. Solved ones
// (key taken, chest open, flint taken) stay visible as scenery but stop
// answering clicks, so the player can never soft-lock or repeat a step.
export function hotspotAvailable(state, h) {
  const f = state.flags;
  if (h.id === 'key') return !f.hasKey;
  if (h.id === 'chest') return true; // locked, then open: always answers
  if (h.id === 'flint') return !f.hasFlint;
  if (h.id === 'lantern') return !f.lit;
  return true;
}

// One simulation step: advance Mara, fire a pending action on arrival,
// age the toast. dt is seconds; staged shots call this with fixed dt.
export function step(state, dt) {
  if (state.screen !== 'play') return;
  state.time += dt;
  const m = state.mara;
  if (m.walking && m.targetX !== null) {
    const dx = m.targetX - m.x;
    const stepLen = WALK_SPEED * dt;
    if (Math.abs(dx) <= Math.max(stepLen, ARRIVE_DIST)) {
      m.x = m.targetX;
      m.walking = false;
      m.targetX = null;
      m.bob = 0;
      if (state.pendingAction) {
        const id = state.pendingAction;
        state.pendingAction = null;
        doAction(state, id);
      }
    } else {
      m.facing = dx > 0 ? 1 : -1;
      m.x += Math.sign(dx) * stepLen;
      m.bob += dt * 11;
    }
  }
  if (state.toast && state.time > state.toast.until) state.toast = null;
}

// The action itself, once Mara has arrived. Returns a short result line.
export function doAction(state, id) {
  const f = state.flags;
  switch (id) {
    case 'bram': {
      f.talked = true;
      const stage = progressStage(state);
      openDialogue(state, 'Old Bram', bramLines(stage));
      state.message = 'talked to Bram';
      return state.message;
    }
    case 'key': {
      if (f.hasKey) return 'already have the key';
      f.hasKey = true;
      addItem(state, 'key');
      showToast(state, 'Picked up the Brass Key.');
      openDialogue(state, 'Mara', [
        'The brass key. Bram kept it on the cottage hook for thirty years.',
        'The sea chest by the door — this must open it.',
      ]);
      state.message = 'took brass key';
      return state.message;
    }
    case 'chest': {
      if (f.chestOpen) {
        openDialogue(state, 'Mara', ['The chest stands open. The oil flask is already in my pack.']);
        state.message = 'chest already open';
        return state.message;
      }
      if (!f.hasKey) {
        openDialogue(state, 'Mara', [
          'Locked. The padlock is green with salt, but the keyhole is clean.',
          'Someone oils it. Someone keeps a key close by.',
        ]);
        state.message = 'chest locked, no key';
        return state.message;
      }
      f.chestOpen = true;
      f.hasOil = true;
      addItem(state, 'oil');
      showToast(state, 'The chest opens — an Oil Flask inside.');
      openDialogue(state, 'Mara', [
        'Inside: a flask of lamp oil, wrapped in oilcloth. Still full.',
        'The lantern needs oil first. Then a spark.',
      ]);
      state.message = 'chest opened, got oil';
      return state.message;
    }
    case 'flint': {
      if (f.hasFlint) return 'already have flint';
      f.hasFlint = true;
      addItem(state, 'flint');
      showToast(state, 'Picked up a Flint stone.');
      openDialogue(state, 'Mara', [
        'Flint, grey and sharp. Strike it right and it throws a spark.',
        'Oil in the lamp, spark on the wick — that is the whole of it.',
      ]);
      state.message = 'took flint';
      return state.message;
    }
    case 'lantern': {
      if (f.lit) return 'already lit';
      if (!f.oilInLantern) {
        if (!f.hasOil) {
          openDialogue(state, 'Mara', [
            'The harbour lantern. Bone dry — the wick has not drunk oil in weeks.',
            'I need lamp oil before anything will burn.',
          ]);
          state.message = 'lantern dry, no oil';
          return state.message;
        }
        f.oilInLantern = true;
        showToast(state, 'Oil poured into the lantern.');
        openDialogue(state, 'Mara', [
          'Oil glugs into the reservoir. The wick darkens as it drinks.',
          'Now a spark. The flint stones on the beach will do it.',
        ]);
        state.message = 'oil poured';
        return state.message;
      }
      if (!f.hasFlint) {
        openDialogue(state, 'Mara', [
          'Oil in, wick wet — but I have nothing to strike a spark with.',
          'Flint. The grey stones down by the waterline.',
        ]);
        state.message = 'lantern oiled, no flint';
        return state.message;
      }
      winGame(state);
      return state.message;
    }
    case 'boat': {
      openDialogue(state, 'Mara', [
        'The rowboat, hauled up above the tide line. Her name is painted on the bow: SMALL HOURS.',
        'She has waited out worse nights than this one.',
      ]);
      state.message = 'looked at boat';
      return state.message;
    }
    case 'chart': {
      openDialogue(state, 'Mara', [
        'The tide chart, inked in Bram’s hand. High water at half past nine.',
        'After that, no boat crosses the bar until morning.',
      ]);
      state.message = 'looked at chart';
      return state.message;
    }
    default:
      return 'nothing there';
  }
}

// Bram remembers what the player has done: his lines change at every step.
export function bramLines(stage) {
  switch (stage) {
    case 0:
      return [
        'Mara. You came. The lantern’s been dark since the storm took the wick.',
        'The brass key hangs on the cottage hook. Take it — the sea chest by the door holds my oil.',
        'Oil in the lamp, then a spark. That’s the whole of the job. Go on.',
      ];
    case 1:
      return [
        'Key in hand, good. The chest is locked against the salt air — open her up.',
        'The oil flask is inside, wrapped in oilcloth. I put it there myself.',
      ];
    case 2:
      return [
        'Oil! Now the lamp will drink. Pour it in slow, mind the wick.',
        'Then you’ll want a spark. Flint stones, down by the waterline.',
      ];
    case 3:
      return [
        'Flint in your pocket and oil in the lamp. You’re nearly a keeper, girl.',
        'Strike it at the lantern. Mind your eyebrows — she lights fast.',
      ];
    case 4:
      return [
        'Oil’s in. One spark and the light goes out over the bar again.',
        'Go on, then. Light her. I’ll watch from here, like always.',
      ];
    default:
      return ['The light’s back, Mara. You did it.'];
  }
}

export { ITEMS };
