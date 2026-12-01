
import { useEffect, useState } from "react";
import { getV8Norms, calculateV8 } from "../services/v8Api.js";
import "./V8Page.css";
import V8Results from "./V8Results.jsx";


const UNIT_NAMES = {
  thousand_m3: "тис. м³",
  t: "т",
  kt: "кт",
};

function createFuelRow(norms, fuelId) {
  const fuel =
    norms.fuels.find((item) => item.fuel === fuelId) ||
    norms.fuels[0];

  const instrument =
    fuel.fuel === "natural_gas"
      ? "membrane_gas_meter"
      : "weighing_tier1";

  const uncertainty = norms.uncertainty.find(
    (item) => item.instrument === instrument
  );

  return {
    fuel: fuel.fuel,
    amount: "",
    unit: fuel.units[0],
    uncertainty: uncertainty
      ? String(Number((uncertainty.relative * 100).toFixed(6)))
      : "",
  };
}

function V8Page() {
  const [norms, setNorms] = useState(null);
  const [enterprise, setEnterprise] = useState("");
  const [fuels, setFuels] = useState([]);

  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function loadNorms() {
      try {
        setLoading(true);
        setError("");

        const data = await getV8Norms();

        if (!cancelled) {
          setNorms(data);
          setFuels([createFuelRow(data)]);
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

    loadNorms();

    return () => {
      cancelled = true;
    };
  }, []);

  function updateFuel(index, field, value) {
    setFuels((previous) =>
      previous.map((row, i) => {
        if (i !== index) return row;

        if (field === "fuel") {
          return {
            ...createFuelRow(norms, value),
            amount: row.amount,
          };
        }

        return {
          ...row,
          [field]: value,
        };
      })
    );

    setFieldErrors({});
    setResult(null);
  }

  function addFuel() {
    setFuels((previous) => [
      ...previous,
      createFuelRow(norms),
    ]);

    setFieldErrors({});
    setResult(null);
  }

  function removeFuel(index) {
    setFuels((previous) =>
      previous.filter((_, i) => i !== index)
    );

    setFieldErrors({});
    setResult(null);
  }

  function renderFieldError(field) {
    return fieldErrors[field] ? (
      <span className="v8-field-error">
        {fieldErrors[field]}
      </span>
    ) : null;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setFieldErrors({});
    setResult(null);

    const payload = {
      enterprise: enterprise.trim(),
      fuels: fuels.map((row) => ({
        fuel: row.fuel,
        amount: row.amount === "" ? null : Number(row.amount),
        unit: row.unit,
        uncertainty:
          row.uncertainty === ""
            ? null
            : Number(row.uncertainty) / 100,
      })),
    };

    try {
      setCalculating(true);

      const response = await calculateV8(payload);

      if (!response.success) {
        const errors = {};

        for (const item of response.errors || []) {
          errors[item.field] = item.message;
        }

        setFieldErrors(errors);
        setError(
          response.message || "Перевірте введені дані."
        );

        return;
      }

      setResult(response);
    } catch (err) {
      setError(err.message);
    } finally {
      setCalculating(false);
    }
  }

  return (
    <section className="v8-page">
      <h2>Розрахунок викидів CO₂ — варіант 8</h2>

      <p className="v8-description">
        Розрахунок викидів діоксиду вуглецю від
        спалювання палива та екологічного податку.
      </p>

      {loading && (
        <p className="v8-loading">
          Завантаження нормативів...
        </p>
      )}

      {error && <p className="error">{error}</p>}

      {!loading && norms && (
        <form
          className="v8-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <fieldset disabled={calculating}>
            <div className="v8-field">
              <label htmlFor="enterprise">
                Назва підприємства
              </label>

              <input
                id="enterprise"
                type="text"
                value={enterprise}
                placeholder="КП «Носівські теплові мережі»"
                onChange={(event) => {
                  setEnterprise(event.target.value);
                  setFieldErrors({});
                  setResult(null);
                }}
              />

              {renderFieldError("enterprise")}
            </div>

            <h3>Використане паливо</h3>

            {fuels.map((row, index) => {
              const selectedFuel = norms.fuels.find(
                (item) => item.fuel === row.fuel
              );

              return (
                <div className="v8-fuel-card" key={index}>
                  <div className="v8-fuel-header">
                    <h4>Паливо №{index + 1}</h4>

                    <button
                      type="button"
                      className="v8-remove-button"
                      disabled={fuels.length === 1}
                      onClick={() => removeFuel(index)}
                    >
                      Видалити
                    </button>
                  </div>

                  <div className="v8-field">
                    <label>Вид палива</label>

                    <select
                      value={row.fuel}
                      onChange={(event) =>
                        updateFuel(
                          index,
                          "fuel",
                          event.target.value
                        )
                      }
                    >
                      {norms.fuels.map((fuel) => (
                        <option
                          key={fuel.fuel}
                          value={fuel.fuel}
                        >
                          {fuel.name}
                        </option>
                      ))}
                    </select>

                    {renderFieldError(
                      `fuels.${index}.fuel`
                    )}
                  </div>

                  <div className="v8-fields-row">
                    <div className="v8-field">
                      <label>Кількість палива</label>

                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={row.amount}
                        placeholder="9.65"
                        onChange={(event) =>
                          updateFuel(
                            index,
                            "amount",
                            event.target.value
                          )
                        }
                      />

                      {renderFieldError(
                        `fuels.${index}.amount`
                      )}
                    </div>

                    <div className="v8-field">
                      <label>Одиниця вимірювання</label>

                      <select
                        value={row.unit}
                        onChange={(event) =>
                          updateFuel(
                            index,
                            "unit",
                            event.target.value
                          )
                        }
                      >
                        {selectedFuel?.units.map((unit) => (
                          <option key={unit} value={unit}>
                            {UNIT_NAMES[unit] || unit}
                          </option>
                        ))}
                      </select>

                      {renderFieldError(
                        `fuels.${index}.unit`
                      )}
                    </div>

                    <div className="v8-field">
                      <label>Невизначеність, %</label>

                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="any"
                        value={row.uncertainty}
                        onChange={(event) =>
                          updateFuel(
                            index,
                            "uncertainty",
                            event.target.value
                          )
                        }
                      />

                      {renderFieldError(
                        `fuels.${index}.uncertainty`
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {renderFieldError("fuels")}

            <button
              type="button"
              className="v8-add-button"
              onClick={addFuel}
            >
              + Додати паливо
            </button>

            <div className="v8-tax-info">
              <h3>Нормативи екологічного податку</h3>

              <p>
                Ставка податку:{" "}
                <strong>
                  {norms.tax.rate_uah_per_t} грн/т CO₂
                </strong>
              </p>

              <p>
                Зменшення бази оподаткування:{" "}
                <strong>
                  {norms.tax.base_deduction_t_per_year} т/рік
                </strong>
              </p>

              <small>
                Версія нормативів: {norms.version}
              </small>
            </div>

            <button
              type="submit"
              className="v8-calculate-button"
              disabled={calculating}
            >
              {calculating
                ? "Виконується розрахунок..."
                : "Розрахувати викиди CO₂"}
            </button>
          </fieldset>
        </form>
      )}
{result && <V8Results result={result} />}
    </section>
  );
}

export default V8Page;
