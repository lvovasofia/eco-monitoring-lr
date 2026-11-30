import { Measurement } from "../model/Measurement.js";
import { DailyStat } from "../model/DailyStat.js";
import {
  buildDailyDocs,
  buildAnnualStats,
  MAX_8H_POLLUTANTS,
} from "../eco/aggregates.js";

const TIMEZONE = "Europe/Kyiv";

const localDay = {
  $dateTrunc: { date: "$measurement_time", unit: "day", timezone: TIMEZONE },
};

function validValuesStages(stationId, from, to) {
  return [
    {
      $match: {
        station_id: stationId,
        measurement_time: { $gte: from, $lt: to },
      },
    },
    { $unwind: "$pollutants" },
    { $match: { "pollutants.quality": "valid" } },
  ];
}

export function dailyPipeline(stationId, from, to) {
  return [
    ...validValuesStages(stationId, from, to),
    {
      $group: {
        _id: { day: localDay, pollutant: "$pollutants.pollutant" },
        mean: { $avg: "$pollutants.value" },
        max: { $max: "$pollutants.value" },
        hours: { $sum: 1 },
      },
    },
    { $sort: { "_id.day": 1, "_id.pollutant": 1 } },
  ];
}

export function max8hPipeline(stationId, from, to) {
  return [
    ...validValuesStages(stationId, from, to),
    { $match: { "pollutants.pollutant": { $in: MAX_8H_POLLUTANTS } } },
    {
      $setWindowFields: {
        partitionBy: "$pollutants.pollutant",
        sortBy: { measurement_time: 1 },
        output: {
          avg8h: {
            $avg: "$pollutants.value",
            window: { range: [-7, 0], unit: "hour" },
          },
          n8h: { $sum: 1, window: { range: [-7, 0], unit: "hour" } },
        },
      },
    },
    { $match: { n8h: { $gte: 6 } } },
    {
      $group: {
        _id: { day: localDay, pollutant: "$pollutants.pollutant" },
        max_8h: { $max: "$avg8h" },
      },
    },
  ];
}

export function annualPipeline(stationId, from, to) {
  return [
    ...validValuesStages(stationId, from, to),
    {
      $group: {
        _id: "$pollutants.pollutant",
        mean: { $avg: "$pollutants.value" },
        n: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ];
}

export async function computeDailyStats({ stationId, from, to }) {
  const [dailyRows, max8hRows] = await Promise.all([
    Measurement.aggregate(dailyPipeline(stationId, from, to)),
    Measurement.aggregate(max8hPipeline(stationId, from, to)),
  ]);
  const docs = buildDailyDocs(stationId, dailyRows, max8hRows);

  await DailyStat.deleteMany({
    station_id: stationId,
    day: { $gte: from, $lt: to },
  });
  await DailyStat.insertMany(docs, { ordered: false });

  return docs;
}

export async function computeAnnualStats({
  stationId,
  from,
  to,
  expectedHours,
}) {
  const [hourlyRows, dailyDocs] = await Promise.all([
    Measurement.aggregate(annualPipeline(stationId, from, to)),
    DailyStat.find({
      station_id: stationId,
      day: { $gte: from, $lt: to },
    }).lean(),
  ]);
  return buildAnnualStats(hourlyRows, dailyDocs, expectedHours);
}
