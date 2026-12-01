
import { useState } from "react";
import MeasurementsPage from "./components/MeasurementsPage.jsx";
import StationPage from "./components/StationPage.jsx";
import V8Page from "./components/V8Page.jsx";
import "./App.css";

function App() {
  const [activePage, setActivePage] = useState("measurements");

  return (
    <main className="app">
      <header className="app-header">
        <h1>Екологічний моніторинг</h1>
        <p>Моніторинг якості повітря в містах України</p>
      </header>

      <nav className="app-navigation">
        <button
          type="button"
          className={`nav-button ${
            activePage === "measurements" ? "active" : ""
          }`}
          onClick={() => setActivePage("measurements")}
        >
          Вимірювання
        </button>

        <button
          type="button"
          className={`nav-button ${
            activePage === "stations" ? "active" : ""
          }`}
          onClick={() => setActivePage("stations")}
        >
          Станції моніторингу
        </button>

        <button
          type="button"
          className={`nav-button ${
            activePage === "v8" ? "active" : ""
          }`}
          onClick={() => setActivePage("v8")}
        >
          Розрахунок В8
        </button>
      </nav>

      {activePage === "measurements" && <MeasurementsPage />}
      {activePage === "stations" && <StationPage />}
      {activePage === "v8" && <V8Page />}
    </main>
  );
}

export default App;
