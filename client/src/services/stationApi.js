
const API_URL = "http://localhost:3000/api/stations";

async function fetchData(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Помилка сервера: ${response.status}`);
  }

  const result = await response.json();

  if (!result.success) {
    throw new Error(result.message || "Помилка отримання даних");
  }

  return result;
}

// Отримання списку станцій
export async function getStations() {
  const result = await fetchData(API_URL);
  return result.data;
}

// Отримання індексу якості повітря
export async function getStationAQI(stationId, time) {
  const params = new URLSearchParams({ time });

  const result = await fetchData(
    `${API_URL}/${encodeURIComponent(stationId)}/aqi?${params}`
  );

  return result.data;
}

// Отримання річної статистики
export async function getStationAnnual(stationId, year) {
  const params = new URLSearchParams({ year });

  const result = await fetchData(
    `${API_URL}/${encodeURIComponent(stationId)}/annual?${params}`
  );

  return result.data;
}

// Отримання статистики для графіка
export async function getStationStats(
  stationId,
  pollutant,
  from,
  to
) {
  const params = new URLSearchParams({
    period: "day",
    from,
    to,
    pollutant,
  });

  const result = await fetchData(
    `${API_URL}/${encodeURIComponent(stationId)}/stats?${params}`
  );

  if (!Array.isArray(result.data)) {
    throw new Error("Некоректна відповідь API");
  }

  return result;
}

// Отримання інформації про перевищення нормативів
export async function getStationAlerts(stationId, from, to) {
  const params = new URLSearchParams({ from, to });

  const result = await fetchData(
    `${API_URL}/${encodeURIComponent(stationId)}/alerts?${params}`
  );

  return result.data;
}
