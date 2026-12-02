// render.js — everything the garden looks like.
// One job: draw the garden on the canvas. Beds, soil that darkens when wet,
// one recognisable plant per crop at every growth stage, the tool in hand
// (the watering can rides the cursor), and the little bursts of feedback
// (droplets, sparkles, floating "+coins") that make actions answer at once.

import { CROPS, growthStage, seasonOf } from './crops.js';
import { MAX_WATER, plotIsMature } from './state.js';

export const PLOT_COLS = 4;
export const PLOT_ROWS = 3;

/** Plot rectangles for a canvas of this size; beds keep a wooden frame. */
export function computeLayout(width, height) {
  const padX = 26;
  const padTop = 18;
  const bedGap = 16;
  const plotGap = 10;
  const bedW = (width - padX * 2 - (PLOT_COLS - 1) * plotGap) / PLOT_COLS;
  const bedH = (height - padTop - 34 - (PLOT_ROWS - 1) * bedGap) / PLOT_ROWS;
  const plots = [];
  for (let r = 0; r < PLOT_ROWS; r++) {
    for (let c = 0; c < PLOT_COLS; c++) {
      plots.push({
        x: padX + c * (bedW + plotGap),
        y: padTop + r * (bedH + bedGap),
        w: bedW,
        h: bedH,
      });
    }
  }
  return { plots, padTop, bedW, bedH };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One plant, drawn for its crop and growth stage (0 seed … 3 mature). */
export function drawPlant(ctx, crop, stage, cx, baseY, s, time, wilted) {
  const sway = Math.sin(time / 700 + cx) * (stage >= 2 ? 1.5 : 0);
  ctx.save();
  ctx.translate(sway, 0);
  if (wilted) {
    ctx.strokeStyle = '#8a7a5a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx - 6, baseY - s * 0.28, cx - 12, baseY - s * 0.22);
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + 6, baseY - s * 0.3, cx + 13, baseY - s * 0.2);
    ctx.stroke();
    ctx.fillStyle = '#a08c5f';
    ellipse(ctx, cx - 12, baseY - s * 0.2, 5, 3);
    ellipse(ctx, cx + 13, baseY - s * 0.18, 5, 3);
    ctx.restore();
    return;
  }
  if (stage === 0) {
    ctx.fillStyle = '#5d4037';
    ellipse(ctx, cx - 4, baseY - 2, 2.6, 2);
    ellipse(ctx, cx + 4, baseY - 2, 2.6, 2);
    ellipse(ctx, cx, baseY - 5, 2.6, 2);
    ctx.restore();
    return;
  }
  if (stage === 1) {
    leaf(ctx, cx, baseY, s * 0.34, -0.7, crop.leaf);
    leaf(ctx, cx, baseY, s * 0.34, -2.4, crop.leaf);
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx, baseY - s * 0.16);
    ctx.stroke();
    ctx.restore();
    return;
  }
  // stage 2 (growing) and 3 (mature) share a stem; fruit only when mature.
  const tall = crop.id === 'sunflower' ? 1.35 : crop.id === 'pumpkin' ? 0.62 : 1;
  const h = s * 0.62 * tall;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.lineTo(cx, baseY - h);
  ctx.stroke();
  leaf(ctx, cx, baseY - h * 0.45, s * 0.42, -0.6, crop.leaf);
  leaf(ctx, cx, baseY - h * 0.6, s * 0.42, -2.5, crop.leaf);
  if (crop.id === 'pumpkin') {
    leaf(ctx, cx - s * 0.2, baseY - 2, s * 0.5, -2.9, crop.leaf);
    leaf(ctx, cx + s * 0.2, baseY - 2, s * 0.5, -0.25, crop.leaf);
  }
  if (stage === 2) {
    // A bud: the promise of fruit, not fruit yet.
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, cx, baseY - h - 2, 4, 4);
    ctx.restore();
    return;
  }
  // Mature fruit, one silhouette per crop.
  if (crop.id === 'tomato') {
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, cx - 9, baseY - h * 0.62, 6.5, 6);
    ellipse(ctx, cx + 9, baseY - h * 0.8, 6.5, 6);
    ellipse(ctx, cx, baseY - h - 3, 7, 6.5);
    ctx.fillStyle = '#7ed957';
    ellipse(ctx, cx, baseY - h - 8, 3, 2);
  } else if (crop.id === 'carrot') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.moveTo(cx - 6, baseY - 4);
    ctx.lineTo(cx + 6, baseY - 4);
    ctx.lineTo(cx, baseY + 4);
    ctx.closePath();
    ctx.fill();
    leaf(ctx, cx, baseY - 6, s * 0.36, -0.9, crop.leaf);
    leaf(ctx, cx, baseY - 6, s * 0.36, -2.2, crop.leaf);
  } else if (crop.id === 'sunflower') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.fillStyle = crop.fruit;
      ellipse(ctx, cx + Math.cos(a) * 11, baseY - h - 6 + Math.sin(a) * 11, 5, 5);
    }
    ctx.fillStyle = '#6b4423';
    ellipse(ctx, cx, baseY - h - 6, 9, 9);
  } else if (crop.id === 'strawberry') {
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, cx - 8, baseY - h * 0.55, 5, 6);
    ellipse(ctx, cx + 8, baseY - h * 0.7, 5, 6);
    ellipse(ctx, cx, baseY - h * 0.4, 5, 6);
  } else if (crop.id === 'pumpkin') {
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, cx, baseY - 8, 16, 12);
    ctx.fillStyle = '#d97b2f';
    ctx.fillRect(cx - 1, baseY - 22, 3, 6);
  } else {
    // Lettuce: a full leafy head.
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, cx, baseY - 10, 15, 10);
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, cx - 8, baseY - 8, 8, 6);
    ellipse(ctx, cx + 8, baseY - 8, 8, 6);
  }
  ctx.restore();
}

