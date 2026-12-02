// KEBUN SENJA v2 — crop catalogue: 12 crops + 6 secret hybrids, each growing
// through FIVE visible stages (Seed, Sprout, Leafy, Flower, Ripe) with its own
// silhouette family, so a bed reads at a glance in any screenshot.

/** The five growth stages every crop passes through, index 0..4. */
export const STAGE_NAMES = ['Seed', 'Sprout', 'Leafy', 'Flower', 'Ripe'];

/**
 * The 12 base crops. `family` picks the silhouette the renderer draws
 * (round fruit, vine, root, leafy greens, tall stalk, gourd, flower head);
 * `days` is days to ripe in a favoured season on wet soil; `seasons` are the
 * season indexes (0 Spring, 1 Summer, 2 Autumn, 3 Winter) that reward it.
 */
export const CROPS = [
  { id: 'chili', name: 'Sunset Chili', short: 'CHILI', family: 'pepper', fruit: '#e33f2e', leaf: '#3f9e4d', days: 4, seasons: [1, 2], seedCost: 6, sell: 16, yieldMin: 2, yieldMax: 3, water: 2, blurb: 'Fast heat for Bu Sari\u2019s warung.' },
  { id: 'tomato', name: 'Senja Tomato', short: 'TOMATO', family: 'round', fruit: '#ff6b4a', leaf: '#4caf50', days: 4, seasons: [0, 1], seedCost: 6, sell: 15, yieldMin: 2, yieldMax: 3, water: 2, blurb: 'The market\u2019s everyday favourite.' },
  { id: 'carrot', name: 'Golden Carrot', short: 'CARROT', family: 'root', fruit: '#ff9f2e', leaf: '#66bb6a', days: 3, seasons: [0, 2], seedCost: 5, sell: 12, yieldMin: 2, yieldMax: 4, water: 1, blurb: 'Quick, sweet, always sells.' },
  { id: 'corn', name: 'Sweet Corn', short: 'CORN', family: 'stalk', fruit: '#ffd94d', leaf: '#43a047', days: 5, seasons: [1], seedCost: 8, sell: 22, yieldMin: 1, yieldMax: 2, water: 3, blurb: 'Slow summer gold. Very thirsty.' },
  { id: 'eggplant', name: 'Violet Eggplant', short: 'EGGPLANT', family: 'drop', fruit: '#7e57c2', leaf: '#388e3c', days: 5, seasons: [1, 2], seedCost: 8, sell: 24, yieldMin: 1, yieldMax: 2, water: 2, blurb: 'Glossy violet, chef\u2019s pride.' },
  { id: 'pumpkin', name: 'Dusk Pumpkin', short: 'PUMPKIN', family: 'gourd', fruit: '#fb8c00', leaf: '#558b2f', days: 6, seasons: [2], seedCost: 10, sell: 34, yieldMin: 1, yieldMax: 1, water: 2, blurb: 'One huge fruit, autumn\u2019s prize.' },
  { id: 'spinach', name: 'Green Spinach', short: 'SPINACH', family: 'leaf', fruit: '#2e7d32', leaf: '#81c784', days: 2, seasons: [0, 3], seedCost: 4, sell: 9, yieldMin: 3, yieldMax: 4, water: 1, blurb: 'Ready in two days. Fills gaps.' },
  { id: 'strawberry', name: 'Strawberry', short: 'BERRY', family: 'berry', fruit: '#ec407a', leaf: '#66bb6a', days: 4, seasons: [0, 1], seedCost: 9, sell: 26, yieldMin: 2, yieldMax: 3, water: 2, blurb: 'Jam money. Handle with care.' },
  { id: 'grape', name: 'Senja Grape', short: 'GRAPE', family: 'vine', fruit: '#8e24aa', leaf: '#43a047', days: 6, seasons: [1, 2], seedCost: 11, sell: 36, yieldMin: 2, yieldMax: 2, water: 2, blurb: 'Slow vines, rich harvest.' },
  { id: 'melon', name: 'Honey Melon', short: 'MELON', family: 'gourd', fruit: '#c0ca33', leaf: '#7cb342', days: 6, seasons: [1], seedCost: 12, sell: 40, yieldMin: 1, yieldMax: 1, water: 3, blurb: 'One melon, a day\u2019s wages.' },
  { id: 'sunflower', name: 'Sunflower', short: 'SUNFLWR', family: 'flower', fruit: '#fdd835', leaf: '#558b2f', days: 4, seasons: [0, 1], seedCost: 7, sell: 18, yieldMin: 1, yieldMax: 2, water: 1, blurb: 'Bouquets for Mbak Ratna.' },
  { id: 'shallot', name: 'Red Shallot', short: 'SHALLOT', family: 'bulb', fruit: '#b03060', leaf: '#9ccc65', days: 3, seasons: [3, 0], seedCost: 5, sell: 13, yieldMin: 2, yieldMax: 3, water: 1, blurb: 'Winter-hardy kitchen staple.' },
];

