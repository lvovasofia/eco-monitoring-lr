import { describe } from "./stats.js";

export const MIN_DAILY_HOURS = 18;
export const MIN_ANNUAL_COVERAGE = 0.9;
export const MAX_8H_POLLUTANTS = ["CO", "O3"];

export function buildDailyDocs(stationId, dailyRows, max8hRows = []) {
  const key = (pollutant, day) => `${pollutant}|${new Date(day).toISOString()}`;
  const max8h = new Map(
    max8hRows.map((r) => [key(r._id.pollutant, r._id.day), r.max_8h]),
  );

  return dailyRows.map((r) => {
    const complete = r.hours >= MIN_DAILY_HOURS;
    return {
      station_id: stationId,
      day: new Date(r._id.day),
      pollutant: r._id.pollutant,
      mean: complete ? r.mean : null,
      max: r.max,
      hours: r.hours,
      complete,
      max_8h: max8h.get(key(r._id.pollutant, r._id.day)) ?? null,
    };
  });
}

export function buildAnnualStats(hourlyRows, dailyDocs, expectedHours) {
  const result = {};

  for (const row of hourlyRows) {
    const pollutant = row._id;
    const coverage = row.n / expectedHours;
    const yearComplete = coverage >= MIN_ANNUAL_COVERAGE;

    const days = dailyDocs.filter((d) => d.pollutant === pollutant);
    const completeDays = days.filter((d) => d.complete);

    result[pollutant] = {
      annual_mean: yearComplete ? row.mean : null,
      hourly_values: row.n,
      coverage: Number(coverage.toFixed(4)),
      year_complete: yearComplete,
      days_total: days.length,
      days_complete: completeDays.length,
      daily_mean: describe(completeDays.map((d) => d.mean)),
      ...(MAX_8H_POLLUTANTS.includes(pollutant)
        ? { daily_max_8h: describe(days.map((d) => d.max_8h)) }
        : {}),
    };
  }

  return result;
}
