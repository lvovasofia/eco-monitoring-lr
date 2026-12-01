
import { useEffect, useState } from "react";
import { getStations } from "../services/stationApi.js";
import StationAQI from "./StationAQI.jsx";
import StationAnnual from "./StationAnnual.jsx";
import StationChart from "./StationChart.jsx";
import StationAlerts from "./StationAlerts.jsx";



function StationPage() {
  const [stations, setStations] = useState([]);
  const [stationId, setStationId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadStations() {
      try {
        setLoading(true);
        setError("");

        const data = await getStations();

        if (!cancelled) {
          setStations(data);

          if (data.length > 0) {
            setStationId(data[0].station_id);
          }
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

    loadStations();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedStation = stations.find(
    (station) => station.station_id === stationId
  );

  return (
    <section className="station-page">
      <h2>Станції моніторингу</h2>

      {loading && <p>Завантаження станцій...</p>}

      {error && <p className="error">Помилка: {error}</p>}

      {!loading && !error && stations.length === 0 && (
        <p>Станції не знайдено.</p>
      )}

      {!loading && !error && stations.length > 0 && (
        <>
          <div className="station-controls">
            <label htmlFor="station">
              Оберіть станцію:
            </label>

            <select
              id="station"
              value={stationId}
              onChange={(event) =>
                setStationId(event.target.value)
              }
            >
              {stations.map((station) => (
                <option
                  key={station.station_id}
                  value={station.station_id}
                >
                  {station.name} — {station.station_id}
                </option>
              ))}
            </select>
          </div>

          {selectedStation && (
            <div className="station-info">
              <h3>{selectedStation.name}</h3>

              <p>
                <strong>Ідентифікатор:</strong>{" "}
                {selectedStation.station_id}
              </p>

              <p>
                <strong>Місто:</strong>{" "}
                {selectedStation.city}
              </p>

              <p>
                <strong>Населення:</strong>{" "}
                {selectedStation.population?.toLocaleString(
                  "uk-UA"
                ) ?? "—"}
              </p>
            </div>
          )}
{stationId && (
  <>
    <StationAQI stationId={stationId} />
    <StationAnnual stationId={stationId} />
    <StationChart stationId={stationId} />
    <StationAlerts stationId={stationId} />
  </>
)}
        </>
      )}
    </section>
  );
}

export default StationPage;
