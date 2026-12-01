import { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";

import { getStationStats } from "../services/stationApi.js";
import "./StationChart.css";

const POLLUTANTS = ["NO2", "PM10", "PM2.5", "SO2", "O3", "CO"];

const dateFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Kyiv",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function prepareChartData(records, from, to) {
  const byDay = new Map(
    records.map((item) => [
      dateFormatter.format(new Date(item.day)),
      item,
    ])
  );

  const result = [];
  const current = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);

  while (current < end) {
    const day = current.toISOString().slice(0, 10);
    const item = byDay.get(day);

    result.push({
      day,
      mean:
        item?.complete && Number.isFinite(item.mean)
          ? item.mean
          : null,
      complete: item?.complete ?? false,
    });

    current.setUTCDate(current.getUTCDate() + 1);
  }

  return result;
}

function StationChart({ stationId }) {
  const [pollutant, setPollutant] = useState("NO2");
  const [from, setFrom] = useState("2025-01-01");
  const [to, setTo] = useState("2026-01-01");

  const [data, setData] = useState([]);
  const [norm, setNorm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!stationId) return;

    let cancelled = false;

    async function loadStats() {
      setError("");
      setData([]);
      setNorm(null);

      if (!from || !to || from >= to) {
        setError("Оберіть коректний період вимірювань.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const result = await getStationStats(
          stationId,
          pollutant,
          from,
          to
        );

        if (!cancelled) {
          setData(prepareChartData(result.data, from, to));
          setNorm(result.norms?.[pollutant] ?? null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadStats();

    return () => {
      cancelled = true;
    };
  }, [stationId, pollutant, from, to]);

  const unit = pollutant === "CO" ? "мг/м³" : "мкг/м³";

  const validDays = data.filter(
    (item) => item.mean !== null
  ).length;

  const missingDays = data.length - validDays;

  const normName =
    norm?.type === "gdk_sd"
      ? "Середньодобова ГДК"
      : "Добовий норматив";

  return (
    <section className="station-chart">
      <h3>Графік добових середніх концентрацій</h3>

      <div className="chart-filters">
        <label>
          Забруднювальна речовина:
          <select
            value={pollutant}
            onChange={(event) =>
              setPollutant(event.target.value)
            }
          >
            {POLLUTANTS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label>
          Початок періоду:
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>

        <label>
          Кінець періоду:
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
      </div>

      {loading ? (
        <p className="chart-loading">
          Завантаження добової статистики...
        </p>
      ) : error ? (
        <p className="error">Помилка: {error}</p>
      ) : validDays === 0 ? (
        <p>За вибраний період немає повних добових даних.</p>
      ) : (
        <>
          <div className="chart-summary">
            <span>
              Повні дні: <strong>{validDays}</strong>
            </span>

            <span>
              Неповні або відсутні дні:{" "}
              <strong>{missingDays}</strong>
            </span>

            <span>
              {norm
                ? `${normName}: ${norm.value} ${unit}`
                : "Добовий норматив відсутній"}
            </span>
          </div>

          <div className="chart-container">
            <ResponsiveContainer width="100%" height={400}>
              <LineChart
                data={data}
                margin={{
                  top: 25,
                  right: 30,
                  left: 15,
                  bottom: 15,
                }}
              >
                <CartesianGrid strokeDasharray="3 3" />

                <XAxis
                  dataKey="day"
                  tickFormatter={(value) =>
                    value.slice(5).split("-").reverse().join(".")
                  }
                  minTickGap={35}
                />

                <YAxis
                  domain={[
                    0,
                    (dataMax) =>
                      Math.ceil(
                        Math.max(dataMax, norm?.value ?? 0) * 1.1
                      ),
                  ]}
                  label={{
                    value: unit,
                    angle: -90,
                    position: "insideLeft",
                  }}
                />

                <Tooltip
                  labelFormatter={(value) => `Дата: ${value}`}
                  formatter={(value) => [
                    `${Number(value).toFixed(2)} ${unit}`,
                    "Добове середнє",
                  ]}
                />

                <Legend />

                <Line
                  type="linear"
                  dataKey="mean"
                  name={`Добове середнє ${pollutant}`}
                  stroke="#0284c7"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />

                {norm && (
                  <ReferenceLine
                    y={norm.value}
                    stroke="#dc2626"
                    strokeWidth={2}
                    strokeDasharray="7 5"
                    label={{
                      value: `${normName}: ${norm.value}`,
                      position: "insideTopRight",
                      fill: "#dc2626",
                    }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>

          {norm?.source && (
            <p className="chart-note">
              Джерело нормативу: {norm.source}
            </p>
          )}

          <p className="chart-note">
            Розриви графіка означають неповні або відсутні
            добові дані. Кінцева дата періоду не включається.
          </p>
        </>
      )}
    </section>
  );
}

export default StationChart;