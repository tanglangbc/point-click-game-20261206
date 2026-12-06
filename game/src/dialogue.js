// Lantern of the Last Tide — dialogue presentation.
// One job: turn the state's dialogue queue (speaker + lines + index) into
// the text the renderer draws, and the hint line shown when nothing is
// being said. The words themselves live in world.js; this file only
// shapes them for the screen.

export function currentDialogue(state) {
  if (!state.dialogue) return null;
  const d = state.dialogue;
  return {
    speaker: d.speaker,
    line: d.lines[d.index],
    index: d.index,
    total: d.lines.length,
    more: d.index < d.lines.length - 1,
  };
}

// The small hint under the scene when no dialogue is open. It always
// names the next useful step, so the player is never left guessing.
export function hintLine(state) {
  const f = state.flags;
  if (state.screen !== 'play') return '';
  if (f.lit) return 'The light is back over the bar.';
  if (f.oilInLantern && f.hasFlint) return 'Strike the flint at the lantern.';
  if (f.oilInLantern) return 'The lamp is oiled. Find flint on the beach.';
  if (f.hasOil) return 'Pour the oil into the harbour lantern.';
  if (f.chestOpen) return 'Oil flask in hand. To the lantern.';
  if (f.hasKey) return 'Unlock the sea chest with the brass key.';
  if (f.talked) return 'Take the brass key from the cottage hook.';
  return 'Talk to Old Bram by the cottage.';
}

// Word-wrap a line to fit a pixel width, using the canvas font metrics.
export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}
