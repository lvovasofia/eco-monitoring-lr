import Decimal from "decimal.js";

export function fuelMassKt(amount, unit, densityTPerThousandM3) {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Витрата палива має бути невід'ємним числом");
  }
  switch (unit) {
    case "thousand_m3":
      if (!Number.isFinite(densityTPerThousandM3)) {
        throw new Error("Для витрати в тис. м³ потрібна густина палива");
      }
      return (amount * densityTPerThousandM3) / 1000;
    case "t":
      return amount / 1000;
    case "kt":
      return amount;
    default:
      throw new Error(`Невідома одиниця витрати палива: ${unit}`);
  }
}

export function activityDataTJ(massKt, ncvTJPerKt) {
  return massKt * ncvTJPerKt;
}

export function co2EmissionsT(activityTJ, efTCo2PerTJ, oxFactor) {
  return activityTJ * efTCo2PerTJ * oxFactor;
}

export function calculateFuel(input, fuelNorm) {
  if (!fuelNorm) {
    throw new Error(`Паливо «${input.fuel}» відсутнє в довіднику`);
  }
  const massKt = fuelMassKt(
    input.amount,
    input.unit,
    fuelNorm.density_t_per_thousand_m3,
  );
  const ddTJ = activityDataTJ(massKt, fuelNorm.ncv_tj_per_kt);
  const emissionsT = co2EmissionsT(
    ddTJ,
    fuelNorm.ef_t_co2_per_tj,
    fuelNorm.ox_factor,
  );
  const uncertaintyRel = input.uncertainty ?? 0;

  return {
    fuel: input.fuel,
    name: fuelNorm.name,
    is_biomass: Boolean(fuelNorm.is_biomass),
    amount: input.amount,
    unit: input.unit,
    mass_kt: massKt,
    activity_data_tj: ddTJ,
    ef_t_co2_per_tj: fuelNorm.ef_t_co2_per_tj,
    ox_factor: fuelNorm.ox_factor,
    emissions_t: emissionsT,
    uncertainty_rel: uncertaintyRel,
    uncertainty_abs_t: emissionsT * uncertaintyRel,
  };
}

export function sumUncertainty(items) {
  const absT = Math.sqrt(
    items.reduce((acc, it) => acc + it.uncertainty_abs_t ** 2, 0),
  );
  const totalT = items.reduce((acc, it) => acc + it.emissions_t, 0);
  return { abs_t: absT, rel: totalT > 0 ? absT / totalT : 0 };
}

export function co2TaxUah(totalEmissionsT, taxNorm) {
  const base = Decimal.max(
    0,
    new Decimal(totalEmissionsT).minus(taxNorm.base_deduction_t_per_year),
  );
  const tax = base
    .mul(taxNorm.rate_uah_per_t)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return { taxable_base_t: base.toNumber(), tax_uah: tax.toFixed(2) };
}

export function calculateV8(input, norms) {
  const fuels = input.fuels.map((f) =>
    calculateFuel(
      f,
      norms.fuels.find((n) => n.fuel === f.fuel),
    ),
  );
  const totalT = fuels.reduce((acc, f) => acc + f.emissions_t, 0);
  const uncertainty = sumUncertainty(fuels);
  const tax = co2TaxUah(totalT, norms.tax);

  return {
    fuels,
    total_emissions_t: totalT,
    uncertainty_abs_t: uncertainty.abs_t,
    uncertainty_rel: uncertainty.rel,
    ...tax,
  };
}
