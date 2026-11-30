import { Schema, model } from "mongoose";

const stationSchema = new Schema(
  {
    station_id: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },

    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },

    population: { type: Number, required: true, min: 0 },
    settlement_type: {
      type: String,
      required: true,
      enum: ["city", "town", "village"],
    },
  },
  { timestamps: true },
);

export const Station = model("Station", stationSchema);
