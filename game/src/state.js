// state.js — the garden's state and its rules.
// One job: what a garden IS and what a day DOES to it. No drawing here,
// no input here — just plots, seeds, coins, water and the overnight rules
// (moisture carries between days; a watered crop grows; a ripe crop left
// three days wilts; out-of-season crops need soaked soil to grow at all).

import { CROPS, DAYS_PER_YEAR, cropInSeason } from './crops.js';

export const PLOT_COUNT = 12;
export const START_COINS = 30;
export const GOAL_COINS = 150;
export const GOAL_DAY = 30; // end of Autumn: earn the goal by then
export const MAX_WATER = 2;
export const WILT_AFTER_DAYS = 3;

export const TOOLS = {
  seed: { id: 'seed', name: 'Seed Pouch', key: '1' },
  water: { id: 'water', name: 'Watering Can', key: '2' },
  harvest: { id: 'harvest', name: 'Harvest Hand', key: '3' },
  shovel: { id: 'shovel', name: 'Shovel', key: '4' },
};

function emptyPlot() {
  return { crop: null, progress: 0, water: 0, ripeDays: 0, wilted: false };
}

export function createGarden() {
  const seeds = {};
  const harvest = {};
  for (const crop of Object.values(CROPS)) {
    seeds[crop.id] = 0;
    harvest[crop.id] = 0;
  }
  seeds.lettuce = 2;
  seeds.carrot = 2;
  seeds.strawberry = 2;
  return {
    day: 1,
    coins: START_COINS,
    earned: 0,
    seeds,
    harvest,
    plots: Array.from({ length: PLOT_COUNT }, emptyPlot),
    selectedTool: 'water',
    selectedSeed: 'carrot',
    goalReached: false,
    yearDone: false,
    planted: 0,
    watered: 0,
    harvested: 0,
    log: ['Welcome to Sunnybrook Garden! Plant a seed, water it, harvest it.'],
  };
}

export function logLine(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.length = 6;
}

export function plotIsMature(plot) {
  return plot.crop !== null && !plot.wilted && plot.progress >= CROPS[plot.crop].growDays;
}

export function buySeed(state, cropId) {
  const crop = CROPS[cropId];
  if (!crop || state.coins < crop.seedCost) return false;
  state.coins -= crop.seedCost;
  state.seeds[cropId] += 1;
  logLine(state, `Bought 1 ${crop.name} seed for ${crop.seedCost} coins.`);
  return true;
}

export function plantSeed(state, plotIndex, cropId) {
  const plot = state.plots[plotIndex];
  const crop = CROPS[cropId];
  if (!plot || !crop || plot.crop !== null) return false;
  if (state.seeds[cropId] <= 0) return false;
  state.seeds[cropId] -= 1;
  plot.crop = cropId;
  plot.progress = 0;
  plot.water = 0;
  plot.ripeDays = 0;
  plot.wilted = false;
  state.planted += 1;
  logLine(state, `Planted ${crop.name} in bed ${plotIndex + 1}.`);
  return true;
}

export function waterPlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || plot.crop === null || plot.wilted) return false;
  if (plot.water >= MAX_WATER) return false;
  plot.water += 1;
  state.watered += 1;
  return true;
}

export function harvestPlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || !plotIsMature(plot)) return null;
  const crop = CROPS[plot.crop];
  state.coins += crop.sellPrice;
  state.earned += crop.sellPrice;
  state.harvest[plot.crop] += 1;
  state.harvested += 1;
  state.plots[plotIndex] = emptyPlot();
  logLine(state, `Harvested ${crop.name} (+${crop.sellPrice} coins).`);
  if (!state.goalReached && state.earned >= GOAL_COINS) {
    state.goalReached = true;
    logLine(state, `Goal reached — ${GOAL_COINS} coins earned!`);
  }
  return crop;
}

export function clearPlot(state, plotIndex) {
  const plot = state.plots[plotIndex];
  if (!plot || (plot.crop === null && !plot.wilted)) return false;
  const name = plot.crop ? CROPS[plot.crop].name : 'weeds';
  state.plots[plotIndex] = emptyPlot();
  logLine(state, `Cleared ${name} from bed ${plotIndex + 1}.`);
  return true;
}

/**
 * Overnight rules, run once per End Day. Returns a summary for the
 * day-end card: how many crops grew, ripened, wilted, and which.
 */
export function endDay(state) {
  const summary = { grew: [], ripened: [], wilted: [], day: state.day };
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i];
    if (plot.crop === null || plot.wilted) continue;
    const crop = CROPS[plot.crop];
    const wasMature = plot.progress >= crop.growDays;
    const before = plot.progress;
    if (plot.water > 0) {
      // In season a drink is enough; out of season only soaked soil grows.
      if (cropInSeason(crop, state.day) || plot.water >= MAX_WATER) {
        plot.progress += 1;
      }
      plot.water -= 1; // moisture drains by one overnight, the rest carries
    }
    const mature = plot.progress >= crop.growDays;
    if (!wasMature && mature) {
      summary.ripened.push(crop.name);
    } else if (!wasMature && plot.progress > before) {
      summary.grew.push(crop.name);
    }
    if (mature) {
      plot.ripeDays += 1;
      if (plot.ripeDays >= WILT_AFTER_DAYS) {
        plot.wilted = true;
        summary.wilted.push(crop.name);
      }
    }
  }
  state.day += 1;
  if (state.day > DAYS_PER_YEAR) state.yearDone = true;
  return summary;
}

/** Coins still needed for the goal, and days left to earn them in. */
export function goalStatus(state) {
  return {
    earned: state.earned,
    goal: GOAL_COINS,
    left: Math.max(0, GOAL_COINS - state.earned),
    daysLeft: Math.max(0, GOAL_DAY - state.day + 1),
  };
}
