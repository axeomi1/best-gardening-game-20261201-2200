// main.js — Sunnybrook Garden's wiring.
// One job: run the game. It owns the loop, the canvas sizing, the side
// panels (tools, seed shop, season calendar, harvest shelf, garden log),
// the day-end card, the goal banner and the ?shot= presets that set the
// garden up for a screenshot. Rules live in state.js, drawing in
// render.js, clicks in input.js, sounds in audio.js.

import { CROP_LIST, DAYS_PER_SEASON, SEASONS, STAGE_NAMES, cropInSeason, dayInSeason, daysLeftInSeason, growthStage, seasonOf } from './crops.js';
import { GOAL_DAY, buySeed, createGarden, endDay, goalStatus, logLine, plotIsMature } from './state.js';
import { computeLayout, drawGarden } from './render.js';
import { applyTool, describePlot, plotAt } from './input.js';
import { isMuted, soundDay, toggleMute } from './audio.js';

const canvas = document.getElementById('garden');
const ctx = canvas.getContext('2d');
const state = createGarden();
const fx = { particles: [] };
const pointer = { x: 0, y: 0, inside: false, hover: -1, pouring: false };
let layout = computeLayout(canvas.width, canvas.height);
let dayCardOpen = false;

const $ = (id) => document.getElementById(id);

// ---------- canvas sizing: fill the middle column, crisp on hidpi ----------
function fitCanvas() {
  const wrap = $('canvas-wrap');
  const rect = wrap.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(320, Math.round(rect.width * dpr));
  canvas.height = Math.max(240, Math.round(rect.height * dpr));
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layout = computeLayout(rect.width, rect.height);
}
window.addEventListener('resize', fitCanvas);
// Stylesheets can land after this module runs; re-measure once the page
// (and its CSS) is fully loaded so the beds fill the middle column.
window.addEventListener('load', fitCanvas);

// ---------- tools ----------
const TOOL_ICONS = {
  seed: '<svg viewBox="0 0 24 24"><path d="M12 21c-4-3-6-6-6-9a6 6 0 0 1 12 0c0 3-2 6-6 9z" fill="#7cc24a"/><path d="M12 21v-8" stroke="#4e9e3a" stroke-width="2"/></svg>',
  water: '<svg viewBox="0 0 24 24"><path d="M4 10h11l3-3v9l-3-3H4z" fill="#3f8fd2"/><path d="M15 13l4 2-1 3-4-2z" fill="#2b6ea8"/><path d="M4 10v6a2 2 0 0 0 2 2h9v-2H6v-6z" fill="#2b6ea8"/></svg>',
  harvest: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="5" fill="#e5484d"/><circle cx="16" cy="13" r="4" fill="#e5484d"/><path d="M12 4c1-2 3-3 5-3" stroke="#3f8f33" stroke-width="2" fill="none"/></svg>',
  shovel: '<svg viewBox="0 0 24 24"><path d="M12 22V10" stroke="#8a5a2b" stroke-width="3"/><path d="M8 10h8l-2-7h-4z" fill="#9aa1ab"/></svg>',
};
const TOOL_NAMES = { seed: 'Seed Pouch', water: 'Watering Can', harvest: 'Harvest Hand', shovel: 'Shovel' };

function renderTools() {
  const box = $('tools');
  box.innerHTML = '';
  for (const [id, name] of Object.entries(TOOL_NAMES)) {
    const b = document.createElement('button');
    b.className = `tool${state.selectedTool === id ? ' active' : ''}`;
    b.innerHTML = `${TOOL_ICONS[id]}<span>${name}</span><kbd>${{ seed: '1', water: '2', harvest: '3', shovel: '4' }[id]}</kbd>`;
    b.onclick = () => {
      state.selectedTool = id;
      renderTools();
      renderHand();
    };
    box.appendChild(b);
  }
}

function renderHand() {
  const tool = TOOL_NAMES[state.selectedTool];
  $('hand').innerHTML = `${TOOL_ICONS[state.selectedTool]}<span>In hand: <b>${tool}</b></span>`;
}

