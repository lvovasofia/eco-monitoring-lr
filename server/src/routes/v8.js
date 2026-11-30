import { Router } from "express";
import { z } from "zod";
import { v8Norms } from "../eco/norms/index.js";
import { calculateV8 } from "../eco/v8/ghg.js";

const router = Router();

const fuelCodes = v8Norms.fuels.map((f) => f.fuel);

const fuelSchema = z.object({
  fuel: z.enum(fuelCodes, {
    message: `Паливо має бути одним із: ${fuelCodes.join(", ")}`,
  }),
  amount: z
    .number({ message: "Витрата палива має бути числом" })
    .nonnegative("Витрата палива не може бути від'ємною"),
  unit: z.enum(["thousand_m3", "t", "kt"], {
    message: "Одиниця витрати: thousand_m3 (тис. м³), t (т) або kt (тис. т)",
  }),
  uncertainty: z
    .number({ message: "Невизначеність має бути числом" })
    .min(0, "Невизначеність не може бути від'ємною")
    .max(1, "Невизначеність задається частками: 0.045 означає 4,5 %")
    .optional(),
});

const calculateSchema = z.object({
  enterprise: z.string().trim().max(200).optional(),
  year: z.number().int().min(2000).max(2100).optional(),
  fuels: z.array(fuelSchema).min(1, "Потрібно вказати хоча б одне паливо"),
});

function formatIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join(".") || "(body)",
    message: issue.message,
  }));
}

function buildPassport(input) {
  const usedFuels = [...new Set(input.fuels.map((f) => f.fuel))];
  return {
    method:
      "ПКМУ від 23.09.2020 № 960, розрахунковий метод для спалювання палива: " +
      "ДД = B · НТЗ, E = ДД · КВ · КО; КВ біомаси = 0 (п. 42); " +
      "екологічний податок за CO2 — ПКУ п. 242.4, 243.4",
    formulas: {
      mass_kt: "тис. м³ × густина (т/тис. м³) / 1000 або т / 1000",
      activity_data_tj: "mass_kt × ncv_tj_per_kt",
      emissions_t: "activity_data_tj × ef_t_co2_per_tj × ox_factor",
      uncertainty_abs_t: "√Σ (emissions_t × uncertainty)²",
      tax_uah: "max(0, Σ emissions_t − 500) × 30",
    },
    inputs: {
      enterprise: input.enterprise ?? null,
      year: input.year ?? null,
      fuels: input.fuels.map((f) => ({
        fuel: f.fuel,
        amount: f.amount,
        unit: f.unit,
        uncertainty: f.uncertainty ?? 0,
      })),
    },
    coefficients: v8Norms.fuels
      .filter((n) => usedFuels.includes(n.fuel))
      .map((n) => ({
        fuel: n.fuel,
        ncv_tj_per_kt: n.ncv_tj_per_kt,
        ef_t_co2_per_tj: n.ef_t_co2_per_tj,
        ox_factor: n.ox_factor,
        density_t_per_thousand_m3: n.density_t_per_thousand_m3 ?? null,
        source: n.source,
        valid_from: n.valid_from,
      })),
    tax: {
      rate_uah_per_t: v8Norms.tax.rate_uah_per_t,
      base_deduction_t_per_year: v8Norms.tax.base_deduction_t_per_year,
      source: v8Norms.tax.source,
    },
    uncertainty_method:
      "Рекомендації з оцінки невизначеності у системі МЗВ, розд. 8.1.1 (незалежні величини)",
    norms_version: v8Norms.version,
  };
}

router.get("/norms", (req, res) => {
  res.json({
    success: true,
    data: {
      version: v8Norms.version,
      fuels: v8Norms.fuels.map((f) => ({
        fuel: f.fuel,
        name: f.name,
        is_biomass: Boolean(f.is_biomass),
        units: f.density_t_per_thousand_m3
          ? ["thousand_m3", "t", "kt"]
          : ["t", "kt"],
      })),
      uncertainty: v8Norms.uncertainty,
      tax: v8Norms.tax,
    },
  });
});

router.post("/calculate", (req, res) => {
  const parsed = calculateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(422).json({
      success: false,
      message: "Помилка валідації вхідних даних",
      errors: formatIssues(parsed.error.issues),
    });
  }

  let result;
  try {
    result = calculateV8(parsed.data, v8Norms);
  } catch (err) {
    return res.status(422).json({
      success: false,
      message: "Розрахунок неможливий для цих даних",
      errors: [{ field: "fuels", message: err.message }],
    });
  }

  res.json({
    success: true,
    data: result,
    passport: buildPassport(parsed.data),
  });
});

export default router;
