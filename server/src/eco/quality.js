import { POLLUTANTS } from "./pollutants.js";
import { toStorageUnit } from "./units.js";

export function classifyValue(pollutant, value) {
  if (!Number.isFinite(value))
    return { quality: "invalid", reason: "not_a_number" };
  if (value < 0) return { quality: "invalid", reason: "negative" };
  if (value > POLLUTANTS[pollutant].maxPhysical) {
    return { quality: "invalid", reason: "above_physical_limit" };
  }
  return { quality: "valid", reason: null };
}

export function cleanPollutants(pollutants) {
  return pollutants.map((p) => {
    const { value, unit } = toStorageUnit(p.pollutant, p.value, p.unit);
    const { quality, reason } = classifyValue(p.pollutant, value);
    const cleaned = { pollutant: p.pollutant, value, unit, quality };
    if (reason) cleaned.quality_reason = reason;
    return cleaned;
  });
}

export function countByQuality(pollutantsList) {
  const report = {};
  for (const pollutants of pollutantsList) {
    for (const p of pollutants) {
      const r = (report[p.pollutant] ??= {
        total: 0,
        valid: 0,
        invalid: 0,
        negative: 0,
        above_physical_limit: 0,
      });
      r.total++;
      if (p.quality === "invalid") {
        r.invalid++;
        if (p.quality_reason in r) r[p.quality_reason]++;
      } else {
        r.valid++;
      }
    }
  }
  return report;
}