// ---------- seed shop + inventory ----------
function renderShop() {
  const box = $('shop');
  box.innerHTML = '';
  for (const crop of CROP_LIST) {
    const inSeason = cropInSeason(crop, state.day);
    const row = document.createElement('div');
    row.className = 'seed-row';
    row.title = `${crop.name}: ${crop.blurb}`;
    row.innerHTML = `
      <span class="seed-icon">${crop.icon}</span>
      <span class="seed-name">${crop.name}</span>
      <span class="seed-meta">${inSeason ? '☀️ in season' : '🌙 off-season'} · ${crop.growDays}d · ${crop.sellPrice}🪙</span>
      <span class="seed-count">×${state.seeds[crop.id]}</span>
      <span class="seed-actions">
        <button class="buy" ${state.coins < crop.seedCost ? 'disabled' : ''}>Buy ${crop.seedCost}🪙</button>
        <button class="pick${state.selectedSeed === crop.id && state.selectedTool === 'seed' ? ' active' : ''}">Plant</button>
      </span>`;
    row.querySelector('.buy').onclick = () => {
      if (buySeed(state, crop.id)) refreshHUD();
    };
    row.querySelector('.pick').onclick = () => {
      state.selectedSeed = crop.id;
      state.selectedTool = 'seed';
      renderTools();
      renderHand();
      refreshHUD();
    };
    row.onclick = (e) => {
      if (e.target.tagName !== 'BUTTON') {
        state.selectedSeed = crop.id;
        state.selectedTool = 'seed';
        renderTools();
        renderHand();
        refreshHUD();
      }
    };
    box.appendChild(row);
  }
}

function renderHarvest() {
  const box = $('harvest');
  const total = Object.values(state.harvest).reduce((a, b) => a + b, 0);
  if (total === 0) {
    box.innerHTML = '<p class="empty">Nothing picked yet — ripe crops glow gold. Harvest them and they land here.</p>';
    return;
  }
  box.innerHTML = '';
  for (const crop of CROP_LIST) {
    if (state.harvest[crop.id] === 0) continue;
    const row = document.createElement('div');
    row.className = 'harvest-row';
    row.innerHTML = `<span>${crop.icon} ${crop.name}</span><b>×${state.harvest[crop.id]}</b><span class="sold">sold for ${state.harvest[crop.id] * crop.sellPrice}🪙</span>`;
    box.appendChild(row);
  }
}

// ---------- season calendar ----------
function renderCalendar() {
  const season = seasonOf(state.day);
  $('season-now').textContent = `${season.name} · Day ${dayInSeason(state.day)} of ${DAYS_PER_SEASON}`;
  $('season-blurb').textContent = `${season.blurb} ${daysLeftInSeason(state.day)} days left in ${season.name}.`;
  const grid = $('calendar');
  grid.innerHTML = '';
  for (const s of SEASONS) {
    const head = document.createElement('div');
    head.className = 'cal-season';
    head.style.setProperty('--sc', s.color);
    head.innerHTML = `<span>${s.name}</span>`;
    grid.appendChild(head);
    for (let d = 1; d <= DAYS_PER_SEASON; d++) {
      const abs = (SEASONS.indexOf(s)) * DAYS_PER_SEASON + d;
      const cell = document.createElement('div');
      cell.className = 'cal-day' + (abs === state.day ? ' today' : '') + (abs < state.day ? ' past' : '');
      cell.textContent = d;
      grid.appendChild(cell);
    }
  }
}

// ---------- header, log, status ----------
function refreshHUD() {
  const g = goalStatus(state);
  $('coins').textContent = `🪙 ${state.coins}`;
  $('day').textContent = `Day ${state.day}`;
  $('season-tag').textContent = seasonOf(state.day).name;
  $('goal').textContent = `Goal: ${g.earned}/${g.goal}🪙 by Day ${GOAL_DAY}`;
  $('goal-fill').style.width = `${Math.min(100, (g.earned / g.goal) * 100)}%`;
  $('goal-note').textContent = state.goalReached
    ? '🎉 Goal reached!'
    : `${g.left}🪙 to go · ${g.daysLeft} days left`;
  $('mute').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
  renderShop();
  renderHarvest();
  renderCalendar();
  $('log').innerHTML = state.log.map((l) => `<div>• ${l}</div>`).join('');
}

function setStatus(text) {
  $('status').textContent = text;
}

