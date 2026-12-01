
import "./V8Results.css";

const UNIT_NAMES = {
  thousand_m3: "тис. м³",
  t: "т",
  kt: "кт",
};

const FORMULA_NAMES = {
  mass_kt: "Маса палива, кт",
  activity_data_tj: "Дані про діяльність, ТДж",
  emissions_t: "Викиди CO₂, т",
  uncertainty_abs_t: "Абсолютна невизначеність",
  tax_uah: "Екологічний податок",
};

function formatNumber(value, digits = 4) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number.toFixed(digits)
    : "—";
}

function formatPercent(value) {
  return typeof value === "number"
    ? `${formatNumber(value * 100, 2)}%`
    : "—";
}

function V8Results({ result }) {
  const { data, passport } = result;

  if (!data) return null;

  return (
    <section className="v8-results">
      <h3>Результати розрахунку</h3>

      {passport?.inputs?.enterprise && (
        <p className="v8-enterprise-name">
          Підприємство:{" "}
          <strong>{passport.inputs.enterprise}</strong>
        </p>
      )}

      <div className="v8-results-grid">
        <div className="v8-result-card">
          <span>Загальні викиди CO₂</span>
          <strong>
            {formatNumber(data.total_emissions_t)} т
          </strong>
        </div>

        <div className="v8-result-card">
          <span>Абсолютна невизначеність</span>
          <strong>
            ±{formatNumber(data.uncertainty_abs_t)} т
          </strong>
        </div>

        <div className="v8-result-card">
          <span>Відносна невизначеність</span>
          <strong>
            {formatPercent(data.uncertainty_rel)}
          </strong>
        </div>

        <div className="v8-result-card">
          <span>База оподаткування</span>
          <strong>
            {formatNumber(data.taxable_base_t)} т
          </strong>
        </div>

        <div className="v8-result-card v8-tax-card">
          <span>Екологічний податок</span>
          <strong>
            {formatNumber(data.tax_uah, 2)} грн
          </strong>
        </div>
      </div>

      {Number(data.taxable_base_t) === 0 && (
        <p className="v8-tax-note">
          За результатами розрахунку база оподаткування
          дорівнює нулю.
        </p>
      )}

      <h3>Деталізація розрахунку за видами палива</h3>

      <div className="v8-table-container">
        <table className="v8-results-table">
          <thead>
            <tr>
              <th>Паливо</th>
              <th>Кількість</th>
              <th>Маса, кт</th>
              <th>ДД, ТДж</th>
              <th>КВ, т CO₂/ТДж</th>
              <th>КО</th>
              <th>Викиди CO₂, т</th>
              <th>Невизначеність, %</th>
              <th>Абс. невизначеність, т</th>
            </tr>
          </thead>

          <tbody>
            {data.fuels?.map((fuel, index) => (
              <tr key={`${fuel.fuel}-${index}`}>
                <td>
                  <strong>{fuel.name}</strong>

                  {fuel.is_biomass && (
                    <span className="v8-biomass-label">
                      Біомаса
                    </span>
                  )}
                </td>

                <td>
                  {formatNumber(fuel.amount, 3)}{" "}
                  {UNIT_NAMES[fuel.unit] || fuel.unit}
                </td>

                <td>
                  {formatNumber(fuel.mass_kt, 8)}
                </td>

                <td>
                  {formatNumber(fuel.activity_data_tj, 6)}
                </td>

                <td>
                  {formatNumber(fuel.ef_t_co2_per_tj, 2)}
                </td>

                <td>
                  {formatNumber(fuel.ox_factor, 2)}
                </td>

                <td>
                  <strong>
                    {formatNumber(fuel.emissions_t)}
                  </strong>
                </td>

                <td>
                  {formatPercent(fuel.uncertainty_rel)}
                </td>

                <td>
                  {formatNumber(fuel.uncertainty_abs_t)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="v8-results-note">
        ДД — дані про діяльність; КВ — коефіцієнт
        викидів; КО — коефіцієнт окислення.
      </p>

      {passport && (
        <div className="v8-passport">
          <h3>Паспорт розрахунку</h3>

          <div className="v8-passport-section">
            <h4>Методика розрахунку</h4>
            <p>{passport.method}</p>
          </div>

          <div className="v8-passport-section">
            <h4>Вхідні дані</h4>

            <p>
              Підприємство:{" "}
              <strong>
                {passport.inputs?.enterprise || "—"}
              </strong>
            </p>

            <p>
              Рік:{" "}
              {passport.inputs?.year ?? "Не зазначено"}
            </p>

            {passport.inputs?.fuels?.map((fuel, index) => (
              <p key={index}>
                Паливо №{index + 1}:{" "}
                {data.fuels?.[index]?.name || fuel.fuel}
                {" — "}
                {fuel.amount}{" "}
                {UNIT_NAMES[fuel.unit] || fuel.unit};
                невизначеність:{" "}
                {formatPercent(fuel.uncertainty)}
              </p>
            ))}
          </div>

          <div className="v8-passport-section">
            <h4>Формули розрахунку</h4>

            {Object.entries(passport.formulas || {}).map(
              ([key, formula]) => (
                <div className="v8-formula" key={key}>
                  <strong>
                    {FORMULA_NAMES[key] || key}
                  </strong>
                  <code>{formula}</code>
                </div>
              )
            )}
          </div>

          <div className="v8-passport-section">
            <h4>Використані коефіцієнти</h4>

            <div className="v8-table-container">
              <table className="v8-results-table">
                <thead>
                  <tr>
                    <th>Паливо</th>
                    <th>НТЗ, ТДж/кт</th>
                    <th>КВ, т CO₂/ТДж</th>
                    <th>КО</th>
                    <th>Густина, т/тис. м³</th>
                    <th>Чинний з</th>
                  </tr>
                </thead>

                <tbody>
                  {passport.coefficients?.map(
                    (item, index) => (
                      <tr key={index}>
                        <td>
                          {data.fuels?.find(
                            (fuel) =>
                              fuel.fuel === item.fuel
                          )?.name || item.fuel}
                        </td>

                        <td>
                          {formatNumber(
                            item.ncv_tj_per_kt,
                            2
                          )}
                        </td>

                        <td>
                          {formatNumber(
                            item.ef_t_co2_per_tj,
                            2
                          )}
                        </td>

                        <td>
                          {formatNumber(
                            item.ox_factor,
                            2
                          )}
                        </td>

                        <td>
                          {formatNumber(
                            item.density_t_per_thousand_m3,
                            3
                          )}
                        </td>

                        <td>
                          {item.valid_from || "—"}
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>

            <h4>Джерела коефіцієнтів</h4>

            {passport.coefficients?.map((item, index) => (
              <p className="v8-source" key={index}>
                <strong>
                  {data.fuels?.find(
                    (fuel) => fuel.fuel === item.fuel
                  )?.name || item.fuel}:
                </strong>{" "}
                {item.source}
              </p>
            ))}
          </div>

          {passport.tax && (
            <div className="v8-passport-section">
              <h4>Екологічний податок</h4>

              <p>
                Ставка:{" "}
                <strong>
                  {passport.tax.rate_uah_per_t} грн/т
                </strong>
              </p>

              <p>
                Зменшення бази оподаткування:{" "}
                <strong>
                  {passport.tax.base_deduction_t_per_year}
                  {" т/рік"}
                </strong>
              </p>

              <p className="v8-source">
                {passport.tax.source}
              </p>
            </div>
          )}

          <div className="v8-passport-section">
            <h4>Метод оцінки невизначеності</h4>
            <p>{passport.uncertainty_method}</p>
          </div>

          <p className="v8-norms-version">
            Версія нормативів:{" "}
            <strong>{passport.norms_version}</strong>
          </p>
        </div>
      )}
    </section>
  );
}

export default V8Results;
