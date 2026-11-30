import { describe, it, expect } from "vitest";
import { buildDailyDocs, buildAnnualStats } from "../src/eco/aggregates.js";
import { dailyPipeline, max8hPipeline } from "../src/services/aggregation.js";

const day1 = new Date("2025-01-14T22:00:00Z");
const day2 = new Date("2025-01-15T22:00:00Z");

describe("Добові документи daily_stats", () => {
  const dailyRows = [
    { _id: { day: day1, pollutant: "PM10" }, mean: 40, max: 80, hours: 24 },
    { _id: { day: day2, pollutant: "PM10" }, mean: 55, max: 90, hours: 12 },
    { _id: { day: day1, pollutant: "CO" }, mean: 0.6, max: 1.2, hours: 20 },
  ];
  const max8hRows = [{ _id: { day: day1, pollutant: "CO" }, max_8h: 0.95 }];
  const docs = buildDailyDocs("KYIV-01", dailyRows, max8hRows);

  it("повна доба зберігає середнє", () => {
    expect(docs[0]).toMatchObject({
      pollutant: "PM10",
      mean: 40,
      hours: 24,
      complete: true,
    });
  });

  it("неповна доба (12 з 24 годин) — середнє null, але максимум і кількість годин зберігаються", () => {
    expect(docs[1]).toMatchObject({
      mean: null,
      max: 90,
      hours: 12,
      complete: false,
    });
  });

  it("для CO підставляється максимальне ковзне 8-годинне середнє", () => {
    expect(docs[2].max_8h).toBe(0.95);
    expect(docs[0].max_8h).toBeNull();
  });
});

describe("Річна статистика", () => {
  const dailyDocs = [
    { pollutant: "PM10", mean: 40, complete: true, max_8h: null },
    { pollutant: "PM10", mean: 60, complete: true, max_8h: null },
    { pollutant: "PM10", mean: null, complete: false, max_8h: null },
  ];

  it("рік з 95 % годин — річне середнє рахується", () => {
    const r = buildAnnualStats(
      [{ _id: "PM10", mean: 45.5, n: 8322 }],
      dailyDocs,
      8760,
    );
    expect(r.PM10.annual_mean).toBe(45.5);
    expect(r.PM10.year_complete).toBe(true);
    expect(r.PM10).toMatchObject({ days_total: 3, days_complete: 2 });
    expect(r.PM10.daily_mean).toMatchObject({
      n: 2,
      mean: 50,
      min: 40,
      max: 60,
    });
  });

  it("рік з 80 % годин — річне середнє не рахується", () => {
    const r = buildAnnualStats(
      [{ _id: "PM10", mean: 45.5, n: 7008 }],
      dailyDocs,
      8760,
    );
    expect(r.PM10.annual_mean).toBeNull();
    expect(r.PM10.year_complete).toBe(false);
  });
});

describe("Конвеєри агрегації", () => {
  const from = new Date("2024-12-31T22:00:00Z");
  const to = new Date("2025-12-31T22:00:00Z");

  it("добова агрегація групує за місцевою добою Europe/Kyiv і бере лише valid", () => {
    const p = dailyPipeline("KYIV-01", from, to);
    expect(p[2]).toEqual({ $match: { "pollutants.quality": "valid" } });
    expect(p[3].$group._id.day.$dateTrunc.timezone).toBe("Europe/Kyiv");
  });

  it("ковзне 8-годинне вікно — поточна година і 7 попередніх", () => {
    const p = max8hPipeline("KYIV-01", from, to);
    const stage = p.find((s) => s.$setWindowFields).$setWindowFields;
    expect(stage.output.avg8h.window).toEqual({ range: [-7, 0], unit: "hour" });
  });
});
