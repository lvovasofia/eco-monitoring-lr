
const API_URL = "http://localhost:3000/api/v8";

// Отримання нормативів та доступних видів палива
export async function getV8Norms() {
  const response = await fetch(`${API_URL}/norms`);

  if (!response.ok) {
    throw new Error(`Помилка сервера: ${response.status}`);
  }

  const result = await response.json();

  if (!result.success) {
    throw new Error(
      result.message || "Помилка отримання нормативів"
    );
  }

  return result.data;
}

// Розрахунок викидів CO2 та екологічного податку
export async function calculateV8(payload) {
  const response = await fetch(`${API_URL}/calculate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const result = await response.json();

  // Обробка помилок валідації
  if (response.status === 422) {
    return {
      success: false,
      errors: result.errors || [],
      message: result.message || "Перевірте введені дані",
    };
  }

  if (!response.ok) {
    throw new Error(
      result.message || `Помилка сервера: ${response.status}`
    );
  }

  return result;
}
