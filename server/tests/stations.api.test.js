import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

vi.mock("../src/services/stationStats.js", () => ({
  listStations: vi.fn(),
  findStation: vi.fn(),
  hourlyValues: vi.fn(),
  dailyStats: vi.fn(),
  annualStats: vi.fn(),
  listAlerts: vi.fn(),
  annualReport: vi.fn(),
}));

vi.mock("../src/services/indices.js", () => ({
  aqiAt: vi.fn(),
  aqiDistribution: vi.fn(),
  izaForPeriod: vi.fn(),
}));

const { default: app } = await import("../src/app.js");
const stationStats = await import("../src/services/stationStats.js");
const indices = await import("../src/services/indices.js");

const kyiv = {
  station_id: "KYIV-01",
  name: "Київ, центр",
  city: "Київ",
  latitude: 50.45,
  longitude: 30.52,
  population: 2952301,
  settlement_type: "city",
};

const report = {
  stats: {
    NO2: {
      annual_mean: 39.271,
      coverage: 0.9123,
      year_complete: true,
      days_total: 340,
      days_complete: 330,
    },
    O3: {
      annual_mean: 45.849,
      coverage: 0.9123,
      year_complete: true,
      days_total: 340,
      days_complete: 330,
    },
  },
  iza: {
    value: 3.478,
    terms: [
      { pollutant: "NO2", hazard_class: 3, k: 1, ratio: 0.982, term: 0.982 },
      { pollutant: "O3", hazard_class: 1, k: 1.7, ratio: 1.528, term: 2.057 },
    ],
  },
  compliance_827: [
    {
      pollutant: "NO2",
      period: "year",
      limit: 40,
      unit: "µg/m3",
      actual: 39.271,
      ok: true,
    },
  ],
  aqi_distribution: { counts: { good: 426, fair: 4719 }, incomplete: 565 },
  sources: {
    gdk: "Наказ МОЗ № 813",
    limits_827: "ПКМУ № 827",
    aqi: "Наказ № 590",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  stationStats.findStation.mockImplementation(async (id) =>
    id === "KYIV-01" ? kyiv : null,
  );
  stationStats.annualReport.mockResolvedValue(report);
});

