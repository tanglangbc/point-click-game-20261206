// Lantern of the Last Tide — everything the player sees, painted in code.
// One job: draw the scene, the characters, the hotspots, the dialogue,
// the inventory strip, the title screen and the ending, from state alone.
// No images, no fonts loaded, no network: every pixel is canvas code.

import { VIEW_W, VIEW_H, FLOOR_Y, SEA_TOP, HORIZON_Y, PALETTE, HOTSPOTS } from './config.js';
import { hotspotAvailable, progressStage } from './world.js';
import { currentDialogue, hintLine, wrapText } from './dialogue.js';
import { slotItems, drawItemIcon, itemName } from './inventory.js';

const INVENTORY_Y = 648;
const INVENTORY_H = 72;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pill(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
}

// ---- sky, sea, land -------------------------------------------------------

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, HORIZON_Y);
  // Low sun, half sunk, with a warm halo.
  const sunX = 640;
  const sunY = 402;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 190, 110, 0.85)');
  halo.addColorStop(0.45, 'rgba(255, 140, 80, 0.35)');
  halo.addColorStop(1, 'rgba(255, 140, 80, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.skyLow;
  ctx.fillRect(sunX - 48, sunY + 2, 96, 30);
  // Stars fading in at the top.
  ctx.fillStyle = 'rgba(244, 234, 210, 0.8)';
  const stars = [[90, 60], [210, 34], [330, 78], [470, 44], [760, 52], [880, 30], [1020, 66], [1150, 40], [560, 90], [980, 110]];
  for (const [sx, sy] of stars) {
    ctx.beginPath();
    ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // Slow clouds, tinted by the sunset: clusters of soft overlapping
  // puffs, kept faint so they never read as solid shapes.
  ctx.fillStyle = 'rgba(201, 111, 63, 0.22)';
  const clouds = [
    [150, 118, 200, 12], [520, 88, 240, 14], [900, 138, 220, 12], [1080, 82, 170, 10],
  ];
  for (const [cx, cy, cw, ch] of clouds) {
    ctx.beginPath();
    ctx.ellipse(cx - cw * 0.22, cy + 2, cw * 0.3, ch * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + cw * 0.24, cy + 3, cw * 0.26, ch * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Gulls, placed by the seeded state so a seed replays identically.
  ctx.strokeStyle = 'rgba(36, 29, 24, 0.85)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const gull of state.gulls) {
    const gx = ((gull.x + state.time * gull.speed) % 1360) - 40;
    const gy = gull.y + Math.sin(state.time * 0.7 + gull.phase) * 8;
    const s = gull.size;
    ctx.beginPath();
    ctx.moveTo(gx - 9 * s, gy);
    ctx.quadraticCurveTo(gx - 3 * s, gy - 6 * s, gx, gy);
    ctx.quadraticCurveTo(gx + 3 * s, gy - 6 * s, gx + 9 * s, gy);
    ctx.stroke();
  }
  // Distant headland on the left horizon.
  ctx.fillStyle = '#2c2a4e';
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y);
  ctx.lineTo(0, 380);
  ctx.lineTo(120, 356);
  ctx.lineTo(240, 392);
  ctx.lineTo(300, HORIZON_Y);
  ctx.closePath();
  ctx.fill();
}

function drawSea(ctx, state) {
  const g = ctx.createLinearGradient(0, SEA_TOP, 0, FLOOR_Y);
  g.addColorStop(0, PALETTE.seaLight);
  g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, SEA_TOP, VIEW_W, FLOOR_Y - SEA_TOP);
  // Sun glitter on the water: a shimmering path under the sun. Each
  // dash is offset sideways so the row never reads as a ladder.
  ctx.fillStyle = 'rgba(255, 217, 138, 0.5)';
  for (let i = 0; i < 9; i += 1) {
    const y = SEA_TOP + 12 + i * 17;
    const w = 46 + i * 20 + Math.sin(state.time * 1.3 + i * 1.7) * 12;
    const off = Math.sin(i * 2.7 + 0.8) * 34;
    ctx.fillRect(640 - w / 2 + off, y, w, 3);
  }
  // Wave lines, drifting with time.
  ctx.strokeStyle = 'rgba(244, 234, 210, 0.28)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row += 1) {
    const y = 462 + row * 34;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 20) {
      const yy = y + Math.sin(x * 0.02 + state.time * 1.1 + row * 2.1) * 4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // The lit lantern throws a beam across the water once the game is won.
  if (state.flags.lit) {
    const beam = ctx.createLinearGradient(596, 340, 640, FLOOR_Y);
    beam.addColorStop(0, 'rgba(255, 233, 168, 0.75)');
    beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(580, 340);
    ctx.lineTo(612, 340);
    ctx.lineTo(760, FLOOR_Y);
    ctx.lineTo(520, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSand(ctx, state) {
  const g = ctx.createLinearGradient(0, FLOOR_Y, 0, INVENTORY_Y);
  g.addColorStop(0, PALETTE.sand);
  g.addColorStop(1, PALETTE.sandDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, FLOOR_Y, VIEW_W, INVENTORY_Y - FLOOR_Y);
  // Wet sand near the waterline.
  ctx.fillStyle = 'rgba(23, 56, 79, 0.25)';
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 10);
  // Shells and pebbles, seeded.
  ctx.fillStyle = 'rgba(244, 234, 210, 0.7)';
  const pebbles = [[420, 620], [500, 632], [660, 618], [820, 636], [1050, 624], [180, 630], [940, 612]];
  for (const [px, py] of pebbles) {
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- buildings and props --------------------------------------------------

function drawLighthouse(ctx, state) {
  const x = 150;
  const baseY = 452;
  // Rock the tower stands on.
  ctx.fillStyle = '#3a3a4a';
  ctx.beginPath();
  ctx.moveTo(x - 78, baseY + 6);
  ctx.lineTo(x - 52, baseY - 58);
  ctx.lineTo(x + 52, baseY - 58);
  ctx.lineTo(x + 78, baseY + 6);
  ctx.closePath();
  ctx.fill();
  // Tower, tapering, with two red bands.
  ctx.fillStyle = PALETTE.towerStone;
  ctx.beginPath();
  ctx.moveTo(x - 42, baseY - 56);
  ctx.lineTo(x - 26, 168);
  ctx.lineTo(x + 26, 168);
  ctx.lineTo(x + 42, baseY - 56);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.towerBand;
  ctx.fillRect(x - 38, 300, 76, 26);
  ctx.fillRect(x - 32, 216, 64, 22);
  // Gallery and lamp room.
  ctx.fillStyle = '#241d18';
  ctx.fillRect(x - 34, 146, 68, 24);
  const lit = state.flags.lit;
  ctx.fillStyle = lit ? PALETTE.lanternGlass : '#3a3f4a';
  ctx.fillRect(x - 24, 116, 48, 32);
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 3;
  ctx.strokeRect(x - 24, 116, 48, 32);
  ctx.beginPath();
  ctx.moveTo(x - 24, 116);
  ctx.lineTo(x, 116);
  ctx.lineTo(x, 148);
  ctx.lineTo(x - 24, 148);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = PALETTE.towerBand;
  ctx.beginPath();
  ctx.moveTo(x - 30, 116);
  ctx.lineTo(x + 30, 116);
  ctx.lineTo(x, 96);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    const glow = ctx.createRadialGradient(x, 132, 6, x, 132, 150);
    glow.addColorStop(0, 'rgba(255, 233, 168, 0.8)');
    glow.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 160, -20, 320, 320);
    // Beam sweeping the sky.
    ctx.fillStyle = 'rgba(255, 233, 168, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x, 132);
    ctx.lineTo(x + 700, 60);
    ctx.lineTo(x + 700, 190);
    ctx.closePath();
    ctx.fill();
  }
  // Door at the tower foot.
  ctx.fillStyle = '#4a3018';
  roundRect(ctx, x - 12, baseY - 96, 24, 40, 6);
  ctx.fill();
}

function drawCottage(ctx, state) {
  const x = 880;
  const y = 392;
  const w = 250;
  const h = 204;
  // Walls and roof.
  ctx.fillStyle = PALETTE.cottageWall;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = PALETTE.cottageRoof;
  ctx.beginPath();
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x + w / 2, y - 74);
  ctx.lineTo(x + w + 16, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6e2b20';
  ctx.fillRect(x - 16, y - 6, w + 32, 8);
  // Timber frame lines.
  ctx.strokeStyle = 'rgba(107, 74, 44, 0.6)';
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 8, y + 8, w - 16, h - 16);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 8);
  ctx.lineTo(x + w / 2, y + h - 8);
  ctx.stroke();
  // Window, warm with lamplight.
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x + 34, y + 56, 56, 56);
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 4;
  ctx.strokeRect(x + 34, y + 56, 56, 56);
  ctx.beginPath();
  ctx.moveTo(x + 62, y + 56);
  ctx.lineTo(x + 62, y + 112);
  ctx.moveTo(x + 34, y + 84);
  ctx.lineTo(x + 90, y + 84);
  ctx.stroke();
  // Door.
  ctx.fillStyle = '#5a3a20';
  roundRect(ctx, x + 150, y + 84, 62, 120, 8);
  ctx.fill();
  ctx.fillStyle = '#e8c25a';
  ctx.beginPath();
  ctx.arc(x + 200, y + 148, 5, 0, Math.PI * 2);
  ctx.fill();
  // Tide chart pinned by the door.
  ctx.fillStyle = '#f4ead2';
  ctx.fillRect(x + 50, y + 0, 46, 58);
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 50, y, 46, 58);
  ctx.strokeStyle = '#2e6b7a';
  ctx.beginPath();
  ctx.moveTo(x + 56, y + 44);
  ctx.quadraticCurveTo(x + 68, y + 18, x + 80, y + 40);
  ctx.quadraticCurveTo(x + 86, y + 52, x + 92, y + 30);
  ctx.stroke();
  // The brass key on its hook, until the player takes it.
  if (!state.flags.hasKey) {
    ctx.strokeStyle = '#e8c25a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(872, 366, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(878, 372);
    ctx.lineTo(892, 386);
    ctx.moveTo(886, 380);
    ctx.lineTo(892, 376);
    ctx.moveTo(890, 384);
    ctx.lineTo(895, 380);
    ctx.stroke();
    // Hook glint.
    ctx.fillStyle = 'rgba(255, 217, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(872, 354, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawChest(ctx, state) {
  const x = 690;
  const y = 520;
  const open = state.flags.chestOpen;
  ctx.fillStyle = '#5a3a20';
  roundRect(ctx, x, y + 34, 108, 50, 8);
  ctx.fill();
  ctx.fillStyle = '#6b4a2c';
  if (open) {
    // Lid swung back.
    ctx.save();
    ctx.translate(x + 6, y + 34);
    ctx.rotate(-1.9);
    roundRect(ctx, -6, -34, 108, 36, 8);
    ctx.fill();
    ctx.restore();
    // Oil flask glinting inside before it is taken.
    if (!state.flags.hasOil) {
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(x + 54, y + 26, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    roundRect(ctx, x, y, 108, 38, 10);
    ctx.fill();
    // Brass bands and the green padlock.
    ctx.fillStyle = '#e8c25a';
    ctx.fillRect(x + 14, y, 10, 38);
    ctx.fillRect(x + 84, y, 10, 38);
    ctx.fillRect(x + 14, y + 34, 10, 50);
    ctx.fillRect(x + 84, y + 34, 10, 50);
    ctx.fillStyle = '#4a7a5a';
    ctx.beginPath();
    ctx.arc(x + 54, y + 26, 9, Math.PI, 0);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4a7a5a';
    ctx.stroke();
    ctx.fillRect(x + 44, y + 24, 20, 16);
  }
  ctx.fillStyle = 'rgba(36, 29, 24, 0.35)';
  ctx.fillRect(x, y + 78, 108, 6);
}

function drawLanternPost(ctx, state) {
  const x = 596;
  // Post and arm.
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, FLOOR_Y);
  ctx.lineTo(x, 330);
  ctx.lineTo(x + 34, 330);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 14, FLOOR_Y);
  ctx.lineTo(x + 14, FLOOR_Y);
  ctx.stroke();
  // The hanging lantern.
  const lit = state.flags.lit;
  const lx = x + 34;
  const ly = 344;
  ctx.strokeStyle = '#241d18';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lx, 330);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = '#241d18';
  ctx.beginPath();
  ctx.moveTo(lx - 16, ly);
  ctx.lineTo(lx + 16, ly);
  ctx.lineTo(lx, ly - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lit ? PALETTE.lanternGlass : '#4a4f58';
  ctx.fillRect(lx - 14, ly, 28, 36);
  ctx.strokeRect(lx - 14, ly, 28, 36);
  ctx.fillStyle = '#241d18';
  ctx.fillRect(lx - 16, ly + 36, 32, 6);
  if (lit) {
    const glow = ctx.createRadialGradient(lx, ly + 18, 4, lx, ly + 18, 110);
    glow.addColorStop(0, 'rgba(255, 233, 168, 0.85)');
    glow.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 120, ly - 100, 240, 240);
  } else if (state.flags.oilInLantern) {
    // Oiled wick: a faint amber hint that the lamp is ready.
    ctx.fillStyle = 'rgba(255, 217, 138, 0.35)';
    ctx.fillRect(lx - 14, ly, 28, 36);
  }
}

