import { describe, it, expect } from "vitest";
import { ppbToUgm3, toStorageUnit } from "../src/eco/units.js";
import {
  classifyValue,
  cleanPollutants,
  countByQuality,
} from "../src/eco/quality.js";

describe("Перерахунок одиниць", () => {
  it("NO2: 10 ppb = 10 × 46,01 / 24,45 ≈ 18,82 мкг/м³", () => {
    expect(ppbToUgm3(10, 46.01)).toBeCloseTo(18.82, 2);
  });

  it("CO зберігається в мг/м³: 1000 мкг/м³ → 1 мг/м³", () => {
    expect(toStorageUnit("CO", 1000, "µg/m3")).toEqual({
      value: 1,
      unit: "mg/m3",
    });
  });

  it("CO з ppm: 1 ppm = 1000 ppb → 1000 × 28,01 / 24,45 мкг/м³ ≈ 1,146 мг/м³", () => {
    const r = toStorageUnit("CO", 1, "ppm");
    expect(r.unit).toBe("mg/m3");
    expect(r.value).toBeCloseTo(1.146, 3);
  });

  it("значення вже в мкг/м³ не змінюється", () => {
    expect(toStorageUnit("PM10", 25, "µg/m3")).toEqual({
      value: 25,
      unit: "µg/m3",
    });
  });

  it("тверді частинки не можна перерахувати з ppb", () => {
    expect(() => toStorageUnit("PM2.5", 10, "ppb")).toThrow(/неможливий/);
  });
});

describe("Якість значень", () => {
  it("нормальне значення — valid", () => {
    expect(classifyValue("PM2.5", 15)).toEqual({
      quality: "valid",
      reason: null,
    });
  });

  it("нуль — допустиме значення", () => {
    expect(classifyValue("SO2", 0).quality).toBe("valid");
  });

  it("від'ємне — invalid (negative)", () => {
    expect(classifyValue("NO2", -3)).toEqual({
      quality: "invalid",
      reason: "negative",
    });
  });

  it("вище фізичної межі — invalid (above_physical_limit)", () => {
    expect(classifyValue("CO", 280.9)).toEqual({
      quality: "invalid",
      reason: "above_physical_limit",
    });
  });

  it("не число — invalid", () => {
    expect(classifyValue("O3", NaN).quality).toBe("invalid");
  });
});

describe("Очищення вимірювання і звіт", () => {
  const raw = [
    { pollutant: "PM10", value: -18.5, unit: "µg/m3" },
    { pollutant: "SO2", value: 4246.9, unit: "µg/m3" },
    { pollutant: "NO2", value: 35, unit: "µg/m3" },
  ];

  it("позначає некоректні значення, але не видаляє їх", () => {
    const cleaned = cleanPollutants(raw);
    expect(cleaned).toHaveLength(3);
    expect(cleaned[0]).toMatchObject({
      value: -18.5,
      quality: "invalid",
      quality_reason: "negative",
    });
    expect(cleaned[1]).toMatchObject({
      quality: "invalid",
      quality_reason: "above_physical_limit",
    });
    expect(cleaned[2]).toMatchObject({ value: 35, quality: "valid" });
    expect(cleaned[2]).not.toHaveProperty("quality_reason");
  });

  it("рахує відкинуті значення за речовинами", () => {
    const report = countByQuality([
      cleanPollutants(raw),
      cleanPollutants([raw[2]]),
    ]);
    expect(report.NO2).toMatchObject({ total: 2, valid: 2, invalid: 0 });
    expect(report.PM10).toMatchObject({ total: 1, invalid: 1, negative: 1 });
    expect(report.SO2).toMatchObject({
      total: 1,
      invalid: 1,
      above_physical_limit: 1,
    });
  });
});