describe("GET /api/stations/:stationId/annual", () => {
  it("повертає 200 і річні показники, ІЗА, перевірку ПКМУ № 827 та розподіл індексу", async () => {
    const res = await request(app).get(
      "/api/stations/KYIV-01/annual?year=2025",
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.station.station_id).toBe("KYIV-01");
    expect(res.body.year).toBe(2025);
    expect(res.body.data.stats.NO2.annual_mean).toBeCloseTo(39.271, 3);
    expect(res.body.data.iza.value).toBeCloseTo(3.48, 2);
    expect(res.body.data.compliance_827[0]).toMatchObject({
      pollutant: "NO2",
      ok: true,
    });
    expect(res.body.data.aqi_distribution.incomplete).toBe(565);
  });

  it("рік рахується за київським часом: з 31.12.2024 22:00 UTC, 8760 годин", async () => {
    const res = await request(app).get(
      "/api/stations/KYIV-01/annual?year=2025",
    );

    expect(res.body.period).toEqual({
      from: "2024-12-31T22:00:00.000Z",
      to: "2025-12-31T22:00:00.000Z",
      expected_hours: 8760,
    });
    expect(stationStats.annualReport).toHaveBeenCalledWith({
      stationId: "KYIV-01",
      from: new Date("2024-12-31T22:00:00Z"),
      to: new Date("2025-12-31T22:00:00Z"),
      expectedHours: 8760,
    });
  });

  it("високосний 2024 рік — 8784 години", async () => {
    const res = await request(app).get(
      "/api/stations/KYIV-01/annual?year=2024",
    );
    expect(res.body.period.expected_hours).toBe(8784);
  });

  it("без year — 422 з полем year", async () => {
    const res = await request(app).get("/api/stations/KYIV-01/annual");

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(res.body.errors[0].field).toBe("year");
    expect(stationStats.annualReport).not.toHaveBeenCalled();
  });

  it("year=abc або 1999 — 422", async () => {
    expect(
      (await request(app).get("/api/stations/KYIV-01/annual?year=abc")).status,
    ).toBe(422);
    expect(
      (await request(app).get("/api/stations/KYIV-01/annual?year=1999")).status,
    ).toBe(422);
  });

  it("невідома станція — 404", async () => {
    const res = await request(app).get(
      "/api/stations/LVIV-99/annual?year=2025",
    );

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/LVIV-99/);
  });

  it("помилка бази — 500 без подробиць", async () => {
    stationStats.annualReport.mockRejectedValue(new Error("connection lost"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await request(app).get(
      "/api/stations/KYIV-01/annual?year=2025",
    );

    expect(res.status).toBe(500);
    expect(res.body.error).toBe("Внутрішня помилка сервера");
  });
});

describe("GET /api/stations/:stationId/stats", () => {
  it("period=day — добові дані і нормативи для лінії ГДК на графіку", async () => {
    stationStats.dailyStats.mockResolvedValue([
      {
        day: "2025-01-01T22:00:00.000Z",
        pollutant: "NO2",
        mean: 52.1,
        max: 80,
        hours: 24,
        complete: true,
      },
    ]);

    const res = await request(app).get(
      "/api/stations/KYIV-01/stats?period=day&from=2025-01-01&to=2025-02-01&pollutant=NO2",
    );

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(1);
    expect(res.body.norms.NO2).toMatchObject({ type: "gdk_sd", value: 40 });
    expect(res.body.norms.PM10.type).toBe("limit_827");
    expect(stationStats.dailyStats).toHaveBeenCalledWith(
      expect.objectContaining({ stationId: "KYIV-01", pollutant: "NO2" }),
    );
  });

  it("period=hour довше за 31 добу — 422", async () => {
    const res = await request(app).get(
      "/api/stations/KYIV-01/stats?period=hour&from=2025-01-01&to=2025-03-01",
    );

    expect(res.status).toBe(422);
    expect(res.body.errors[0].field).toBe("to");
  });

  it("невідомий period або from пізніше за to — 422", async () => {
    expect(
      (await request(app).get("/api/stations/KYIV-01/stats?period=week"))
        .status,
    ).toBe(422);
    const res = await request(app).get(
      "/api/stations/KYIV-01/stats?period=day&from=2025-03-01&to=2025-01-01",
    );
    expect(res.status).toBe(422);
    expect(res.body.errors[0].field).toBe("from");
  });
});

describe("GET /api/stations/:stationId/aqi", () => {
  it("повертає категорію і підіндекси на момент часу", async () => {
    indices.aqiAt.mockResolvedValue({
      measurement_time: "2025-07-15T12:00:00.000Z",
      level: 2,
      category: { key: "fair", name: "Допустимий", color: "rgb(80, 200, 120)" },
      worst_pollutant: "O3",
      sub_indices: { O3: { value: 86.9, level: 2 } },
      complete: true,
    });

    const res = await request(app).get(
      "/api/stations/KYIV-01/aqi?time=2025-07-15T12:00:00Z",
    );

    expect(res.status).toBe(200);
    expect(res.body.data.category.name).toBe("Допустимий");
    expect(res.body.data.worst_pollutant).toBe("O3");
    expect(indices.aqiAt).toHaveBeenCalledWith({
      stationId: "KYIV-01",
      time: new Date("2025-07-15T12:00:00Z"),
    });
  });

  it("немає вимірювань — 404, неправильна дата — 422", async () => {
    indices.aqiAt.mockResolvedValue(null);
    expect(
      (
        await request(app).get(
          "/api/stations/KYIV-01/aqi?time=2020-01-01T00:00:00Z",
        )
      ).status,
    ).toBe(404);
    expect(
      (await request(app).get("/api/stations/KYIV-01/aqi?time=вчора")).status,
    ).toBe(422);
  });
});
