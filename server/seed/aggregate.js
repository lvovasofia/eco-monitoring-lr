import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../src/config/database.js";
import {
  computeDailyStats,
  computeAnnualStats,
} from "../src/services/aggregation.js";
import { yearStartUtc, hoursInYear } from "./yearSeries.js";

function parseArgs(argv) {
  const args = { station: "KYIV-01", year: new Date().getFullYear() - 1 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--station") args.station = argv[++i];
    else if (argv[i] === "--year") args.year = Number(argv[++i]);
  }
  return args;
}

const round = (v, d = 2) =>
  v === null || v === undefined ? "—" : Number(v.toFixed(d));

async function main() {
  const { station, year } = parseArgs(process.argv.slice(2));
  const from = yearStartUtc(year);
  const expectedHours = hoursInYear(year);
  const to = new Date(from.getTime() + expectedHours * 3600 * 1000);

  await connectDB();

  console.log(`Добові агрегати: станція ${station}, ${year} рік`);
  const docs = await computeDailyStats({ stationId: station, from, to });
  console.log(`Записано в daily_stats: ${docs.length} документів`);

  console.log("\nРічна статистика (добові середні — лише за повні доби):");
  const annual = await computeAnnualStats({
    stationId: station,
    from,
    to,
    expectedHours,
  });
  console.table(
    Object.entries(annual).map(([pollutant, s]) => ({
      Речовина: pollutant,
      "Річне середнє": round(s.annual_mean),
      "Повнота, %": round(s.coverage * 100, 1),
      "Повних діб": `${s.days_complete} / ${s.days_total}`,
      "Медіана діб": round(s.daily_mean.median),
      Min: round(s.daily_mean.min),
      Max: round(s.daily_mean.max),
      "P90.4": round(s.daily_mean.p90_4),
      P98: round(s.daily_mean.p98),
    })),
  );
  for (const p of ["CO", "O3"]) {
    if (annual[p]?.daily_max_8h) {
      const m = annual[p].daily_max_8h;
      console.log(
        `${p}: макс. ковзне 8-год середнє за добу — медіана ${round(m.median)}, max ${round(m.max)}`,
      );
    }
  }
}

main()
  .catch((err) => {
    console.error("Помилка:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
