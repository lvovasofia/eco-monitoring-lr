
import { useEffect, useState } from "react";
import { getStationAlerts } from "../services/stationApi.js";
import "./StationAlerts.css";

const PERIOD_NAMES = {
  hour: "Годинний",
  day: "Добовий",
  max_daily_8h: "8-годинний",
  year: "Річний",
};

function formatNumber(value) {
  return typeof value === "number"
    ? value.toFixed(2)
    : "—";
}

function formatUnit(unit) {
  if (unit === "µg/m3") return "мкг/м³";
  if (unit === "mg/m3") return "мг/м³";
  return unit || "";
}

function formatTime(time, period) {
  const date = new Date(time);

  if (period === "day") {
    return date.toLocaleDateString("uk-UA", {
      timeZone: "Europe/Kyiv",
    });
  }

  return date.toLocaleString("uk-UA", {
    timeZone: "Europe/Kyiv",
  });
}

function StationAlerts({ stationId }) {
  const [from, setFrom] = useState("2025-07-01");
  const [to, setTo] = useState("2025-08-01");

  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!stationId) return;

    let cancelled = false;

    async function loadAlerts() {
      setError("");
      setAlerts([]);

      if (!from || !to || from >= to) {
        setError("Оберіть коректний період.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        const data = await getStationAlerts(
          stationId,
          from,
          to
        );

        if (!cancelled) {
          setAlerts(data);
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

    loadAlerts();

    return () => {
      cancelled = true;
    };
  }, [stationId, from, to]);

  return (
    <section className="station-alerts">
      <h3>Перевищення нормативів</h3>

      <div className="alerts-filters">
        <label>
          Початок періоду:
          <input
            type="date"
            value={from}
            onChange={(event) =>
              setFrom(event.target.value)
            }
          />
        </label>

        <label>
          Кінець періоду:
          <input
            type="date"
            value={to}
            onChange={(event) =>
              setTo(event.target.value)
            }
          />
        </label>
      </div>

      {loading ? (
        <p className="alerts-loading">
          Завантаження перевищень...
        </p>
      ) : error ? (
        <p className="error">Помилка: {error}</p>
      ) : alerts.length === 0 ? (
        <p className="alerts-empty">
          За вибраний період перевищень не знайдено.
        </p>
      ) : (
        <>
          <div className="alerts-summary">
            Виявлено перевищень:{" "}
            <strong>{alerts.length}</strong>
          </div>

          <div className="alerts-table-container">
            <table className="alerts-table">
              <thead>
                <tr>
                  <th>Дата та час</th>
                  <th>Речовина</th>
                  <th>Період</th>
                  <th>Концентрація</th>
                  <th>Норматив</th>
                  <th>Кратність перевищення</th>
                </tr>
              </thead>

              <tbody>
                {alerts.map((alert, index) => (
                  <tr
                    key={`${alert.time}-${alert.pollutant}-${alert.period}-${index}`}
                  >
                    <td>
                      {formatTime(
                        alert.time,
                        alert.period
                      )}
                    </td>

                    <td>
                      <strong>{alert.pollutant}</strong>
                    </td>

                    <td>
                      {PERIOD_NAMES[alert.period] ||
                        alert.period}
                    </td>

                    <td>
                      {formatNumber(alert.value)}{" "}
                      {formatUnit(alert.unit)}
                    </td>

                    <td title={alert.source}>
                      {formatNumber(alert.norm_value)}{" "}
                      {formatUnit(alert.unit)}
                    </td>

                    <td>
                      <span className="alert-ratio">
                        ×{formatNumber(alert.ratio)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="alerts-note">
            Кратність перевищення — відношення фактичної
            концентрації до нормативного значення.
            Наведіть курсор на норматив, щоб переглянути
            його джерело.
          </p>

          <p className="alerts-note">
            Дати та час відображаються за часовим поясом
            Києва. Окреме перевищення не обов'язково
            означає порушення річних вимог ПКМУ № 827.
          </p>
        </>
      )}
    </section>
  );
}

export default StationAlerts;
