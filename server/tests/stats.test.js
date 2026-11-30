import { describe as group, it, expect } from "vitest";
import {
  mean,
  dailyMean,
  annualMean,
  rolling8hMeans,
  dailyMax8h,
  percentile,
  median,
  countExceedances,
  describe,
} from "../src/eco/stats.js";

group("Добове середнє (повнота 18 з 24 годин)", () => {
  it("повна доба: 24 значення по 10 — середнє 10", () => {
    expect(dailyMean(Array(24).fill(10))).toEqual({
      value: 10,
      n: 24,
      complete: true,
    });
  });

  it("рівно 18 дійсних годин — доба ще повна", () => {
    const hours = [...Array(18).fill(20), ...Array(6).fill(null)];
    expect(dailyMean(hours)).toEqual({ value: 20, n: 18, complete: true });
  });

  it("17 дійсних годин — доба неповна, середнє не рахується", () => {
    const hours = [...Array(17).fill(20), ...Array(7).fill(null)];
    expect(dailyMean(hours)).toEqual({ value: null, n: 17, complete: false });
  });

  it("пропуски (null, NaN) не враховуються в середньому", () => {
    const hours = [...Array(20).fill(10), null, NaN, undefined, null];
    expect(dailyMean(hours).value).toBe(10);
  });
});

group("Річне середнє (повнота 90 %)", () => {
  it("8000 значень із 8760 (91,3 %) — рік повний", () => {
    const r = annualMean(Array(8000).fill(5), { expected: 8760 });
    expect(r.complete).toBe(true);
    expect(r.value).toBe(5);
    expect(r.coverage).toBeCloseTo(0.913, 3);
  });

  it("7800 значень із 8760 (89 %) — рік неповний, середнє не рахується", () => {
    const r = annualMean(Array(7800).fill(5), { expected: 8760 });
    expect(r.complete).toBe(false);
    expect(r.value).toBeNull();
  });
});

group("Ковзне 8-годинне середнє", () => {
  it("перші 7 годин — недостатньо даних для вікна", () => {
    const r = rolling8hMeans([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(r.slice(0, 7)).toEqual(Array(7).fill(null));
  });

  it("вікно 1…8 дає 4,5, вікно 2…9 дає 5,5", () => {
    const r = rolling8hMeans([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(r[7]).toBe(4.5);
    expect(r[8]).toBe(5.5);
  });

  it("вікно з 3 пропусками (5 з 8 дійсних) не рахується", () => {
    const r = rolling8hMeans([1, null, null, null, 5, 6, 7, 8]);
    expect(r[7]).toBeNull();
  });

  it("максимум ковзних середніх за добу", () => {
    expect(dailyMax8h([null, 3.5, 7.25, 6])).toBe(7.25);
    expect(dailyMax8h([null, null])).toBeNull();
  });
});

group("Перцентилі, медіана, перевищення", () => {
  const year = Array.from({ length: 365 }, (_, i) => i + 1);

  it("P90.4 з 365 добових значень — 36-те найбільше значення (330)", () => {
    expect(percentile(year, 90.4)).toBe(330);
    expect(countExceedances(year, 330)).toBe(35);
  });

  it("P98 з 365 значень — 358-ме найменше", () => {
    expect(percentile(year, 98)).toBe(358);
  });

  it("медіана для парної і непарної кількості", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it("перевищення рахуються строго більше за норматив", () => {
    expect(countExceedances([49, 50, 51, 80], 50)).toBe(2);
  });

  it("середнє вище медіани для асиметричного ряду з піками", () => {
    const series = [...Array(95).fill(20), 200, 220, 250, 300, 400];
    expect(mean(series)).toBeGreaterThan(median(series));
  });

  it("описова статистика ряду", () => {
    expect(describe([5, 1, 3])).toMatchObject({
      n: 3,
      mean: 3,
      median: 3,
      min: 1,
      max: 5,
    });
    expect(describe([])).toMatchObject({ n: 0, mean: null });
  });
});