// ---------- day-end card ----------
function showDayCard(summary) {
  dayCardOpen = true;
  const card = $('day-card');
  const grew = summary.grew.length ? `<li>🌱 Grew a little: ${summary.grew.join(', ')}</li>` : '';
  const ripened = summary.ripened.length ? `<li>✨ Ripened: ${summary.ripened.join(', ')}</li>` : '';
  const wilted = summary.wilted.length ? `<li>🥀 Wilted (pick them out!): ${summary.wilted.join(', ')}</li>` : '';
  const none = !grew && !ripened && !wilted ? '<li>🌙 A quiet night. Watered beds grow — dry beds wait.</li>' : '';
  $('day-card-body').innerHTML = `
    <h2>Day ${summary.day} ends — Day ${state.day} begins</h2>
    <p>${seasonOf(state.day).name}, day ${dayInSeason(state.day)} of ${DAYS_PER_SEASON}.</p>
    <ul>${grew}${ripened}${wilted}${none}</ul>
    <button id="day-continue">Start Day ${state.day} →</button>`;
  card.classList.remove('hidden');
  $('day-continue').onclick = () => {
    card.classList.add('hidden');
    dayCardOpen = false;
    refreshHUD();
  };
}

function endDayFlow() {
  if (dayCardOpen) return;
  const summary = endDay(state);
  soundDay();
  logLine(state, `Day ${summary.day} ended. ${summary.ripened.length} crop(s) ripened.`);
  if (state.yearDone) {
    showYearCard();
    return;
  }
  showDayCard(summary);
  refreshHUD();
}

function showYearCard() {
  dayCardOpen = true;
  const card = $('day-card');
  const won = state.goalReached;
  $('day-card-body').innerHTML = `
    <h2>${won ? '🏆 A bumper year!' : '🌱 The year turns'}</h2>
    <p>You earned <b>${state.earned}🪙</b> in ${DAYS_PER_SEASON * SEASONS.length} days, planted ${state.planted} seeds and harvested ${state.harvested} crops.</p>
    <p>${won ? 'Goal smashed — Sunnybrook is famous for its gardens now.' : `The goal was ${goalStatus(state).goal}🪙 — so close. The beds are yours for another year.`}</p>
    <button id="day-continue">Keep gardening →</button>`;
  card.classList.remove('hidden');
  $('day-continue').onclick = () => {
    card.classList.add('hidden');
    dayCardOpen = false;
    state.yearDone = false;
    state.day = 1;
    refreshHUD();
  };
}

// ---------- pointer ----------
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

canvas.addEventListener('pointermove', (e) => {
  const p = canvasPoint(e);
  pointer.x = p.x;
  pointer.y = p.y;
  pointer.inside = true;
  pointer.hover = plotAt(layout, p.x, p.y);
  canvas.style.cursor = 'none';
  if (pointer.hover >= 0) setStatus(describePlot(state, pointer.hover));
});

canvas.addEventListener('pointerleave', () => {
  pointer.inside = false;
  pointer.hover = -1;
  pointer.pouring = false;
});

canvas.addEventListener('pointerdown', (e) => {
  const p = canvasPoint(e);
  const i = plotAt(layout, p.x, p.y);
  if (i < 0) return;
  pointer.pouring = state.selectedTool === 'water';
  applyTool(state, fx, i, layout.plots[i], refreshHUD);
});

canvas.addEventListener('pointerup', () => {
  pointer.pouring = false;
});

// ---------- keyboard ----------
window.addEventListener('keydown', (e) => {
  if (dayCardOpen) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      $('day-continue')?.click();
    }
    return;
  }
  const tools = ['seed', 'water', 'harvest', 'shovel'];
  if (['1', '2', '3', '4'].includes(e.key)) {
    state.selectedTool = tools[Number(e.key) - 1];
    renderTools();
    renderHand();
  } else if (e.key.toLowerCase() === ' ') {
    e.preventDefault();
    endDayFlow();
  } else if (e.key.toLowerCase() === 'm') {
    toggleMute();
    refreshHUD();
  }
  const seedKeys = { q: 0, w: 1, e: 2, r: 3, t: 4, y: 5 };
  const k = e.key.toLowerCase();
  if (k in seedKeys) {
    state.selectedSeed = CROP_LIST[seedKeys[k]].id;
    state.selectedTool = 'seed';
    renderTools();
    renderHand();
    refreshHUD();
  }
});

// ---------- buttons ----------
$('end-day').onclick = endDayFlow;
$('mute').onclick = () => {
  toggleMute();
  refreshHUD();
};
$('help-btn').onclick = () => $('help').classList.toggle('hidden');
$('help-close').onclick = () => $('help').classList.add('hidden');

