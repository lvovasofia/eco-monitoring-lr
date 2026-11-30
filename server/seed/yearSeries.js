import { POLLUTANTS, POLLUTANT_CODES } from "../src/eco/pollutants.js";

function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(random) {
  const u = 1 - random();
  const v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function randomBetween(random, min, max) {
  return min + (max - min) * random();
}

function randomInt(random, min, max) {
  return Math.floor(randomBetween(random, min, max + 1));
}

const PROFILE = {
  "PM2.5": { base: 16, season: 0.35, traffic: 0.25, noise: 0.35, digits: 1 },
  PM10: { base: 0, season: 0, traffic: 0, noise: 0, digits: 1 },
  NO2: { base: 32, season: 0.25, traffic: 0.45, noise: 0.3, digits: 1 },
  SO2: { base: 9, season: 0.45, traffic: 0.1, noise: 0.35, digits: 1 },
  O3: { base: 55, season: -0.4, traffic: 0, noise: 0.25, digits: 1 },
  CO: { base: 0.5, season: 0.3, traffic: 0.4, noise: 0.3, digits: 3 },
};

const kyivFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Kyiv",
  hour: "numeric",
  hourCycle: "h23",
  month: "numeric",
  day: "numeric",
});

function localParts(date) {
  const parts = Object.fromEntries(
    kyivFormatter.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return {
    hour: Number(parts.hour),
    month: Number(parts.month),
    day: Number(parts.day),
  };
}

function dayOfYear(month, day, year) {
  return Math.round(
    (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86400000,
  );
}

function trafficFactor(hour) {
  const peak = (h, center) => Math.exp(-((h - center) ** 2) / 4);
  return peak(hour, 8) + peak(hour, 19);
}

function ozoneDailyFactor(hour) {
  return 0.6 + 0.8 * Math.exp(-((hour - 15) ** 2) / 12);
}

export function yearStartUtc(year) {
  return new Date(Date.UTC(year, 0, 1) - 2 * 3600 * 1000);
}

export function hoursInYear(year) {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return (leap ? 366 : 365) * 24;
}

export function generateYearSeries({ stationId, year, seed = 42 }) {
  const random = createRandom(seed);
  const totalHours = hoursInYear(year);
  const start = yearStartUtc(year).getTime();

  const episodes = [];
  const episodeCount = randomInt(random, 3, 5);
  for (let i = 0; i < episodeCount; i++) {
    const length = randomInt(random, 24, 72);
    const from = randomInt(random, 0, totalHours - length);
    episodes.push({
      from,
      to: from + length,
      factor: randomBetween(random, 2.5, 4.5),
    });
  }

  const gapShare = randomBetween(random, 0.05, 0.15);
  const missingHour = new Uint8Array(totalHours);
  let blockHours = 0;
  while (blockHours < (gapShare * totalHours) / 2) {
    const length = randomInt(random, 2, 5) * 24;
    const from = randomInt(random, 0, totalHours - length);
    for (let h = from; h < from + length; h++) {
      if (!missingHour[h]) blockHours++;
      missingHour[h] = 1;
    }
  }

  const singleGapProb = Math.max(
    0,
    (gapShare * totalHours - blockHours) / (totalHours - blockHours),
  );

  const measurements = [];
  for (let h = 0; h < totalHours; h++) {
    if (missingHour[h]) continue;

    const time = new Date(start + h * 3600 * 1000);
    const { hour, month, day } = localParts(time);
    const doy = dayOfYear(month, day, year);
    const winter = Math.cos((2 * Math.PI * (doy - 15)) / 365);
    const episode = episodes.find((e) => h >= e.from && h < e.to);

    const values = {};
    for (const code of POLLUTANT_CODES) {
      if (code === "PM10") continue;
      const p = PROFILE[code];
      let value = p.base * (1 + p.season * winter);
      value *=
        code === "O3"
          ? ozoneDailyFactor(hour)
          : 1 + p.traffic * trafficFactor(hour);
      value *= Math.exp(p.noise * gaussian(random));
      if (episode && code !== "O3") {
        value *=
          code === "PM2.5" ? episode.factor : 1 + (episode.factor - 1) / 2;
      }
      values[code] = value;
    }
    values.PM10 = values["PM2.5"] / randomBetween(random, 0.55, 0.75);

    const pollutants = [];
    for (const code of POLLUTANT_CODES) {
      if (random() < singleGapProb) continue;
      const digits = PROFILE[code].digits;
      pollutants.push({
        pollutant: code,
        value: Number(values[code].toFixed(digits)),
        unit: POLLUTANTS[code].unit,
      });
    }
    if (pollutants.length > 0) {
      measurements.push({
        station_id: stationId,
        measurement_time: time,
        pollutants,
      });
    }
  }

  const corrupted = [];
  const corruptCount = randomInt(random, 8, 15);
  for (let i = 0; i < corruptCount; i++) {
    const m = measurements[randomInt(random, 0, measurements.length - 1)];
    const entry = m.pollutants[randomInt(random, 0, m.pollutants.length - 1)];
    const negative = random() < 0.5;
    const limit = POLLUTANTS[entry.pollutant].maxPhysical;
    entry.value = negative
      ? -Number(randomBetween(random, 1, 20).toFixed(1))
      : Number(randomBetween(random, limit * 1.2, limit * 3).toFixed(1));
    corrupted.push({
      time: m.measurement_time,
      pollutant: entry.pollutant,
      value: entry.value,
    });
  }

  const expectedValues = totalHours * POLLUTANT_CODES.length;
  const actualValues = measurements.reduce(
    (acc, m) => acc + m.pollutants.length,
    0,
  );
  const summary = {
    station_id: stationId,
    year,
    seed,
    hours_in_year: totalHours,
    documents: measurements.length,
    values: actualValues,
    missing_share: Number((1 - actualValues / expectedValues).toFixed(4)),
    missing_whole_hours: blockHours,
    episodes: episodes.map((e) => ({
      from: new Date(start + e.from * 3600 * 1000).toISOString(),
      hours: e.to - e.from,
      factor: Number(e.factor.toFixed(2)),
    })),
    corrupted,
  };

  return { measurements, summary };
}
