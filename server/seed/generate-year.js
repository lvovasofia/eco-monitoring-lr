import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../src/config/database.js";
import { Station } from "../src/model/Station.js";
import { Measurement } from "../src/model/Measurement.js";
import { generateYearSeries, yearStartUtc, hoursInYear } from "./yearSeries.js";

const STATIONS = {
  "KYIV-01": {
    name: "Київ, центр",
    city: "Київ",
    latitude: 50.4501,
    longitude: 30.5234,
    population: 2952301,
    settlement_type: "city",
  },
};

function parseArgs(argv) {
  const args = {
    station: "KYIV-01",
    year: new Date().getFullYear() - 1,
    seed: 42,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--station") args.station = argv[++i];
    else if (argv[i] === "--year") args.year = Number(argv[++i]);
    else if (argv[i] === "--seed") args.seed = Number(argv[++i]);
    else if (argv[i] === "--dry-run") args.dryRun = true;
  }
  if (!Number.isInteger(args.year))
    throw new Error("Параметр --year має бути цілим числом");
  if (!Number.isInteger(args.seed))
    throw new Error("Параметр --seed має бути цілим числом");
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const meta = STATIONS[args.station];
  if (!meta) {
    throw new Error(
      `Станція ${args.station} невідома. Додайте її в STATIONS у seed/generate-year.js`,
    );
  }

  console.log(
    `Генерація ряду: станція ${args.station}, ${args.year} рік, seed ${args.seed}`,
  );
  const { measurements, summary } = generateYearSeries({
    stationId: args.station,
    year: args.year,
    seed: args.seed,
  });

  console.log(`Годин у році: ${summary.hours_in_year}`);
  console.log(`Документів (годин з даними): ${summary.documents}`);
  console.log(
    `Значень: ${summary.values}, пропусків: ${(summary.missing_share * 100).toFixed(1)} %`,
  );
  console.log(
    `Годин без жодних даних (блоки по кілька діб): ${summary.missing_whole_hours}`,
  );
  console.log("Епізоди пікових концентрацій:");
  for (const e of summary.episodes)
    console.log(`  з ${e.from}, ${e.hours} год, множник ${e.factor}`);
  console.log(`Некоректних значень додано: ${summary.corrupted.length}`);
  for (const c of summary.corrupted)
    console.log(`  ${c.time.toISOString()} ${c.pollutant} = ${c.value}`);

  if (args.dryRun) {
    console.log("--dry-run: у базу нічого не записано");
    return;
  }

  await connectDB();

  await Station.updateOne(
    { station_id: args.station },
    { $set: { station_id: args.station, ...meta } },
    { upsert: true, runValidators: true },
  );

  const from = yearStartUtc(args.year);
  const to = new Date(from.getTime() + hoursInYear(args.year) * 3600 * 1000);
  const deleted = await Measurement.deleteMany({
    station_id: args.station,
    measurement_time: { $gte: from, $lt: to },
  });
  console.log(`Видалено старих вимірювань: ${deleted.deletedCount}`);

  const batchSize = 1000;
  for (let i = 0; i < measurements.length; i += batchSize) {
    await Measurement.insertMany(measurements.slice(i, i + batchSize), {
      ordered: false,
    });
    process.stdout.write(
      `\rЗаписано: ${Math.min(i + batchSize, measurements.length)} / ${measurements.length}`,
    );
  }
  console.log("\nГотово.");
}

main()
  .catch((err) => {
    console.error("Помилка:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
