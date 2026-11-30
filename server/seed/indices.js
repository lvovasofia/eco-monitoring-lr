import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/database.js';
import { aqiAt, aqiDistribution, izaForPeriod } from '../src/services/indices.js';
import { aqiUa } from '../src/eco/norms/index.js';
import { yearStartUtc, hoursInYear } from './yearSeries.js';

function parseArgs(argv) {
  const args = { station: 'KYIV-01', year: new Date().getFullYear() - 1, time: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--station') args.station = argv[++i];
    else if (argv[i] === '--year') args.year = Number(argv[++i]);
    else if (argv[i] === '--time') args.time = new Date(argv[++i]);
  }
  return args;
}

async function main() {
  const { station, year, time } = parseArgs(process.argv.slice(2));
  const from = yearStartUtc(year);
  const to = new Date(from.getTime() + hoursInYear(year) * 3600 * 1000);
  const moment = time ?? new Date(`${year}-07-15T12:00:00Z`);

  await connectDB();

  const now = await aqiAt({ stationId: station, time: moment });
  console.log(`Індекс якості повітря (наказ № 590) на ${moment.toISOString()}:`);
  if (!now) {
    console.log('  даних за цю годину немає');
  } else {
    console.log(`  загальна категорія: ${now.category.name} (найгірша речовина — ${now.worst_pollutant})`);
    console.log(`  повний набір речовин: ${now.complete ? 'так' : 'ні'}`);
    console.table(
      Object.entries(now.sub_indices).map(([p, s]) => ({
        'Речовина': p,
        'Значення, мкг/м³': s.value,
        'Категорія': s.name,
      })),
    );
  }

  console.log(`\nРозподіл годин за категоріями індексу за ${year} рік:`);
  const dist = await aqiDistribution({ stationId: station, from, to });
  console.table(
    aqiUa.categories.map((c) => ({ 'Категорія': c.name, 'Годин': dist.counts[c.key] })),
  );
  console.log(`Годин з неповним набором речовин: ${dist.incomplete}`);

  console.log(`\nІндекс забруднення атмосфери (ІЗА) за ${year} рік:`);
  const result = await izaForPeriod({ stationId: station, from, to });
  console.table(
    result.terms.map((t) => ({
      'Речовина': t.pollutant,
      'Cᵢ (річне)': Number(t.annual_mean.toFixed(3)),
      'ГДК с.д.': t.gdk_sd,
      'Клас': t.hazard_class,
      'k': t.k,
      'Cᵢ/ГДК': Number(t.ratio.toFixed(3)),
      '(Cᵢ/ГДК)^k': Number(t.term.toFixed(3)),
    })),
  );
  console.log(`ІЗА = ${result.value.toFixed(2)}`);
}

main()
  .catch((err) => {
    console.error('Помилка:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());