import { Measurement } from '../model/Measurement.js';
import { cleanPollutants, countByQuality } from '../eco/quality.js';

export async function cleanMeasurements({ stationId, from, to }) {
  const filter = { station_id: stationId, measurement_time: { $gte: from, $lt: to } };
  const cursor = Measurement.find(filter).select('pollutants').lean().cursor();

  const cleanedAll = [];
  let ops = [];

  for await (const doc of cursor) {
    const cleaned = cleanPollutants(doc.pollutants);
    cleanedAll.push(cleaned);
    ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: { pollutants: cleaned } } } });

    if (ops.length === 1000) {
      await Measurement.bulkWrite(ops, { ordered: false });
      ops = [];
    }
  }
  if (ops.length > 0) await Measurement.bulkWrite(ops, { ordered: false });

  return {
    documents: cleanedAll.length,
    by_pollutant: countByQuality(cleanedAll),
  };
}