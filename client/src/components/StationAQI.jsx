
import { useEffect, useState } from "react";
import { getStationAQI } from "../services/stationApi.js";
import "./StationAQI.css";


function StationAQI({ stationId }) {
  const [time, setTime] = useState("2025-07-15T12:00");
  const [aqi, setAqi] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!stationId || !time) return;

    let cancelled = false;

    async function loadAQI() {
      try {
        setLoading(true);
        setError("");
        setAqi(null);

        const isoTime = new Date(`${time}Z`).toISOString();

        const data = await getStationAQI(
          stationId,
          isoTime
        );

        if (!cancelled) {
          setAqi(data);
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

    loadAQI();

    return () => {
      cancelled = true;
    };
  }, [stationId, time]);

  return (
    <section className="aqi-section">
      <h3>Індекс якості повітря (AQI)</h3>

      <div className="aqi-controls">
        <label htmlFor="aqi-time">
          Дата та час вимірювання (UTC):
        </label>

        <input
          id="aqi-time"
          type="datetime-local"
          value={time}
          onChange={(event) => setTime(event.target.value)}
        />
      </div>

      {!time ? (
        <p>Оберіть дату та час.</p>
      ) : loading ? (
        <p>Завантаження індексу якості повітря...</p>
      ) : error ? (
        <p className="error">Помилка: {error}</p>
      ) : aqi ? (
        <>
          <div
            className="aqi-category"
            style={{
              backgroundColor: aqi.category?.color || "#e2e8f0",
            }}
          >
            <span>Якість повітря</span>

            <h2>{aqi.category?.name ?? "Невідомо"}</h2>

            <p>Рівень: {aqi.level ?? "—"}</p>

            <p>
              Найгірша забруднювальна речовина:{" "}
              <strong>{aqi.worst_pollutant ?? "—"}</strong>
            </p>
          </div>

          <p
            className={
              aqi.complete ? "aqi-complete" : "aqi-incomplete"
            }
          >
            {aqi.complete
              ? "✓ Повний набір даних"
              : "⚠ Неповний набір даних"}
          </p>

          <h4>Показники забруднювальних речовин</h4>

          <div className="table-container">
            <table className="aqi-table">
              <thead>
                <tr>
                  <th>Речовина</th>
                  <th>Значення, мкг/м³</th>
                  <th>Категорія</th>
                </tr>
              </thead>

              <tbody>
                {Object.entries(aqi.sub_indices || {}).map(
                  ([pollutant, index]) => (
                    <tr key={pollutant}>
                      <td>{pollutant}</td>
                      <td>
                        {index.value?.toFixed(1) ?? "—"}
                      </td>
                      <td>
                        <span
                          className="aqi-badge"
                          style={{
                            backgroundColor: index.color,
                          }}
                        >
                          {index.name}
                        </span>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>Дані відсутні.</p>
      )}
    </section>
  );
}

export default StationAQI;
