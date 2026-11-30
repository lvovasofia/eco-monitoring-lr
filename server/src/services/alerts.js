import { Measurement } from "../model/Measurement.js";
import { DailyStat } from "../model/DailyStat.js";
import { Alert } from "../model/Alert.js";
import { gdkNorms, limits827 } from "../eco/norms/index.js";
import {
  hourlyNormFor,
  buildAlert,
  dailyAlerts,
  check827,
  hourlyThresholds,
} from "../eco/compare.js";
import { annualPipeline } from "./aggregation.js";

function hourlyOverGdkPipeline(stationId, from, to) {
  const conditions = gdkNorms.items
    .filter((i) => i.gdk_mr !== null)
    .map((i) => ({
      "pollutants.pollutant": i.pollutant,
      "pollutants.value": { $gt: i.gdk_mr },
    }));

  return [
    {
      $match: {
        station_id: stationId,
        measurement_time: { $gte: from, $lt: to },
      },
    },
    { $unwind: "$pollutants" },
    { $match: { "pollutants.quality": "valid", $or: conditions } },
    {
      $project: {
        _id: 0,
        time: "$measurement_time",
        pollutant: "$pollutants.pollutant",
        value: "$pollutants.value",
      },
    },
  ];
}

async function countHourlyOver(stationId, from, to) {
  const thresholds = hourlyThresholds(gdkNorms, limits827);
  const counts = {};
  await Promise.all(
    thresholds.map(async (t) => {
      const [row] = await Measurement.aggregate([
        {
          $match: {
            station_id: stationId,
            measurement_time: { $gte: from, $lt: to },
          },
        },
        { $unwind: "$pollutants" },
        {
          $match: {
            "pollutants.quality": "valid",
            "pollutants.pollutant": t.pollutant,
            "pollutants.value": { $gt: t.value },
          },
        },
        { $count: "n" },
      ]);
      counts[`${t.pollutant}|${t.value}`] = row?.n ?? 0;
    }),
  );
  return counts;
}

export async function generateAlerts({ stationId, from, to }) {
  const [hourlyRows, dailyDocs] = await Promise.all([
    Measurement.aggregate(hourlyOverGdkPipeline(stationId, from, to)),
    DailyStat.find({
      station_id: stationId,
      day: { $gte: from, $lt: to },
    }).lean(),
  ]);

  const hourly = hourlyRows.map((r) =>
    buildAlert({
      stationId,
      pollutant: r.pollutant,
      period: "hour",
      time: r.time,
      value: r.value,
      norm: hourlyNormFor(r.pollutant, gdkNorms),
    }),
  );
  const daily = dailyAlerts(stationId, dailyDocs, gdkNorms, limits827);
  const alerts = [...hourly, ...daily];

  await Alert.deleteMany({
    station_id: stationId,
    time: { $gte: from, $lt: to },
  });
  if (alerts.length > 0) await Alert.insertMany(alerts, { ordered: false });

  return { alerts, dailyDocs };
}

export async function compliance827({ stationId, from, to, dailyDocs }) {
  const [hourlyCounts, annualRows] = await Promise.all([
    countHourlyOver(stationId, from, to),
    Measurement.aggregate(annualPipeline(stationId, from, to)),
  ]);
  const annualMeans = Object.fromEntries(
    annualRows.map((r) => [r._id, r.mean]),
  );
  return check827(limits827, { hourlyCounts, dailyDocs, annualMeans });
}
