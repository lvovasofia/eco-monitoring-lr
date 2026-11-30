import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../src/config/database.js";
import { generateAlerts, compliance827 } from "../src/services/alerts.js";
import { yearStartUtc, hoursInYear } from "./yearSeries.js";

function parseArgs(argv) {
  const args = { station: "KYIV-01", year: new Date().getFullYear() - 1 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--station") args.station = argv[++i];
    else if (argv[i] === "--year") args.year = Number(argv[++i]);
  }
  return args;
}

const PERIOD = {
  hour: "1 год",
  day: "доба",
  year: "рік",
  max_daily_8h: "макс. 8 год",
};

async function main() {
  const { station, year } = parseArgs(process.argv.slice(2));
  const from = yearStartUtc(year);
  const to = new Date(from.getTime() + hoursInYear(year) * 3600 * 1000);

  await connectDB();

  const { alerts, dailyDocs } = await generateAlerts({
    stationId: station,
    from,
    to,
  });
  console.log(`Записано в alerts: ${alerts.length} перевищень`);

  const summary = {};
  for (const a of alerts) {
    const s = (summary[a.pollutant] ??= { hours: 0, days: 0, maxRatio: 0 });
    if (a.period === "hour") s.hours++;
    else s.days++;
    s.maxRatio = Math.max(s.maxRatio, a.ratio);
  }
  console.table(
    Object.entries(summary).map(([pollutant, s]) => ({
      Речовина: pollutant,
      "Годин > ГДК м.р.": s.hours,
      "Діб > ГДК с.д. / граничної": s.days,
      "Макс. кратність K": Number(s.maxRatio.toFixed(2)),
    })),
  );

  console.log("\nГраничні величини ПКМУ № 827:");
  const checks = await compliance827({
    stationId: station,
    from,
    to,
    dailyDocs,
  });
  console.table(
    checks.map((c) => ({
      Речовина: c.pollutant,
      Період: PERIOD[c.period],
      Норматив: `${c.limit} ${c.unit}`,
      Допустимо: c.period === "year" ? "—" : (c.allowed_exceedances ?? 0),
      Факт: c.actual === null ? "—" : Number(Number(c.actual).toFixed(2)),
      Дотримано: c.ok === null ? "—" : c.ok ? "так" : "НІ",
    })),
  );
}

main()
  .catch((err) => {
    console.error("Помилка:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
