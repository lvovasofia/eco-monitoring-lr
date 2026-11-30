import { Measurement } from "../model/Measurement.js";
import { aqiUa, gdkNorms } from "../eco/norms/index.js";
import { hourlyAqi, iza } from "../eco/indices.js";
import { annualPipeline } from "./aggregation.js";

function validValues(pollutants) {
  return Object.fromEntries(
    pollutants
      .filter((p) => p.quality === "valid")
      .map((p) => [p.pollutant, p.value]),
  );
}

export async function aqiAt({ stationId, time }) {
  const measurement = await Measurement.findOne({
    station_id: stationId,
    measurement_time: {
      $lte: time,
      $gt: new Date(time.getTime() - 3600 * 1000),
    },
  })
    .sort({ measurement_time: -1 })
    .lean();

  if (!measurement) return null;
  return {
    measurement_time: measurement.measurement_time,
    ...hourlyAqi(validValues(measurement.pollutants), aqiUa),
  };
}

export async function aqiDistribution({ stationId, from, to }) {
  const cursor = Measurement.find({
    station_id: stationId,
    measurement_time: { $gte: from, $lt: to },
  })
    .select("pollutants")
    .lean()
    .cursor();

  const counts = Object.fromEntries(aqiUa.categories.map((c) => [c.key, 0]));
  let incomplete = 0;
  for await (const m of cursor) {
    const r = hourlyAqi(validValues(m.pollutants), aqiUa);
    if (r.level === null) continue;
    counts[r.category.key]++;
    if (!r.complete) incomplete++;
  }
  return { counts, incomplete };
}

export async function izaForPeriod({ stationId, from, to }) {
  const rows = await Measurement.aggregate(annualPipeline(stationId, from, to));
  const annualMeans = Object.fromEntries(rows.map((r) => [r._id, r.mean]));
  return iza(annualMeans, gdkNorms);
}