function drawFlintStones(ctx, state) {
  if (state.flags.hasFlint) return;
  ctx.fillStyle = '#8d97a3';
  const stones = [[300, 592, 16], [326, 600, 20], [352, 590, 14], [336, 578, 11]];
  for (const [sx, sy, sr] of stones) {
    ctx.beginPath();
    ctx.moveTo(sx - sr, sy + sr * 0.5);
    ctx.lineTo(sx - sr * 0.4, sy - sr * 0.7);
    ctx.lineTo(sx + sr * 0.7, sy - sr * 0.4);
    ctx.lineTo(sx + sr, sy + sr * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = '#e8eef4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(318, 592);
  ctx.lineTo(334, 588);
  ctx.stroke();
}

function drawRowboat(ctx) {
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath();
  ctx.moveTo(120, 556);
  ctx.lineTo(290, 556);
  ctx.lineTo(268, 600);
  ctx.lineTo(142, 600);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5a38';
  ctx.fillRect(150, 556, 110, 10);
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(120, 556);
  ctx.lineTo(290, 556);
  ctx.stroke();
  // Painted name on the bow.
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SMALL HOURS', 205, 586);
  // Oars crossed over the hull.
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(150, 548);
  ctx.lineTo(260, 610);
  ctx.moveTo(260, 548);
  ctx.lineTo(150, 610);
  ctx.stroke();
}

// ---- characters -----------------------------------------------------------

function drawMara(ctx, state) {
  const m = state.mara;
  const bob = m.walking ? Math.abs(Math.sin(m.bob)) * 4 : 0;
  const x = m.x;
  const y = m.y - bob;
  const f = m.facing;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(f, 1);
  // Shadow.
  ctx.fillStyle = 'rgba(36, 29, 24, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: teal, flaring to the sand.
  ctx.fillStyle = '#2e6b7a';
  ctx.beginPath();
  ctx.moveTo(-6, -96);
  ctx.quadraticCurveTo(-26, -50, -22, -4);
  ctx.lineTo(22, -4);
  ctx.quadraticCurveTo(26, -50, 6, -96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(-22, -12, 44, 4);
  // Arms.
  ctx.strokeStyle = '#2e6b7a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  const swing = m.walking ? Math.sin(m.bob) * 7 : 0;
  ctx.beginPath();
  ctx.moveTo(-4, -84);
  ctx.lineTo(-16, -58 + swing);
  ctx.moveTo(4, -84);
  ctx.lineTo(16, -58 - swing);
  ctx.stroke();
  // Head, hair bun, face.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -108, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b3a1e';
  ctx.beginPath();
  ctx.arc(0, -112, 13, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-2, -124, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241d18';
  ctx.beginPath();
  ctx.arc(5, -109, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Boots.
  ctx.fillStyle = '#4a3018';
  ctx.fillRect(-14, -8, 11, 8);
  ctx.fillRect(3, -8, 11, 8);
  ctx.restore();
}

function drawBram(ctx, state) {
  const x = 1010;
  const y = FLOOR_Y;
  const sway = Math.sin(state.time * 0.8) * 1.5;
  ctx.save();
  ctx.translate(x + sway, y);
  // Shadow.
  ctx.fillStyle = 'rgba(36, 29, 24, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Navy coat.
  ctx.fillStyle = '#2c3a5e';
  ctx.beginPath();
  ctx.moveTo(-8, -128);
  ctx.quadraticCurveTo(-32, -70, -28, -4);
  ctx.lineTo(28, -4);
  ctx.quadraticCurveTo(32, -70, 8, -128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9a06b';
  ctx.fillRect(-28, -14, 56, 5);
  // Beard and face.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -142, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath();
  ctx.moveTo(-12, -138);
  ctx.quadraticCurveTo(0, -108, 12, -138);
  ctx.quadraticCurveTo(0, -128, -12, -138);
  ctx.closePath();
  ctx.fill();
  // Cap.
  ctx.fillStyle = '#4a3018';
  ctx.beginPath();
  ctx.arc(0, -150, 14, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-16, -152, 32, 5);
  // Walking stick.
  ctx.strokeStyle = '#6b4a2c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(30, -96);
  ctx.lineTo(34, -2);
  ctx.stroke();
  // Arm resting on the stick.
  ctx.strokeStyle = '#2c3a5e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(6, -116);
  ctx.lineTo(28, -98);
  ctx.stroke();
  ctx.restore();
}

// ---- hotspots, dialogue, inventory ----------------------------------------

function drawHotspotMarkers(ctx, state) {
  const pulse = 0.55 + Math.sin(state.time * 2.4) * 0.25;
  ctx.textAlign = 'center';
  for (const h of HOTSPOTS) {
    if (!hotspotAvailable(state, h)) continue;
    const cx = h.rx + h.rw / 2;
    const cy = h.ry + h.rh / 2;
    const hovered = state.hoverId === h.id;
    // Ring that reads as "you can click this".
    ctx.strokeStyle = hovered ? 'rgba(255, 217, 138, 0.95)' : `rgba(255, 217, 138, ${pulse})`;
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(cx, cy, h.rw / 2 + 8, h.rh / 2 + 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Label chip: above the hotspot, or below it when the hotspot asks
    // (the tide chart's neighbours already use the space above).
    ctx.font = 'bold 13px Georgia, serif';
    const w = ctx.measureText(h.short).width + 22;
    const lx = Math.max(8, Math.min(VIEW_W - w - 8, cx - w / 2));
    const ly = h.labelPos === 'below' ? h.ry + h.rh + 6 : h.ry - 26;
    ctx.fillStyle = hovered ? 'rgba(255, 217, 138, 0.95)' : 'rgba(29, 21, 15, 0.85)';
    pill(ctx, lx, ly, w, 22);
    ctx.fillStyle = hovered ? '#241d18' : PALETTE.text;
    ctx.fillText(h.short, lx + w / 2, ly + 15);
  }
}

function drawDialogueBox(ctx, state) {
  const d = currentDialogue(state);
  if (!d) return;
  // Low and short: it covers the sand, never the characters' heads.
  const x = 140;
  const y = 536;
  const w = 1000;
  const h = 112;
  ctx.fillStyle = 'rgba(29, 21, 15, 0.92)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Speaker name.
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(d.speaker.toUpperCase(), x + 24, y + 28);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${d.index + 1} / ${d.total}`, x + w - 24, y + 28);
  // Wrapped line.
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px Georgia, serif';
  ctx.textAlign = 'left';
  const lines = wrapText(ctx, d.line, w - 48);
  lines.forEach((line, i) => ctx.fillText(line, x + 24, y + 58 + i * 24));
  // Continue hint.
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = 'italic 14px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(d.more ? 'click to continue ▼' : 'click to close ✕', x + w - 24, y + h - 12);
}

function drawInventoryStrip(ctx, state) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, INVENTORY_Y, VIEW_W, INVENTORY_H);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, INVENTORY_Y, VIEW_W, 2);
  // Label.
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('PACK', 24, INVENTORY_Y + 42);
  // Slots.
  const slots = slotItems(state);
  const slotX = 96;
  slots.forEach((id, i) => {
    const x = slotX + i * 66;
    const y = INVENTORY_Y + 9;
    ctx.fillStyle = id ? 'rgba(255, 217, 138, 0.14)' : 'rgba(244, 234, 210, 0.07)';
    roundRect(ctx, x, y, 54, 54, 8);
    ctx.fill();
    ctx.strokeStyle = id ? PALETTE.accent : 'rgba(244, 234, 210, 0.3)';
    ctx.lineWidth = id ? 2 : 1;
    ctx.stroke();
    if (id) drawItemIcon(ctx, id, x + 1, y + 1, 52);
  });
  // Names of carried items.
  ctx.fillStyle = PALETTE.text;
  ctx.font = '14px Georgia, serif';
  const names = state.inventory.map((id) => itemName(id)).join('  ·  ') || 'Empty — click things in the scene to pick them up.';
  ctx.fillText(names, slotX + 4 * 66 + 16, INVENTORY_Y + 42);
  // Toast above the strip.
  if (state.toast) {
    ctx.font = 'bold 15px Georgia, serif';
    const w = ctx.measureText(state.toast.text).width + 32;
    ctx.fillStyle = 'rgba(29, 21, 15, 0.92)';
    pill(ctx, VIEW_W / 2 - w / 2, INVENTORY_Y - 40, w, 30);
    ctx.fillStyle = PALETTE.accent;
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, VIEW_W / 2, INVENTORY_Y - 19);
  }
  // Hint line, top-right of the strip.
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = 'italic 14px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(hintLine(state), VIEW_W - 24, INVENTORY_Y + 42);
}

function drawHoverLabel(ctx, state) {
  if (!state.mouse || !state.hoverId) return;
  const h = HOTSPOTS.find((item) => item.id === state.hoverId);
  if (!h) return;
  const verb = h.kind === 'talk' ? 'Talk' : h.kind === 'take' ? 'Take' : h.kind === 'use' ? 'Use' : 'Look';
  const text = `${verb} — ${h.label.replace(/^(Talk to|Take the|Open the|Light the|Take a|Look at the) /, '')}`;
  ctx.font = 'bold 14px Georgia, serif';
  const w = ctx.measureText(text).width + 24;
  const x = Math.max(8, Math.min(VIEW_W - w - 8, state.mouse.x + 16));
  const y = Math.max(8, state.mouse.y - 34);
  ctx.fillStyle = 'rgba(29, 21, 15, 0.92)';
  pill(ctx, x, y, w, 26);
  ctx.fillStyle = PALETTE.accent;
  ctx.textAlign = 'left';
  ctx.fillText(text, x + 12, y + 18);
}

// ---- screens ---------------------------------------------------------------

function drawTitleScreen(ctx, state) {
  drawScene(ctx, state, true);
  ctx.fillStyle = 'rgba(20, 18, 48, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('LANTERN OF', VIEW_W / 2, 210);
  ctx.fillText('THE LAST TIDE', VIEW_W / 2, 284);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('A point-and-click tale of one dark lantern, one brass key,', VIEW_W / 2, 340);
  ctx.fillText('and the keeper who refuses to let the light go out.', VIEW_W / 2, 372);
  // Blinking start prompt.
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 24px Georgia, serif';
  const blink = 0.6 + Math.sin(state.time * 3) * 0.4;
  ctx.fillStyle = `rgba(255, 217, 138, ${blink})`;
  ctx.fillText('— CLICK TO BEGIN —', VIEW_W / 2, 486);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Click a hotspot to walk there · Click again to act · R restart · M mute', VIEW_W / 2, 528);
  ctx.fillText('Talk to Bram. Find the key. Open the chest. Light the lantern.', VIEW_W / 2, 556);
}

function drawWinScreen(ctx, state) {
  drawScene(ctx, state, true);
  ctx.fillStyle = 'rgba(20, 18, 48, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('THE LIGHT IS BACK', VIEW_W / 2, 190);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('The lantern burns gold over the bar, and the boats out past', VIEW_W / 2, 250);
  ctx.fillText('the headland turn for home by it — as they always have.', VIEW_W / 2, 282);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '18px Georgia, serif';
  const secs = state.wonAt !== null ? state.wonAt.toFixed(1) : '—';
  ctx.fillText(`Solved in ${secs}s · ${state.clicks} clicks · every step found, nothing left locked`, VIEW_W / 2, 340);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 420);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('“You’re nearly a keeper, girl.” — Old Bram', VIEW_W / 2, 460);
}

function drawScene(ctx, state, dimmed = false) {
  drawSky(ctx, state);
  drawSea(ctx, state);
  drawLighthouse(ctx, state);
  drawSand(ctx, state);
  drawRowboat(ctx);
  drawFlintStones(ctx, state);
  drawChest(ctx, state);
  drawLanternPost(ctx, state);
  drawCottage(ctx, state);
  drawBram(ctx, state);
  drawMara(ctx, state);
  if (!dimmed) {
    drawHotspotMarkers(ctx, state);
    drawDialogueBox(ctx, state);
    drawInventoryStrip(ctx, state);
    drawHoverLabel(ctx, state);
  }
  // Vignette for the painted look.
  const v = ctx.createRadialGradient(640, 360, 320, 640, 360, 780);
  v.addColorStop(0, 'rgba(0, 0, 0, 0)');
  v.addColorStop(1, 'rgba(20, 12, 8, 0.28)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (state.screen === 'title') drawTitleScreen(ctx, state);
  else if (state.screen === 'win') drawWinScreen(ctx, state);
  else drawScene(ctx, state);
  // Progress pips, top-left, so the chain is always visible.
  if (state.screen === 'play') {
    const stage = progressStage(state);
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillStyle = 'rgba(29, 21, 15, 0.7)';
    pill(ctx, 16, 14, 252, 26);
    ctx.fillStyle = PALETTE.text;
    const labels = ['Key', 'Chest', 'Flint', 'Oil', 'Light'];
    let x = 30;
    labels.forEach((label, i) => {
      ctx.fillStyle = i < stage ? PALETTE.accent : 'rgba(244, 234, 210, 0.45)';
      ctx.beginPath();
      ctx.arc(x, 27, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i < stage ? PALETTE.text : 'rgba(244, 234, 210, 0.6)';
      ctx.fillText(label, x + 10, 31);
      x += 48;
    });
  }
}

export { INVENTORY_Y, INVENTORY_H };
