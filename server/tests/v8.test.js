import { describe, it, expect } from "vitest";
import { v8Norms } from "../src/eco/norms/index.js";
import {
  fuelMassKt,
  activityDataTJ,
  co2EmissionsT,
  calculateV8,
  co2TaxUah,
} from "../src/eco/v8/ghg.js";

function expectSig3(actual, expected) {
  if (expected === 0) {
    expect(actual).toBe(0);
    return;
  }
  const tolerance =
    0.5 * 10 ** (Math.floor(Math.log10(Math.abs(expected))) - 2);
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

const nosivkaInput = {
  fuels: [
    {
      fuel: "natural_gas",
      amount: 9.65,
      unit: "thousand_m3",
      uncertainty: 0.045,
    },
    { fuel: "solid_biomass", amount: 26, unit: "t", uncertainty: 0.075 },
  ],
};

describe("В8: ручний розрахунок для котельні КП «Носівські теплові мережі»", () => {
  const result = calculateV8(nosivkaInput, v8Norms);
  const [gas, wood] = result.fuels;

  it("природний газ: маса, ДД і викиди CO2 збігаються з ручним розрахунком", () => {
    expectSig3(gas.mass_kt, 0.00693835);
    expectSig3(gas.activity_data_tj, 0.33304);
    expectSig3(gas.emissions_t, 18.55);
    expectSig3(gas.uncertainty_abs_t, 0.835);
  });

  it("дрова: ДД рахується, а викиди CO2 від біомаси дорівнюють нулю (п. 42 ПМЗ)", () => {
    expectSig3(wood.activity_data_tj, 0.3016);
    expect(wood.is_biomass).toBe(true);
    expect(wood.emissions_t).toBe(0);
  });

  it("загальні викиди, невизначеність суми і податок", () => {
    expectSig3(result.total_emissions_t, 18.55);
    expectSig3(result.uncertainty_abs_t, 0.835);
    expectSig3(result.uncertainty_rel, 0.045);
    expect(result.tax_uah).toBe("0.00");
  });

  it("відрізняється від даних підприємства для газових котлів (18,744 т) не більше ніж на 2 %", () => {
    const enterpriseT = 9.372 + 9.372;
    const diff =
      Math.abs(result.fuels[0].emissions_t - enterpriseT) / enterpriseT;
    expect(diff).toBeLessThan(0.02);
  });
});

describe("В8: екологічний податок за CO2 (ПКУ п. 242.4, 243.4)", () => {
  it("ТЕЦ-5: (2 485 914,9 − 500) × 30 = 74 562 447,00 грн", () => {
    expect(co2TaxUah(2485914.9, v8Norms.tax).tax_uah).toBe("74562447.00");
  });

  it("рівно 500 т — податку немає", () => {
    expect(co2TaxUah(500, v8Norms.tax).tax_uah).toBe("0.00");
  });

  it("500,01 т — податок лише з 0,01 т, тобто 0,30 грн", () => {
    expect(co2TaxUah(500.01, v8Norms.tax).tax_uah).toBe("0.30");
  });

  it("гроші рахуються без похибки плаваючої коми", () => {
    expect(co2TaxUah(500.1 + 0.2, v8Norms.tax).tax_uah).toBe("9.00");
  });
});

describe("В8: граничні випадки", () => {
  it("нульова витрата палива дає нульові викиди і нульову невизначеність", () => {
    const r = calculateV8(
      {
        fuels: [
          {
            fuel: "natural_gas",
            amount: 0,
            unit: "thousand_m3",
            uncertainty: 0.045,
          },
        ],
      },
      v8Norms,
    );
    expect(r.total_emissions_t).toBe(0);
    expect(r.uncertainty_rel).toBe(0);
    expect(r.tax_uah).toBe("0.00");
  });

  it("лише біомаса: є дані про діяльність, але викиди і податок нульові", () => {
    const r = calculateV8(
      { fuels: [{ fuel: "solid_biomass", amount: 1000, unit: "t" }] },
      v8Norms,
    );
    expect(r.fuels[0].activity_data_tj).toBeGreaterThan(0);
    expect(r.total_emissions_t).toBe(0);
  });

  it("паливо, якого немає в довіднику, дає зрозумілу помилку", () => {
    expect(() =>
      calculateV8(
        { fuels: [{ fuel: "coal", amount: 10, unit: "t" }] },
        v8Norms,
      ),
    ).toThrow(/відсутнє в довіднику/);
  });

  it("від'ємна витрата палива не приймається", () => {
    expect(() => fuelMassKt(-5, "t")).toThrow();
  });

  it("невідома одиниця витрати не приймається", () => {
    expect(() => fuelMassKt(5, "barrels")).toThrow(/Невідома одиниця/);
  });

  it("окремі формули: ДД = маса × НТЗ, E = ДД × КВ × КО", () => {
    expect(activityDataTJ(2, 10)).toBe(20);
    expect(co2EmissionsT(20, 50, 1)).toBe(1000);
  });
});
