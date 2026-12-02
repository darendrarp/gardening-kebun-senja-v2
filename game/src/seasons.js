// KEBUN SENJA v2 — seasons, weather and numeric soil. A year is 28 days
// (4 seasons x 7). Weather is fixed by the seed so forecasts are honest;
// soil moisture and fertility are numbers 0..100 that carry between days,
// and tonight's drying is forecast in plain words before you end the day.

/** Days per season; a year is four seasons, then endless years. */
export const DAYS_PER_SEASON = 7;
export const DAYS_PER_YEAR = 28;

/** The four seasons with the sunset palette the renderer tints by. */
export const SEASONS = [
  { id: 'spring', name: 'Spring', local: 'Semi', sky: ['#ffd9a0', '#ff9e7d', '#7e6bb5'], grass: '#7ec850', accent: '#ffb7d5', note: 'Gentle rain, fast greens.' },
  { id: 'summer', name: 'Summer', local: 'Panas', sky: ['#ffe29a', '#ff8c5a', '#5d4a9e'], grass: '#8fd14f', accent: '#ffd94d', note: 'Long sun. Thirsty crops pay.' },
  { id: 'autumn', name: 'Autumn', local: 'Gugur', sky: ['#ffc98a', '#f07f4f', '#6b4a8f'], grass: '#a8b84b', accent: '#ff9f2e', note: 'Harvest season. Pumpkins rule.' },
  { id: 'winter', name: 'Winter', local: 'Dingin', sky: ['#f7d9b0', '#d98a6a', '#4a5a8f'], grass: '#9db98a', accent: '#bfe3ff', note: 'Slow growth, hardy crops only.' },
];

/** Weather kinds: `evap` moisture lost overnight, `rain` moisture gained. */
export const WEATHER = {
  sunny: { id: 'sunny', name: 'Sunny', icon: 'SUN', evap: 22, rain: 0, growth: 1.05 },
  rain: { id: 'rain', name: 'Rain', icon: 'RAIN', evap: 4, rain: 48, growth: 0.95 },
  cloudy: { id: 'cloudy', name: 'Cloudy', icon: 'CLOUD', evap: 12, rain: 0, growth: 0.9 },
  hot: { id: 'hot', name: 'Hot', icon: 'HOT', evap: 34, rain: 0, growth: 1.12 },
};

/** Season index 0..3 for a day of the year 1..28. */
export function seasonOfDay(dayOfYear) {
  return Math.min(3, Math.floor((dayOfYear - 1) / DAYS_PER_SEASON));
}

/** Day inside its season, 1..7. */
export function dayInSeason(dayOfYear) {
  return ((dayOfYear - 1) % DAYS_PER_SEASON) + 1;
}

/** Days left in the current season including today (7 on day 1, 1 on day 7). */
export function daysLeftInSeason(dayOfYear) {
  return DAYS_PER_SEASON - dayInSeason(dayOfYear) + 1;
}

/** Small deterministic hash so weather and prices are stable per seed/day. */
export function hashOf(seed, a, b) {
  let h = (seed ^ Math.imul(a + 1, 2654435761) ^ Math.imul(b + 1, 40503)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/**
 * Weather on a day, fixed by (seed, year, day): the 3-day forecast printed on
 * the calendar is always truthful. Seasons bias the odds.
 */
export function weatherForDay(seed, year, dayOfYear) {
  const season = seasonOfDay(dayOfYear);
  const r = hashOf(seed, year * 31 + dayOfYear, 77);
  if (season === 0) return r < 0.38 ? WEATHER.rain : r < 0.72 ? WEATHER.sunny : WEATHER.cloudy;
  if (season === 1) return r < 0.3 ? WEATHER.hot : r < 0.78 ? WEATHER.sunny : r < 0.9 ? WEATHER.cloudy : WEATHER.rain;
  if (season === 2) return r < 0.55 ? WEATHER.sunny : r < 0.78 ? WEATHER.cloudy : WEATHER.rain;
  return r < 0.45 ? WEATHER.cloudy : r < 0.68 ? WEATHER.rain : WEATHER.sunny;
}

/** The next `count` days of weather from tomorrow, for the calendar. */
export function forecast(seed, year, dayOfYear, count) {
  const out = [];
  let y = year;
  let d = dayOfYear;
  for (let i = 0; i < count; i += 1) {
    d += 1;
    if (d > DAYS_PER_YEAR) { d = 1; y += 1; }
    out.push(weatherForDay(seed, y, d));
  }
  return out;
}

/**
 * Tonight in one line, e.g. "Tonight: Hot — soil dries 34, no rain". The
 * numbers are the real overnight soil maths, so watering is a real choice.
 */
export function soilForecast(weather) {
  const net = weather.rain - weather.evap;
  if (weather.rain > 0) return `Tonight: ${weather.name} — rain +${weather.rain} soil, dries ${weather.evap} (net ${net >= 0 ? '+' : ''}${net})`;
  return `Tonight: ${weather.name} — soil dries ${weather.evap}, no rain`;
}

/**
 * Growth speed today (fraction of the crop's day-clock per day): full speed
 * in season on wet soil, slow off-season, stunted when dry, boosted by feed
 * and fertile soil. Yesterday's watering is today's growth.
 */
export function growthRate(crop, season, weather, bed) {
  if (!crop) return 0;
  let rate = crop.seasons.includes(season) ? 1 : 0.55;
  rate *= weather.growth;
  if (bed.moisture >= 45) rate *= 1.08;
  else if (bed.moisture >= 25) rate *= 0.8;
  else if (bed.moisture >= 10) rate *= 0.38;
  else rate *= 0.12;
  if (bed.fertilized) rate *= 1.3;
  rate *= 0.75 + bed.fertility / 200;
  if (bed.pest) rate *= 0.45;
  return rate;
}

/** Overnight soil update: rain soaks in, sun dries, thirsty crops drink. */
export function soilOvernight(bed, crop, weather) {
  bed.moisture = Math.max(0, Math.min(100, bed.moisture + weather.rain - weather.evap - (crop ? crop.water * 4 : 0)));
  if (!bed.crop) bed.fertility = Math.min(100, bed.fertility + 6);
  bed.fertilized = false;
}

/** A bed is thirsty below 25 soil: growth crawls until you water it. */
export function isThirsty(bed) {
  return Boolean(bed.crop) && bed.moisture < 25 && bed.growth < 1;
}
