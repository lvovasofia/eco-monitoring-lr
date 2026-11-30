import { Schema, model } from "mongoose";
import { POLLUTANT_CODES } from "../eco/pollutants.js";

const dailyStatSchema = new Schema(
  {
    station_id: { type: String, required: true },
    day: { type: Date, required: true },
    pollutant: { type: String, required: true, enum: POLLUTANT_CODES },

    mean: { type: Number, default: null },
    max: { type: Number, default: null },
    hours: { type: Number, required: true },
    complete: { type: Boolean, required: true },
    max_8h: { type: Number, default: null },
  },
  { collection: "daily_stats", timestamps: true },
);

dailyStatSchema.index(
  { station_id: 1, pollutant: 1, day: 1 },
  { unique: true },
);

export const DailyStat = model("DailyStat", dailyStatSchema);
