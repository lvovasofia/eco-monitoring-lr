import { Station } from "../model/Station.js";
import { Measurement } from "../model/Measurement.js";
import { DailyStat } from "../model/DailyStat.js";
import { Alert } from "../model/Alert.js";
import { gdkNorms, limits827, aqiUa } from "../eco/norms/index.js";
import { computeAnnualStats } from "./aggregation.js";
import { compliance827 } from "./alerts.js";
import { izaForPeriod, aqiDistribution } from "./indices.js";

export function listStations() {
  return Station.find()
    .select("-_id -__v -createdAt -updatedAt")
    .sort({ station_id: 1 })
    .lean();
}

export function findStation(stationId) {
  return Station.findOne({ station_id: stationId })
    .select("-_id -__v -createdAt -updatedAt")
    .lean();
}

export async function hourlyValues({ stationId, from, to, pollutant }) {
  const docs = await Measurement.find({
    station_id: stationId,
    measurement_time: { $gte: from, $lt: to },
  })
    .sort({ measurement_time: 1 })
    .lean();

  return docs.map((m) => ({
    time: m.measurement_time,
    values: Object.fromEntries(
      m.pollutants
        .filter(
          (p) =>
            p.quality === "valid" && (!pollutant || p.pollutant === pollutant),
        )
        .map((p) => [p.pollutant, p.value]),
    ),
  }));
}

export function dailyStats({ stationId, from, to, pollutant }) {
  const filter = { station_id: stationId, day: { $gte: from, $lt: to } };
  if (pollutant) filter.pollutant = pollutant;
  return DailyStat.find(filter)
    .select("-_id day pollutant mean max hours complete max_8h")
    .sort({ day: 1, pollutant: 1 })
    .lean();
}

export function annualStats({ stationId, from, to, expectedHours }) {
  return computeAnnualStats({ stationId, from, to, expectedHours });
}

export function listAlerts({ stationId, from, to, pollutant }) {
  const filter = { station_id: stationId, time: { $gte: from, $lt: to } };
  if (pollutant) filter.pollutant = pollutant;
  return Alert.find(filter)
    .select("-_id -__v -createdAt -updatedAt")
    .sort({ time: 1, pollutant: 1 })
    .lean();
}

export async function annualReport({ stationId, from, to, expectedHours }) {
  const dailyDocs = await DailyStat.find({
    station_id: stationId,
    day: { $gte: from, $lt: to },
  }).lean();

  const [stats, izaResult, compliance, distribution] = await Promise.all([
    computeAnnualStats({ stationId, from, to, expectedHours }),
    izaForPeriod({ stationId, from, to }),
    compliance827({ stationId, from, to, dailyDocs }),
    aqiDistribution({ stationId, from, to }),
  ]);

  return {
    stats,
    iza: izaResult,
    compliance_827: compliance,
    aqi_distribution: distribution,
    sources: {
      gdk: gdkNorms.document,
      limits_827: limits827.document,
      aqi: aqiUa.document,
    },
  };
}
