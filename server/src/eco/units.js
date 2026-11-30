import { POLLUTANTS } from "./pollutants.js";

export const MOLAR_VOLUME_L = 24.45;

export function ppbToUgm3(ppb, molarMass) {
  return (ppb * molarMass) / MOLAR_VOLUME_L;
}

export function toStorageUnit(pollutant, value, unit) {
  const target = POLLUTANTS[pollutant]?.unit;
  if (!target) throw new Error(`Невідома речовина: ${pollutant}`);

  let ugm3;
  switch (unit) {
    case "µg/m3":
    case "ug/m3":
      ugm3 = value;
      break;
    case "mg/m3":
      ugm3 = value * 1000;
      break;
    case "ppb":
    case "ppm": {
      const M = POLLUTANTS[pollutant].molarMass;
      if (!M)
        throw new Error(
          `Для ${pollutant} перерахунок з ${unit} неможливий (тверді частинки)`,
        );
      ugm3 = ppbToUgm3(unit === "ppm" ? value * 1000 : value, M);
      break;
    }
    default:
      throw new Error(`Невідома одиниця: ${unit}`);
  }

  return target === "mg/m3"
    ? { value: ugm3 / 1000, unit: "mg/m3" }
    : { value: ugm3, unit: "µg/m3" };
}
