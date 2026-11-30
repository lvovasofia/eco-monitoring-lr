import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../src/app.js";

const nosivka = {
  enterprise: "КП «Носівські теплові мережі»",
  fuels: [
    {
      fuel: "natural_gas",
      amount: 9.65,
      unit: "thousand_m3",
      uncertainty: 0.045,
    },
    { fuel: "solid_biomass", amount: 26, unit: "t", uncertainty: 0.075 },
  ],
};

describe("POST /api/v8/calculate", () => {
  it("повертає 200, результат і паспорт розрахунку для Носівки", async () => {
    const res = await request(app).post("/api/v8/calculate").send(nosivka);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.total_emissions_t).toBeCloseTo(18.55, 2);
    expect(res.body.data.tax_uah).toBe("0.00");
    expect(res.body.data.fuels).toHaveLength(2);

    const { passport } = res.body;
    expect(passport.method).toMatch(/№ 960/);
    expect(passport.inputs.fuels[0]).toMatchObject({
      fuel: "natural_gas",
      amount: 9.65,
      unit: "thousand_m3",
    });
    expect(passport.coefficients.map((c) => c.fuel)).toEqual([
      "natural_gas",
      "solid_biomass",
    ]);
    expect(passport.coefficients[0]).toHaveProperty("source");
    expect(passport.norms_version).toBe("2026-05-29");
  });

  it("повертає 422 зі списком полів, якщо немає палив", async () => {
    const res = await request(app)
      .post("/api/v8/calculate")
      .send({ fuels: [] });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.errors[0].field).toBe("fuels");
  });

  it("повертає 422 з усіма помилковими полями одразу", async () => {
    const res = await request(app)
      .post("/api/v8/calculate")
      .send({
        fuels: [{ fuel: "coal", amount: -1, unit: "barrels", uncertainty: 5 }],
      });

    expect(res.status).toBe(422);
    const fields = res.body.errors.map((e) => e.field);
    expect(fields).toEqual(
      expect.arrayContaining([
        "fuels.0.fuel",
        "fuels.0.amount",
        "fuels.0.unit",
        "fuels.0.uncertainty",
      ]),
    );
  });

  it("повертає 422, якщо витрата передана рядком", async () => {
    const res = await request(app)
      .post("/api/v8/calculate")
      .send({
        fuels: [{ fuel: "natural_gas", amount: "9.65", unit: "thousand_m3" }],
      });

    expect(res.status).toBe(422);
    expect(res.body.errors[0].field).toBe("fuels.0.amount");
  });

  it("повертає 422, якщо дрова задано в тис. м³ (немає густини в довіднику)", async () => {
    const res = await request(app)
      .post("/api/v8/calculate")
      .send({
        fuels: [{ fuel: "solid_biomass", amount: 26, unit: "thousand_m3" }],
      });

    expect(res.status).toBe(422);
    expect(res.body.errors[0].message).toMatch(/густина/);
  });
});

describe("GET /api/v8/norms", () => {
  it("повертає довідник палив для форми", async () => {
    const res = await request(app).get("/api/v8/norms");

    expect(res.status).toBe(200);
    expect(res.body.data.fuels.map((f) => f.fuel)).toEqual([
      "natural_gas",
      "solid_biomass",
    ]);
    expect(res.body.data.tax.rate_uah_per_t).toBe(30);
  });
});
