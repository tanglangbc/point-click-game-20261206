// Lantern of the Last Tide — inventory model and its little drawn icons.
// One job: the inventory strip's data (slots, contents) and the canvas
// icons for each item, drawn in code so the game needs no image files.
// render.js asks this module what to show and where; it draws the strip.

import { ITEMS } from './config.js';

export const SLOT_COUNT = 4;
export const SLOT_SIZE = 52;

export function slotItems(state) {
  const slots = [];
  for (let i = 0; i < SLOT_COUNT; i += 1) {
    slots.push(state.inventory[i] ?? null);
  }
  return slots;
}

export function itemName(id) {
  return ITEMS[id] ? ITEMS[id].name : id;
}

// Draw one item's icon inside a square of `size` at (x, y). All three
// icons are simple, readable silhouettes: a key, a flask, a flint shard.
export function drawItemIcon(ctx, id, x, y, size) {
  const s = size / 52;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (id === 'key') {
    ctx.strokeStyle = '#e8c25a';
    ctx.fillStyle = '#e8c25a';
    ctx.beginPath();
    ctx.arc(16, 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(16, 18, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#241d18';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(23, 24);
    ctx.lineTo(40, 41);
    ctx.moveTo(34, 35);
    ctx.lineTo(40, 31);
    ctx.moveTo(38, 39);
    ctx.lineTo(43, 35);
    ctx.stroke();
  } else if (id === 'oil') {
    ctx.strokeStyle = '#f4ead2';
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(26, 6);
    ctx.lineTo(26, 12);
    ctx.lineTo(20, 16);
    ctx.bezierCurveTo(12, 24, 12, 38, 20, 44);
    ctx.lineTo(32, 44);
    ctx.bezierCurveTo(40, 38, 40, 24, 32, 16);
    ctx.lineTo(26, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(20, 34);
    ctx.quadraticCurveTo(26, 28, 32, 34);
    ctx.quadraticCurveTo(32, 42, 26, 42);
    ctx.quadraticCurveTo(20, 42, 20, 34);
    ctx.fill();
  } else if (id === 'flint') {
    ctx.fillStyle = '#8d97a3';
    ctx.strokeStyle = '#5a636e';
    ctx.beginPath();
    ctx.moveTo(10, 40);
    ctx.lineTo(18, 14);
    ctx.lineTo(34, 10);
    ctx.lineTo(44, 26);
    ctx.lineTo(36, 42);
    ctx.lineTo(20, 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e8eef4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(18, 18);
    ctx.lineTo(30, 14);
    ctx.moveTo(22, 26);
    ctx.lineTo(36, 24);
    ctx.stroke();
  }
  ctx.restore();
}