/**
 * The 6 secret hybrids: plant both parents in neighbouring beds, feed one,
 * let both ripen, and hybrid seeds are discovered overnight.
 */
export const HYBRIDS = [
  { id: 'firechili', name: 'Fire Chili Senja', short: 'FIRE', family: 'pepper', parents: ['chili', 'tomato'], fruit: '#ff1744', leaf: '#2e7d32', days: 4, seasons: [1, 2], seedCost: 20, sell: 70, yieldMin: 2, yieldMax: 3, water: 2, blurb: 'Chili heat with tomato sweetness.' },
  { id: 'goldpumpkin', name: 'Golden Pumpkin', short: 'GOLD', family: 'gourd', parents: ['carrot', 'pumpkin'], fruit: '#ffb300', leaf: '#689f38', days: 6, seasons: [2], seedCost: 26, sell: 110, yieldMin: 1, yieldMax: 1, water: 2, blurb: 'A pumpkin that glows at dusk.' },
  { id: 'senjaberry', name: 'Senja Berry', short: 'SENJA', family: 'vine', parents: ['strawberry', 'grape'], fruit: '#d81b60', leaf: '#43a047', days: 5, seasons: [0, 1], seedCost: 24, sell: 95, yieldMin: 2, yieldMax: 3, water: 2, blurb: 'Berry and grape in one jewel.' },
  { id: 'suncorn', name: 'Sun Corn', short: 'SUNCORN', family: 'flower', parents: ['corn', 'sunflower'], fruit: '#ffee58', leaf: '#7cb342', days: 5, seasons: [1], seedCost: 22, sell: 85, yieldMin: 2, yieldMax: 2, water: 3, blurb: 'Kernels like tiny suns.' },
  { id: 'emeraldplant', name: 'Emerald Eggplant', short: 'EMERALD', family: 'drop', parents: ['eggplant', 'spinach'], fruit: '#00bfa5', leaf: '#2e7d32', days: 5, seasons: [0, 2], seedCost: 22, sell: 88, yieldMin: 1, yieldMax: 2, water: 2, blurb: 'Violet turned emerald green.' },
  { id: 'rainbowmelon', name: 'Rainbow Melon', short: 'RAINBOW', family: 'gourd', parents: ['melon', 'shallot'], fruit: '#ab47bc', leaf: '#66bb6a', days: 6, seasons: [1, 3], seedCost: 28, sell: 125, yieldMin: 1, yieldMax: 1, water: 3, blurb: 'Striped, sweet, unforgettable.' },
];

/** Every plantable crop: 12 base crops, then the 6 hybrids once discovered. */
export const ALL_CROPS = [...CROPS, ...HYBRIDS];

const BY_ID = new Map(ALL_CROPS.map((c) => [c.id, c]));

/** Look up any crop (base or hybrid) by id; null when unknown. */
export function cropById(id) {
  return BY_ID.get(id) ?? null;
}

/** True when the id is one of the 6 secret hybrids. */
export function isHybrid(id) {
  return HYBRIDS.some((h) => h.id === id);
}

/** The hybrid two neighbouring parents can discover, or null (order-free). */
export function hybridRecipe(aId, bId) {
  if (!aId || !bId || aId === bId) return null;
  for (const h of HYBRIDS) {
    const [p, q] = h.parents;
    if ((p === aId && q === bId) || (p === bId && q === aId)) return h;
  }
  return null;
}

/** Visible stage 0..4 (Seed..Ripe) for a growth value 0..1. */
export function stageOf(growth) {
  if (growth >= 1) return 4;
  if (growth >= 0.72) return 3;
  if (growth >= 0.42) return 2;
  if (growth >= 0.16) return 1;
  return 0;
}

/** Stage name for a growth value: 'Seed' | 'Sprout' | 'Leafy' | 'Flower' | 'Ripe'. */
export function stageName(growth) {
  return STAGE_NAMES[stageOf(growth)];
}

/**
 * Days until ripe at today's growth rate: 0 when ripe, else ceil of the
 * remaining clock. This is the number printed on every hero bed label.
 */
export function ripeInDaysFor(growth, crop, rate) {
  if (!crop || growth >= 1) return 0;
  if (rate <= 0) return 99;
  return Math.max(1, Math.ceil(((1 - growth) * crop.days) / rate));
}

/**
 * Advance one bed's crop by a day-fraction at `rate` (season, weather, soil
 * and feed already folded in by seasons.growthRate). Returns true the moment
 * the crop crosses into Ripe.
 */
export function growCrop(bed, crop, rate) {
  if (!bed.crop || !crop || rate <= 0) return false;
  const before = bed.growth;
  bed.growth = Math.min(1, bed.growth + rate / crop.days);
  return before < 1 && bed.growth >= 1;
}
