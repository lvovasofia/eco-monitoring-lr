import { Schema, model } from "mongoose";
import { POLLUTANT_CODES } from "../eco/pollutants.js";

const alertSchema = new Schema(
  {
    station_id: { type: String, required: true },
    pollutant: { type: String, required: true, enum: POLLUTANT_CODES },
    period: { type: String, required: true, enum: ["hour", "day"] },
    time: { type: Date, required: true },

    value: { type: Number, required: true },
    unit: { type: String, required: true },

    norm_type: {
      type: String,
      required: true,
      enum: ["gdk_mr", "gdk_sd", "limit_827"],
    },
    norm_value: { type: Number, required: true },
    ratio: { type: Number, required: true },
    source: { type: String, required: true },
  },
  { collection: "alerts", timestamps: true },
);

alertSchema.index({ station_id: 1, time: 1 });

export const Alert = model("Alert", alertSchema);
