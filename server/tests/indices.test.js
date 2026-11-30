import { describe, it, expect } from "vitest";
import { aqiUa, gdkNorms } from "../src/eco/norms/index.js";
import { aqiLevel, hourlyAqi, iza } from "../src/eco/indices.js";

describe("Категорія речовини за наказом № 590", () => {
  it("PM2.5: 10 — Добрий, 10,4 — Допустимий, 25 — Задовільний", () => {
    expect(aqiLevel("PM2.5", 10, aqiUa)).toBe(1);
    expect(aqiLevel("PM2.5", 10.4, aqiUa)).toBe(2);
    expect(aqiLevel("PM2.5", 25, aqiUa)).toBe(3);
  });

  it("значення вище останньої межі — Дуже поганий", () => {
    expect(aqiLevel("PM10", 5000, aqiUa)).toBe(6);
  });

  it("CO до індексу не входить, від'ємне значення не враховується", () => {
    expect(aqiLevel("CO", 0.5, aqiUa)).toBeNull();
    expect(aqiLevel("NO2", -3, aqiUa)).toBeNull();
  });
});

describe("Загальний індекс за найгіршою речовиною", () => {
  const r = hourlyAqi(
    { "PM2.5": 8, PM10: 30, NO2: 95, O3: 40, CO: 0.6 },
    aqiUa,
  );

  it("загальна категорія — найгірша серед речовин (NO2 95 — Задовільний)", () => {
    expect(r.level).toBe(3);
    expect(r.worst_pollutant).toBe("NO2");
    expect(r.category).toMatchObject({
      name: "Задовільний",
      color: "rgb(207, 181, 59)",
    });
  });

  it("підіндекси за кожною речовиною, CO відсутній", () => {
    expect(r.sub_indices["PM2.5"].name).toBe("Добрий");
    expect(r.sub_indices.PM10.name).toBe("Допустимий");
    expect(r.sub_indices).not.toHaveProperty("CO");
  });

  it("є NO2, O3 і PM — набір повний", () => {
    expect(r.complete).toBe(true);
  });

  it("без O3 набір неповний, але індекс визначається", () => {
    const partial = hourlyAqi({ PM10: 30, NO2: 20 }, aqiUa);
    expect(partial.complete).toBe(false);
    expect(partial.level).toBe(2);
  });

  it("немає жодної речовини — індекс не визначається", () => {
    expect(hourlyAqi({ CO: 0.5 }, aqiUa).level).toBeNull();
  });
});

describe("ІЗА", () => {
  const result = iza({ NO2: 40, SO2: 25, CO: 3, O3: 30, PM10: 30 }, gdkNorms);

  it("кожна речовина на рівні ГДК с.д. дає доданок 1, половина ГДК класу 3 — 0,5", () => {
    const byPollutant = Object.fromEntries(
      result.terms.map((t) => [t.pollutant, t.term]),
    );
    expect(byPollutant.NO2).toBe(1);
    expect(byPollutant.SO2).toBe(0.5);
    expect(byPollutant.CO).toBe(1);
    expect(byPollutant.O3).toBe(1);
    expect(result.value).toBe(3.5);
  });

  it("k залежить від класу небезпеки: O3 клас 1 → 1,7; CO клас 4 → 0,9", () => {
    const o3 = result.terms.find((t) => t.pollutant === "O3");
    const co = result.terms.find((t) => t.pollutant === "CO");
    expect(o3.k).toBe(1.7);
    expect(co.k).toBe(0.9);
    expect(iza({ O3: 60 }, gdkNorms).value).toBeCloseTo(2 ** 1.7, 6);
  });

  it("тверді частки без ГДК с.д. до ІЗА не входять", () => {
    expect(result.terms.map((t) => t.pollutant)).not.toContain("PM10");
  });
});
