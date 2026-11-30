import { Router } from "express";
import { z } from "zod";
import { POLLUTANT_CODES } from "../eco/pollutants.js";
import { gdkNorms, limits827, aqiUa } from "../eco/norms/index.js";
import { hourlyNormFor, dailyNormFor } from "../eco/compare.js";
import { yearRange } from "../eco/period.js";
import {
  listStations,
  findStation,
  hourlyValues,
  dailyStats,
  annualStats,
  listAlerts,
  annualReport,
} from "../services/stationStats.js";
import { aqiAt } from "../services/indices.js";

const router = Router();

const MAX_HOURLY_DAYS = 31;
const DAY_MS = 24 * 3600 * 1000;

const pollutantSchema = z
  .enum(POLLUTANT_CODES, {
    message: `Речовина має бути однією з: ${POLLUTANT_CODES.join(", ")}`,
  })
  .optional();

const rangeSchema = z
  .object({
    from: z.coerce.date({ message: "from має бути датою у форматі ISO 8601" }),
    to: z.coerce.date({ message: "to має бути датою у форматі ISO 8601" }),
    pollutant: pollutantSchema,
  })
  .refine((q) => q.from < q.to, {
    message: "from має бути раніше за to",
    path: ["from"],
  });

const hourRangeSchema = rangeSchema.refine(
  (q) => q.to - q.from <= MAX_HOURLY_DAYS * DAY_MS,
  {
    message: `Для годинних даних період не може бути довшим за ${MAX_HOURLY_DAYS} діб`,
    path: ["to"],
  },
);

const yearSchema = z.object({
  year: z.coerce
    .number({ message: "year має бути числом" })
    .int("year має бути цілим числом")
    .min(2000, "year не може бути меншим за 2000")
    .max(2100, "year не може бути більшим за 2100"),
});

const periodSchema = z.object({
  period: z.enum(["hour", "day", "year"], {
    message: "period має бути hour, day або year",
  }),
});

const timeSchema = z.object({
  time: z.coerce
    .date({ message: "time має бути датою у форматі ISO 8601" })
    .optional(),
});

function formatIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join(".") || "(query)",
    message: issue.message,
  }));
}

function parseQuery(schema, query, res) {
  const parsed = schema.safeParse(query);
  if (parsed.success) return parsed.data;
  res.status(422).json({
    success: false,
    message: "Помилка валідації параметрів запиту",
    errors: formatIssues(parsed.error.issues),
  });
  return null;
}

function normsFor(period) {
  return Object.fromEntries(
    POLLUTANT_CODES.map((p) => [
      p,
      period === "hour"
        ? hourlyNormFor(p, gdkNorms)
        : dailyNormFor(p, gdkNorms, limits827),
    ]),
  );
}

async function loadStation(req, res, next) {
  const station = await findStation(req.params.stationId);
  if (!station) {
    return res
      .status(404)
      .json({
        success: false,
        error: `Станцію ${req.params.stationId} не знайдено`,
      });
  }
  req.station = station;
  next();
}

router.get("/", async (req, res) => {
  const stations = await listStations();
  res.json({ success: true, count: stations.length, data: stations });
});

router.get("/:stationId", loadStation, (req, res) => {
  res.json({ success: true, data: req.station });
});

router.get("/:stationId/stats", loadStation, async (req, res) => {
  const p = parseQuery(periodSchema, req.query, res);
  if (!p) return;
  const stationId = req.station.station_id;

  if (p.period === "year") {
    const q = parseQuery(yearSchema, req.query, res);
    if (!q) return;
    const range = yearRange(q.year);
    const data = await annualStats({ stationId, ...range });
    return res.json({
      success: true,
      station_id: stationId,
      period: "year",
      year: q.year,
      from: range.from,
      to: range.to,
      data,
    });
  }

  const q = parseQuery(
    p.period === "hour" ? hourRangeSchema : rangeSchema,
    req.query,
    res,
  );
  if (!q) return;
  const load = p.period === "hour" ? hourlyValues : dailyStats;
  const data = await load({
    stationId,
    from: q.from,
    to: q.to,
    pollutant: q.pollutant,
  });

  res.json({
    success: true,
    station_id: stationId,
    period: p.period,
    from: q.from,
    to: q.to,
    count: data.length,
    norms: normsFor(p.period),
    data,
  });
});

router.get("/:stationId/aqi", loadStation, async (req, res) => {
  const q = parseQuery(timeSchema, req.query, res);
  if (!q) return;
  const time = q.time ?? new Date();
  const result = await aqiAt({ stationId: req.station.station_id, time });

  if (!result) {
    return res.status(404).json({
      success: false,
      error: `Немає вимірювань за годину до ${time.toISOString()}`,
    });
  }
  res.json({
    success: true,
    station_id: req.station.station_id,
    requested_time: time,
    data: result,
    source: aqiUa.document,
  });
});

router.get("/:stationId/annual", loadStation, async (req, res) => {
  const q = parseQuery(yearSchema, req.query, res);
  if (!q) return;
  const range = yearRange(q.year);
  const report = await annualReport({
    stationId: req.station.station_id,
    ...range,
  });

  res.json({
    success: true,
    station: req.station,
    year: q.year,
    period: {
      from: range.from,
      to: range.to,
      expected_hours: range.expectedHours,
    },
    data: report,
  });
});

router.get("/:stationId/alerts", loadStation, async (req, res) => {
  const q = parseQuery(rangeSchema, req.query, res);
  if (!q) return;
  const data = await listAlerts({ stationId: req.station.station_id, ...q });
  res.json({
    success: true,
    station_id: req.station.station_id,
    count: data.length,
    data,
  });
});

export default router;
