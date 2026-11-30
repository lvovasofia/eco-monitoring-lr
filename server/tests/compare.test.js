import { describe, it, expect } from "vitest";
import { gdkNorms, limits827 } from "../src/eco/norms/index.js";
import {
  exceedanceRatio,
  hourlyNormFor,
  dailyNormFor,
  dailyAlerts,
  check827,
} from "../src/eco/compare.js";

const day = new Date("2025-01-14T22:00:00Z");

describe("Вибір нормативу за періодом усереднення", () => {
  it("годинне значення NO2 — ГДК м.р. 200 мкг/м³ (наказ МОЗ № 813)", () => {
    expect(hourlyNormFor("NO2", gdkNorms)).toMatchObject({
      type: "gdk_mr",
      value: 200,
    });
  });

  it("добове середнє NO2 — ГДК с.д. 40 мкг/м³", () => {
    expect(dailyNormFor("NO2", gdkNorms, limits827)).toMatchObject({
      type: "gdk_sd",
      value: 40,
    });
  });

  it("CO — у мг/м³: ГДК м.р. 5, ГДК с.д. 3", () => {
    expect(hourlyNormFor("CO", gdkNorms)).toMatchObject({
      value: 5,
      unit: "mg/m3",
    });
    expect(dailyNormFor("CO", gdkNorms, limits827)).toMatchObject({
      value: 3,
      unit: "mg/m3",
    });
  });

  it("PM10: ГДК немає, для доби — гранична величина ПКМУ № 827 (50 мкг/м³)", () => {
    expect(hourlyNormFor("PM10", gdkNorms)).toBeNull();
    expect(dailyNormFor("PM10", gdkNorms, limits827)).toMatchObject({
      type: "limit_827",
      value: 50,
    });
  });

  it("PM2.5: ні ГДК, ні добової граничної величини (лише річна)", () => {
    expect(dailyNormFor("PM2.5", gdkNorms, limits827)).toBeNull();
  });
});

describe("Кратність і alerts", () => {
  it("K = C / ГДК: 60 / 40 = 1,5", () => {
    expect(exceedanceRatio(60, 40)).toBe(1.5);
  });

  const dailyDocs = [
    { pollutant: "NO2", day, mean: 60, complete: true },
    { pollutant: "NO2", day, mean: 35, complete: true },
    { pollutant: "NO2", day, mean: null, complete: false },
    { pollutant: "PM10", day, mean: 75, complete: true },
    { pollutant: "PM2.5", day, mean: 90, complete: true },
  ];
  const alerts = dailyAlerts("KYIV-01", dailyDocs, gdkNorms, limits827);

  it("у alerts потрапляють лише повні доби з K > 1", () => {
    expect(alerts).toHaveLength(2);
  });

  it("подія містить речовину, період, значення, норматив, кратність і джерело", () => {
    expect(alerts[0]).toMatchObject({
      station_id: "KYIV-01",
      pollutant: "NO2",
      period: "day",
      value: 60,
      norm_type: "gdk_sd",
      norm_value: 40,
      ratio: 1.5,
      unit: "µg/m3",
    });
    expect(alerts[0].source).toMatch(/№ 813/);
  });

  it("PM10 порівнюється з граничною величиною ПКМУ № 827", () => {
    expect(alerts[1]).toMatchObject({
      pollutant: "PM10",
      norm_type: "limit_827",
      ratio: 1.5,
    });
  });
});

describe("Граничні величини ПКМУ № 827 за рік", () => {
  const dailyDocs = [
    ...Array.from({ length: 36 }, () => ({
      pollutant: "PM10",
      mean: 55,
      complete: true,
      max_8h: null,
    })),
    { pollutant: "O3", mean: 50, complete: true, max_8h: 130 },
  ];
  const checks = check827(limits827, {
    hourlyCounts: { "NO2|200": 5, "SO2|350": 0 },
    dailyDocs,
    annualMeans: { NO2: 39.3, PM10: 41, "PM2.5": 19 },
  });
  const find = (p, period) =>
    checks.find((c) => c.pollutant === p && c.period === period);

  it("PM10: 36 діб > 50 мкг/м³ при допустимих 35 — не дотримано", () => {
    expect(find("PM10", "day")).toMatchObject({
      actual: 36,
      allowed_exceedances: 35,
      ok: false,
    });
  });

  it("NO2: 5 годин > 200 мкг/м³ при допустимих 18 — дотримано", () => {
    expect(find("NO2", "hour")).toMatchObject({ actual: 5, ok: true });
  });

  it("річні середні порівнюються з річними граничними величинами", () => {
    expect(find("NO2", "year")).toMatchObject({ actual: 39.3, ok: true });
    expect(find("PM10", "year")).toMatchObject({ actual: 41, ok: false });
  });

  it("O3: 1 доба з макс. 8-год середнім > 120 при допустимих 25 — дотримано", () => {
    expect(find("O3", "max_daily_8h")).toMatchObject({ actual: 1, ok: true });
  });
});
