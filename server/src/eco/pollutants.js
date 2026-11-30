export const POLLUTANTS = {
  "PM2.5": { unit: "µg/m3", maxPhysical: 1000, molarMass: null },
  PM10: { unit: "µg/m3", maxPhysical: 2000, molarMass: null },
  NO2: { unit: "µg/m3", maxPhysical: 2000, molarMass: 46.01 },
  SO2: { unit: "µg/m3", maxPhysical: 2000, molarMass: 64.07 },
  O3: { unit: "µg/m3", maxPhysical: 1000, molarMass: 48.0 },
  CO: { unit: "mg/m3", maxPhysical: 100, molarMass: 28.01 },
};

export const POLLUTANT_CODES = Object.keys(POLLUTANTS);

export const QUALITY = ["valid", "suspect", "invalid"];
