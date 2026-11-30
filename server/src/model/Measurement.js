import { Schema, model } from "mongoose";
import { POLLUTANT_CODES, QUALITY } from "../eco/pollutants.js";

const pollutantValueSchema = new Schema(
  {
    pollutant: { type: String, required: true, enum: POLLUTANT_CODES },
    value: { type: Number, required: true },
    unit: { type: String, required: true },
    quality: { type: String, enum: QUALITY, default: "valid" },
    quality_reason: { type: String },
  },
  { _id: false },
);

const measurementSchema = new Schema(
  {
    station_id: { type: String, required: true, trim: true },
    measurement_time: { type: Date, required: true },
    pollutants: { type: [pollutantValueSchema], default: [] },
  },
  { collection: "measurements" },
);

measurementSchema.index(
  { station_id: 1, measurement_time: 1 },
  { unique: true },
);

export const Measurement = model("Measurement", measurementSchema);
