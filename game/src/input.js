// input.js — mouse and keyboard into garden actions.
// One job: turn a click on a bed (or a key) into plant / water / harvest /
// clear, with a burst of droplets or sparkles so the action answers at
// once. It never owns state or drawing — it calls the rules in state.js,
// the sounds in audio.js, and asks main.js to refresh the panels.

import { CROPS } from './crops.js';
import { clearPlot, harvestPlot, plantSeed, plotIsMature, waterPlot } from './state.js';
import { soundCoin, soundError, soundHarvest, soundPlant, soundWater } from './audio.js';

export function burstDrops(fx, x, y, n = 10) {
  for (let i = 0; i < n; i++) {
    fx.particles.push({
      kind: 'drop',
      x: x + (Math.random() - 0.5) * 26,
      y: y - 6,
      vx: (Math.random() - 0.5) * 20,
      vy: 60 + Math.random() * 60,
      life: 0.55,
      maxLife: 0.55,
    });
  }
}

export function burstSparks(fx, x, y, n = 12) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    fx.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * 40,
      vy: Math.sin(a) * 40 - 20,
      life: 0.7,
      maxLife: 0.7,
    });
  }
}

export function floatText(fx, x, y, text) {
  fx.particles.push({ kind: 'text', x, y, vx: 0, vy: -28, life: 1.1, maxLife: 1.1, text });
}

/** Apply the selected tool to one plot; returns true when it did something. */
export function applyTool(state, fx, plotIndex, rect, onChange) {
  const plot = state.plots[plotIndex];
  if (!plot) return false;
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const tool = state.selectedTool;
  if (tool === 'seed') {
    const crop = CROPS[state.selectedSeed];
    if (state.seeds[state.selectedSeed] <= 0) {
      floatText(fx, cx, rect.y + 14, `No ${crop.name} seeds — buy more!`);
      soundError();
      return false;
    }
    if (plantSeed(state, plotIndex, state.selectedSeed)) {
      burstSparks(fx, cx, cy, 6);
      floatText(fx, cx, rect.y + 14, `${crop.icon} ${crop.name} planted`);
      soundPlant();
      onChange();
      return true;
    }
    floatText(fx, cx, rect.y + 14, 'Bed is taken');
    soundError();
    return false;
  }
  if (tool === 'water') {
    if (waterPlot(state, plotIndex)) {
      burstDrops(fx, cx, cy);
      soundWater();
      onChange();
      return true;
    }
    if (plot.crop === null) {
      floatText(fx, cx, rect.y + 14, 'Nothing planted here yet');
    } else if (plot.wilted) {
      floatText(fx, cx, rect.y + 14, 'Wilted — shovel it out');
    } else {
      floatText(fx, cx, rect.y + 14, 'Soil is soaked already');
    }
    soundError();
    return false;
  }
  if (tool === 'harvest') {
    const crop = harvestPlot(state, plotIndex);
    if (crop) {
      burstSparks(fx, cx, cy);
      floatText(fx, cx, rect.y + 14, `+${crop.sellPrice} coins`);
      soundHarvest();
      soundCoin();
      onChange();
      return true;
    }
    if (plot.crop === null) {
      floatText(fx, cx, rect.y + 14, 'Nothing to pick here');
    } else if (plot.wilted) {
      floatText(fx, cx, rect.y + 14, 'Wilted — shovel it out');
    } else {
      floatText(fx, cx, rect.y + 14, 'Not ripe yet — keep watering');
    }
    soundError();
    return false;
  }
  // Shovel.
  if (clearPlot(state, plotIndex)) {
    burstSparks(fx, cx, cy, 5);
    soundPlant();
    onChange();
    return true;
  }
  floatText(fx, cx, rect.y + 14, 'Bed is already empty');
  soundError();
  return false;
}

/** Which plot, if any, a canvas point falls in. */
export function plotAt(layout, x, y) {
  for (let i = 0; i < layout.plots.length; i++) {
    const r = layout.plots[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

/** Human words for a plot, for the status line under the garden. */
export function describePlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot) return '';
  if (plot.crop === null) return `Bed ${plotIndex + 1}: empty soil — plant a seed here.`;
  const crop = CROPS[plot.crop];
  if (plot.wilted) return `Bed ${plotIndex + 1}: wilted ${crop.name} — clear it with the shovel.`;
  const stage = plotIsMature(plot)
    ? 'ripe and ready to harvest!'
    : `${plot.progress}/${crop.growDays} days grown`;
  const water = plot.water === 0 ? 'dry soil' : plot.water === 1 ? 'damp soil' : 'soaked soil';
  return `Bed ${plotIndex + 1}: ${crop.name} — ${stage}, ${water}.`;
}
