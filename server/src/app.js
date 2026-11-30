import express from "express";
import cors from "cors";
import airQualityRouter from "./routes/airQuality.js";
import v8Router from "./routes/v8.js";
import stationsRouter from "./routes/stations.js";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Сервер екологічного моніторингу працює!",
  });
});

app.use("/api/air-quality", airQualityRouter);
app.use("/api/v8", v8Router);
app.use("/api/stations", stationsRouter);

app.use((req, res) => {
  res
    .status(404)
    .json({ success: false, error: `Маршрут ${req.originalUrl} не існує` });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
    error: status === 500 ? "Внутрішня помилка сервера" : err.message,
  });
});

export default app;
