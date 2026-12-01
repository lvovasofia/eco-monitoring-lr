
import { useEffect, useState } from "react";
import { getStationAnnual } from "../services/stationApi.js";
import "./StationAnnual.css";
import StationCompliance from "./StationCompliance.jsx";
import StationAQIDistribution from "./StationAQIDistribution.jsx";

function formatNumber(value, digits = 2) {
  return typeof value === "number"
    ? value.toFixed(digits)
    : "—";
}

function StationAnnual({ stationId }) {
  const [year, setYear] = useState("2025");
  const [annual, setAnnual] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!stationId || !year) return;

    let cancelled = false;

    async function loadAnnual() {
      try {
        setLoading(true);
        setError("");
        setAnnual(null);

        const data = await getStationAnnual(
          stationId,
          year
        );

        if (!cancelled) {
          setAnnual(data);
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

    loadAnnual();

    return () => {
      cancelled = true;
    };
  }, [stationId, year]);

  return (
    <section className="annual-section">
      <h3>Річна статистика станції</h3>

      <div className="annual-controls">
        <label htmlFor="annual-year">
          Оберіть рік:
        </label>

        <select
          id="annual-year"
          value={year}
          onChange={(event) =>
            setYear(event.target.value)
          }
        >
          <option value="2024">2024</option>
          <option value="2025">2025</option>
          <option value="2026">2026</option>
        </select>
      </div>

      {loading ? (
        <p className="annual-loading">
          Завантаження річної статистики...
        </p>
      ) : error ? (
        <p className="error">Помилка: {error}</p>
      ) : annual ? (
        <>
          <div className="iza-card">
            <p>Індекс забруднення атмосфери (ІЗА)</p>

            <strong>
              {formatNumber(annual.iza?.value)}
            </strong>

            <p>За {year} рік</p>
          </div>

          <h4>
            Статистика забруднювальних речовин
          </h4>

          <div className="table-container">
            <table className="annual-table">
              <thead>
                <tr>
                  <th>Речовина</th>
                  <th>Одиниця</th>
                  <th>Середнє за рік</th>
                  <th>Покриття даних, %</th>
                  <th>Повні дні</th>
                  <th>Мінімум</th>
                  <th>Максимум</th>
                  <th>Медіана</th>
                  <th>P90.4</th>
                  <th>P98</th>
                </tr>
              </thead>

              <tbody>
                {Object.entries(
                  annual.stats || {}
                ).map(([pollutant, stats]) => (
                  <tr key={pollutant}>
                    <td>{pollutant}</td>

                    <td>
                      {pollutant === "CO"
                        ? "мг/м³"
                        : "мкг/м³"}
                    </td>

                    <td>
                      {formatNumber(stats.annual_mean)}
                    </td>

                    <td>
                      {typeof stats.coverage === "number"
                        ? formatNumber(
                            stats.coverage * 100,
                            1
                          ) + "%"
                        : "—"}
                    </td>

                    <td>
                      {stats.days_complete ?? "—"} /{" "}
                      {stats.days_total ?? "—"}
                    </td>

                    <td>
                      {formatNumber(stats.daily_mean?.min)}
                    </td>

                    <td>
                      {formatNumber(stats.daily_mean?.max)}
                    </td>

                    <td>
                      {formatNumber(stats.daily_mean?.median)}
                    </td>

                    <td>
                      {formatNumber(stats.daily_mean?.p90_4)}
                    </td>

                    <td>
                      {formatNumber(stats.daily_mean?.p98)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="annual-note">
            Мінімум, максимум, медіана та перцентилі
            розраховані за добовими середніми
            концентраціями.
          </p>
          <StationCompliance
  compliance={annual.compliance_827}
/>
<StationAQIDistribution
  distribution={annual.aqi_distribution}
/>
        </>
      ) : (
        <p>Дані відсутні.</p>
      )}
    </section>
  );
}

export default StationAnnual;