/** The watering can, drawn in hand at the cursor. */
export function drawWateringCan(ctx, x, y, scale, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#3f8fd2';
  ctx.strokeStyle = '#2b6ea8';
  ctx.lineWidth = 2;
  roundRect(ctx, -14, -8, 28, 20, 5);
  ctx.fill();
  ctx.stroke();
  // Spout, tipped down so the water falls.
  ctx.beginPath();
  ctx.moveTo(12, -2);
  ctx.lineTo(26, 4);
  ctx.lineTo(26, 10);
  ctx.lineTo(12, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Rose head.
  ctx.fillStyle = '#2b6ea8';
  ellipse(ctx, 27, 12, 4.5, 3.5);
  // Handle.
  ctx.beginPath();
  ctx.arc(-14, 2, 8, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ellipse(ctx, 0, -11, 4, 2.5);
  ctx.restore();
}

function drawTrowel(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.lineTo(4, -4);
  ctx.stroke();
  ctx.fillStyle = '#c9ced6';
  ctx.beginPath();
  ctx.moveTo(4, -4);
  ctx.quadraticCurveTo(16, -14, 20, -4);
  ctx.quadraticCurveTo(14, 4, 4, -4);
  ctx.fill();
  ctx.restore();
}

function drawHand(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#f2c79b';
  ctx.strokeStyle = '#c98f5f';
  ctx.lineWidth = 1.5;
  roundRect(ctx, -8, -6, 16, 18, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2c79b';
  ellipse(ctx, -5, -9, 3, 5);
  ellipse(ctx, 0, -11, 3, 5.5);
  ellipse(ctx, 5, -9, 3, 5);
  ctx.restore();
}

function drawShovel(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(0, -6);
  ctx.stroke();
  ctx.fillStyle = '#9aa1ab';
  ctx.beginPath();
  ctx.moveTo(-7, -6);
  ctx.lineTo(7, -6);
  ctx.lineTo(4, -16);
  ctx.lineTo(-4, -16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The tool in hand, drawn at the pointer. */
export function drawCursorTool(ctx, tool, x, y, pouring) {
  if (tool === 'water') drawWateringCan(ctx, x, y, 1.15, pouring ? 0.5 : 0.12);
  else if (tool === 'seed') drawTrowel(ctx, x, y, 1.15);
  else if (tool === 'harvest') drawHand(ctx, x, y, 1.15);
  else drawShovel(ctx, x, y, 1.15);
}

/** One bed: wooden frame, soil (darker when wet), plant, ripe glow. */
function drawPlot(ctx, plot, rect, index, state, time, hover) {
  const crop = plot.crop ? CROPS[plot.crop] : null;
  // Wooden bed frame.
  ctx.fillStyle = '#a9743f';
  roundRect(ctx, rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 10);
  ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(rect.x - 4, rect.y - 4, rect.w + 8, 4);
  // Soil: dry tan, damp dark, soaked darker still, with a blue hint.
  const wet = plot.water / MAX_WATER;
  const base = 122 - wet * 52;
  ctx.fillStyle = `rgb(${Math.round(base + 18)}, ${Math.round(84 - wet * 26)}, ${Math.round(48 - wet * 12)})`;
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 7);
  ctx.fill();
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(rect.x + 8, rect.y + (rect.h / 3) * i);
    ctx.lineTo(rect.x + rect.w - 8, rect.y + (rect.h / 3) * i);
    ctx.stroke();
  }
  if (crop) {
    const cx = rect.x + rect.w / 2;
    const baseY = rect.y + rect.h - 14;
    const stage = growthStage(crop, plot.progress);
    if (plotIsMature(plot)) {
      // A soft golden pulse says "pick me".
      const pulse = 0.25 + 0.12 * Math.sin(time / 350);
      ctx.fillStyle = `rgba(255, 214, 64, ${pulse})`;
      roundRect(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 6);
      ctx.fill();
    }
    drawPlant(ctx, crop, stage, cx, baseY, Math.min(rect.w, rect.h) * 0.52, time, plot.wilted);
  }
  if (plot.water > 0 && crop) {
    ctx.fillStyle = '#4db2ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('💧'.repeat(plot.water), rect.x + 6, rect.y + 16);
  }
  if (plot.wilted) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WILTED — shovel it out', rect.x + rect.w / 2, rect.y + 16);
  }
  // Bed number, quiet in the corner.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(index + 1), rect.x + rect.w - 6, rect.y + rect.h - 6);
  if (hover) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    roundRect(ctx, rect.x - 1, rect.y - 1, rect.w + 2, rect.h + 2, 8);
    ctx.stroke();
  }
}

export function drawGarden(ctx, state, layout, fx, pointer, time) {
  const { width, height } = ctx.canvas;
  const season = seasonOf(state.day);
  // Sky: a soft wash that shifts with the season.
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, season.sky);
  grad.addColorStop(1, '#fdf6e3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  // A few drifting clouds and the season sun.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const cx1 = (time / 60) % (width + 200) - 100;
  ellipse(ctx, cx1, 26, 34, 12);
  ellipse(ctx, cx1 + 22, 30, 26, 10);
  ellipse(ctx, width - cx1 * 0.4, 44, 28, 10);
  ctx.fillStyle = season.id === 'winter' ? '#eef4f8' : '#ffd94d';
  ellipse(ctx, width - 44, 40, 20, 20);
  // Beds.
  layout.plots.forEach((rect, i) => {
    drawPlot(ctx, state.plots[i], rect, i, state, time, pointer.hover === i);
  });
  // Particles: droplets, sparkles, floating text.
  for (const p of fx.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'drop') {
      ctx.fillStyle = `rgba(77, 178, 255, ${a})`;
      ellipse(ctx, p.x, p.y, 2.5, 4);
    } else if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255, 214, 64, ${a})`;
      ellipse(ctx, p.x, p.y, 3, 3);
    } else if (p.kind === 'text') {
      ctx.fillStyle = `rgba(46, 125, 50, ${a})`;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    }
  }
  // The tool in hand rides the pointer (never drawn off-canvas).
  if (pointer.inside) {
    drawCursorTool(ctx, state.selectedTool, pointer.x, pointer.y, pointer.pouring);
    if (state.selectedTool === 'water' && pointer.pouring) {
      ctx.fillStyle = 'rgba(77, 178, 255, 0.8)';
      for (let i = 0; i < 5; i++) {
        ellipse(ctx, pointer.x + 26 + i * 3, pointer.y + 16 + i * 7, 2, 3.5);
      }
    }
  }
}
