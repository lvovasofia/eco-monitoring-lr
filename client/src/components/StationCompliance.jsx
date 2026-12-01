
import "./StationCompliance.css";

const periodNames = {
  hour: "Година",
  day: "Доба",
  year: "Рік",
  max_daily_8h: "Максимальне добове 8-годинне середнє",
};

function formatNumber(value) {
  return typeof value === "number"
    ? Number(value.toFixed(2))
    : "—";
}

function StationCompliance({ compliance = [] }) {
  const passed = compliance.filter(
    (item) => item.ok === true
  ).length;

  return (
    <section className="compliance-section">
      <h4>Відповідність нормативам №827</h4>

      {compliance.length === 0 ? (
        <p>Дані про відповідність нормативам відсутні.</p>
      ) : (
        <>
          <div className="compliance-summary">
            Виконано нормативів: {passed} із{" "}
            {compliance.length}
          </div>

          <div className="table-container">
            <table className="compliance-table">
              <thead>
                <tr>
                  <th>Речовина</th>
                  <th>Період</th>
                  <th>Граничне значення</th>
                  <th>Допустимо перевищень</th>
                  <th>Фактичний показник</th>
                  <th>Відповідність</th>
                </tr>
              </thead>

              <tbody>
                {compliance.map((item, index) => (
                  <tr key={`${item.pollutant}-${item.period}-${index}`}>
                    <td>{item.pollutant}</td>

                    <td>
                      {periodNames[item.period] ||
                        item.period}
                    </td>

                    <td>
                      {formatNumber(item.limit)}{" "}
                      {item.unit}
                    </td>

                    <td>
                      {item.allowed_exceedances ?? "—"}
                    </td>

                    <td>
                      {formatNumber(item.actual)}
                      {item.period === "year"
                        ? ` ${item.unit}`
                        : item.allowed_exceedances != null
                        ? " перевищень"
                        : ""}
                    </td>

                    <td>
                      <span
                        className={`compliance-badge ${
                          item.ok === true
                            ? "compliance-ok"
                            : item.ok === false
                            ? "compliance-fail"
                            : "compliance-unknown"
                        }`}
                      >
                        {item.ok === true
                          ? "✓ Відповідає"
                          : item.ok === false
                          ? "✗ Не відповідає"
                          : "Немає даних"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="compliance-note">
            Результати перевірки отримано з API.
            Для річних нормативів відображається
            середньорічна концентрація, для нормативів
            із допустимою кількістю перевищень —
            фактична кількість перевищень.
          </p>
        </>
      )}
    </section>
  );
}

export default StationCompliance;
