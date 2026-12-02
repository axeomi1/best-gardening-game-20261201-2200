// crops.js — every crop and season in Sunnybrook Garden.
// One job: the data that makes planting a real choice. Crops differ in grow
// time, price and the season they love; a crop planted out of season only
// grows when its soil is soaked (water level 2), so the calendar matters.

export const DAYS_PER_SEASON = 10;
export const SEASONS_PER_YEAR = 4;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASONS_PER_YEAR;

export const SEASONS = [
  { id: 'spring', name: 'Spring', short: 'SPR', color: '#8fce6e', sky: '#bfe8a8', blurb: 'Gentle rain, quick sprouts.' },
  { id: 'summer', name: 'Summer', short: 'SUM', color: '#f2b234', sky: '#ffe9a8', blurb: 'Long days, thirsty soil.' },
  { id: 'autumn', name: 'Autumn', short: 'AUT', color: '#d97b2f', sky: '#f6c89a', blurb: 'Cool air, heavy harvests.' },
  { id: 'winter', name: 'Winter', short: 'WIN', color: '#7fb2d9', sky: '#cfe4f2', blurb: 'Frost rests the beds.' },
];

/** The whole seed catalogue. growDays counts watered days to maturity. */
export const CROPS = {
  lettuce: {
    id: 'lettuce', name: 'Lettuce', icon: '🥬', seedCost: 2, sellPrice: 5, growDays: 1,
    seasons: ['spring', 'autumn'], leaf: '#7cc24a', fruit: '#a8d97a',
    blurb: 'Ready tomorrow.',
  },
  carrot: {
    id: 'carrot', name: 'Carrot', icon: '🥕', seedCost: 3, sellPrice: 8, growDays: 2,
    seasons: ['spring', 'autumn'], leaf: '#4e9e3a', fruit: '#f28c28',
    blurb: 'Sweet roots, cool soil.',
  },
  sunflower: {
    id: 'sunflower', name: 'Sunflower', icon: '🌻', seedCost: 4, sellPrice: 10, growDays: 2,
    seasons: ['summer'], leaf: '#4e9e3a', fruit: '#f7c948',
    blurb: 'Follows the summer sun.',
  },
  strawberry: {
    id: 'strawberry', name: 'Strawberry', icon: '🍓', seedCost: 5, sellPrice: 15, growDays: 3,
    seasons: ['spring', 'summer'], leaf: '#3f8f33', fruit: '#e5484d',
    blurb: 'Jam-sweet payoff.',
  },
  tomato: {
    id: 'tomato', name: 'Tomato', icon: '🍅', seedCost: 6, sellPrice: 18, growDays: 3,
    seasons: ['summer'], leaf: '#3f8f33', fruit: '#e23b2e',
    blurb: 'Summer’s star, thirsty.',
  },
  pumpkin: {
    id: 'pumpkin', name: 'Pumpkin', icon: '🎃', seedCost: 8, sellPrice: 28, growDays: 5,
    seasons: ['autumn'], leaf: '#2f7d32', fruit: '#ef8f2a',
    blurb: 'Slow, but the big payday.',
  },
};

export const CROP_LIST = Object.values(CROPS);

/** Season (0-3) and day-within-season (1-10) for an absolute day number. */
export function seasonOf(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS_PER_YEAR;
  return SEASONS[index];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function daysLeftInSeason(day) {
  return DAYS_PER_SEASON - dayInSeason(day);
}

/** True when the crop is in one of its favourite seasons on this day. */
export function cropInSeason(crop, day) {
  return crop.seasons.includes(seasonOf(day).id);
}

/** Growth stage 0..3 for drawing: 0 seed, 1 sprout, 2 growing, 3 mature. */
export function growthStage(crop, progress) {
  if (progress >= crop.growDays) return 3;
  if (progress <= 0) return 0;
  const f = progress / crop.growDays;
  return f < 0.45 ? 1 : 2;
}

export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Ready!'];