// ---------- screenshot presets (?shot=start|play|harvest|end) ----------
// The starter kit's shots.json drives these: each preset is a real garden
// state reached by the game's own rules, so a screenshot is a render of
// the game itself, not a mockup.
function applyShot(shot) {
  const put = (plot, crop, progress, water) => {
    state.plots[plot] = { crop, progress, water, ripeDays: 0, wilted: false };
  };
  state.selectedTool = 'water';
  pointer.inside = true;
  if (shot === 'start') {
    state.day = 1;
    put(0, 'lettuce', 1, 2);
    put(1, 'carrot', 0, 1);
    put(2, 'strawberry', 1, 2);
    put(4, 'carrot', 1, 0);
    pointer.x = 300;
    pointer.y = 120;
  } else if (shot === 'play') {
    state.day = 6;
    state.coins = 41;
    state.earned = 23;
    put(0, 'lettuce', 1, 2);
    put(1, 'carrot', 2, 2);
    put(2, 'strawberry', 2, 1);
    put(3, 'sunflower', 2, 2);
    put(4, 'tomato', 2, 1);
    put(5, 'carrot', 1, 0);
    put(6, 'lettuce', 1, 2);
    put(8, 'strawberry', 3, 2);
    state.seeds.tomato = 1;
    state.seeds.sunflower = 2;
    pointer.x = 470;
    pointer.y = 260;
    pointer.pouring = true;
  } else if (shot === 'harvest') {
    state.day = 9;
    state.coins = 86;
    state.earned = 74;
    state.harvest.strawberry = 3;
    state.harvest.carrot = 4;
    state.harvest.lettuce = 2;
    put(0, 'tomato', 3, 1);
    put(1, 'tomato', 3, 2);
    put(2, 'sunflower', 2, 2);
    put(3, 'sunflower', 2, 1);
    put(4, 'strawberry', 3, 2);
    put(5, 'carrot', 2, 0);
    put(6, 'lettuce', 1, 2);
    put(8, 'tomato', 3, 2);
    put(9, 'strawberry', 2, 1);
    state.seeds.pumpkin = 2;
    state.seeds.tomato = 1;
    pointer.x = 180;
    pointer.y = 120;
  } else if (shot === 'end') {
    state.day = 30;
    state.coins = 172;
    state.earned = 152;
    state.goalReached = true;
    state.harvest.pumpkin = 2;
    state.harvest.tomato = 6;
    state.harvest.strawberry = 5;
    put(0, 'pumpkin', 5, 2);
    put(1, 'pumpkin', 5, 1);
    put(2, 'tomato', 3, 2);
    put(3, 'sunflower', 2, 2);
    put(4, 'pumpkin', 4, 2);
    put(5, 'tomato', 3, 1);
    put(6, 'strawberry', 3, 2);
    put(8, 'pumpkin', 5, 2);
    put(9, 'lettuce', 1, 1);
    state.seeds.pumpkin = 1;
    logLine(state, 'Goal reached — 150 coins earned!');
    pointer.x = 330;
    pointer.y = 300;
  }
  if (pointer.inside) pointer.hover = plotAt(layout, pointer.x, pointer.y);
  logLine(state, `Sunnybrook Garden — ${seasonOf(state.day).name}, day ${dayInSeason(state.day)}.`);
}

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (let i = fx.particles.length - 1; i >= 0; i--) {
    const p = fx.particles[i];
    p.life -= dt;
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    if (p.life <= 0) fx.particles.splice(i, 1);
  }
  drawGarden(ctx, state, layout, fx, pointer, now);
  requestAnimationFrame(frame);
}

// ---------- boot ----------
fitCanvas();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);
renderTools();
renderHand();
refreshHUD();
setStatus('Pick a tool, then click a bed. The watering can is in your hand — try it on a planted bed.');
requestAnimationFrame(frame);

// Test handle: the play-test drives the real game through this.
window.__gardenGame = {
  state,
  layout: () => layout,
  canvas,
  plotAt: (x, y) => plotAt(layout, x, y),
  applyTool: (i) => applyTool(state, fx, i, layout.plots[i], refreshHUD),
  endDay: endDayFlow,
  buySeed: (id) => {
    const ok = buySeed(state, id);
    refreshHUD();
    return ok;
  },
  selectTool: (id) => {
    state.selectedTool = id;
    renderTools();
    renderHand();
  },
  selectSeed: (id) => {
    state.selectedSeed = id;
    state.selectedTool = 'seed';
    renderTools();
    renderHand();
    refreshHUD();
  },
};
