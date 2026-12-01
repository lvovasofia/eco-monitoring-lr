
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import "./StationAQIDistribution.css";

const categories = {
  good: {
    name: "Добрий",
    color: "#00dddd",
  },
  fair: {
    name: "Допустимий",
    color: "#50c878",
  },
  moderate: {
    name: "Помірний",
    color: "#facc15",
  },
  unsatisfactory: {
    name: "Незадовільний",
    color: "#fb923c",
  },
  poor: {
    name: "Поганий",
    color: "#ef4444",
  },
  very_poor: {
    name: "Дуже поганий",
    color: "#9333ea",
  },
};

function StationAQIDistribution({ distribution }) {
  const counts = distribution?.counts || {};

  const data = Object.entries(categories).map(
    ([key, category]) => ({
      name: category.name,
      color: category.color,
      value: counts[key] ?? 0,
    })
  );

  const total = data.reduce(
    (sum, item) => sum + item.value,
    0
  );

  return (
    <section className="distribution-section">
      <h4>Річний розподіл категорій AQI</h4>

      {total === 0 ? (
        <p>Дані для побудови діаграми відсутні.</p>
      ) : (
        <>
          <div className="distribution-chart">
            <ResponsiveContainer width="100%" height={350}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={75}
                  outerRadius={125}
                  paddingAngle={1}
                >
                  {data.map((item) => (
                    <Cell
                      key={item.name}
                      fill={item.color}
                    />
                  ))}
                </Pie>

                <Tooltip
                  formatter={(value) => [
                    value,
                    "Кількість",
                  ]}
                />

                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="distribution-summary">
            {data.map((item) => (
              <div
                className="distribution-item"
                key={item.name}
              >
                <span
                  className="distribution-color"
                  style={{
                    backgroundColor: item.color,
                  }}
                />

                <span>{item.name}</span>

                <strong>
                  {item.value} (
                  {((item.value / total) * 100).toFixed(1)}%)
                </strong>
              </div>
            ))}
          </div>

          <p className="distribution-total">
            Загальна кількість класифікованих значень:{" "}
            <strong>{total}</strong>
          </p>

          {distribution?.incomplete != null && (
            <p className="distribution-incomplete">
              Неповні набори даних:{" "}
              {distribution.incomplete}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export default StationAQIDistribution;
