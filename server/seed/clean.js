import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../src/config/database.js";
import { cleanMeasurements } from "../src/services/cleaning.js";
import { yearStartUtc, hoursInYear } from "./yearSeries.js";

function parseArgs(argv) {
  const args = { station: "KYIV-01", year: new Date().getFullYear() - 1 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--station") args.station = argv[++i];
    else if (argv[i] === "--year") args.year = Number(argv[++i]);
  }
  return args;
}

async function main() {
  const { station, year } = parseArgs(process.argv.slice(2));
  const from = yearStartUtc(year);
  const to = new Date(from.getTime() + hoursInYear(year) * 3600 * 1000);

  await connectDB();
  console.log(`Очищення: станція ${station}, ${year} рік`);
  const report = await cleanMeasurements({ stationId: station, from, to });

  console.log(`Оброблено вимірювань: ${report.documents}`);
  console.table(
    Object.entries(report.by_pollutant).map(([pollutant, r]) => ({
      Речовина: pollutant,
      Усього: r.total,
      Дійсних: r.valid,
      Відкинуто: r.invalid,
      "Від'ємних": r.negative,
      "Вище межі": r.above_physical_limit,
    })),
  );
}

main()
  .catch((err) => {
    console.error("Помилка:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
