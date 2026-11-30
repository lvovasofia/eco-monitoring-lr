export function exceedanceRatio(value, norm) {
  return value / norm;
}

function gdkItem(pollutant, gdk) {
  return gdk.items.find((i) => i.pollutant === pollutant) ?? null;
}

export function hourlyNormFor(pollutant, gdk) {
  const item = gdkItem(pollutant, gdk);
  if (!item || item.gdk_mr === null) return null;
  return {
    type: "gdk_mr",
    value: item.gdk_mr,
    unit: item.unit,
    source: item.source,
  };
}

export function dailyNormFor(pollutant, gdk, limits) {
  const item = gdkItem(pollutant, gdk);
  if (item && item.gdk_sd !== null) {
    return {
      type: "gdk_sd",
      value: item.gdk_sd,
      unit: item.unit,
      source: item.source,
    };
  }
  const limit = limits.items.find(
    (l) => l.pollutant === pollutant && l.period === "day",
  );
  if (limit) {
    return {
      type: "limit_827",
      value: limit.value,
      unit: limit.unit,
      source: limit.source,
    };
  }
  return null;
}

export function buildAlert({
  stationId,
  pollutant,
  period,
  time,
  value,
  norm,
}) {
  return {
    station_id: stationId,
    pollutant,
    period,
    time,
    value,
    unit: norm.unit,
    norm_type: norm.type,
    norm_value: norm.value,
    ratio: exceedanceRatio(value, norm.value),
    source: norm.source,
  };
}

export function dailyAlerts(stationId, dailyDocs, gdk, limits) {
  const alerts = [];
  for (const d of dailyDocs) {
    if (!d.complete || d.mean === null) continue;
    const norm = dailyNormFor(d.pollutant, gdk, limits);
    if (norm && d.mean > norm.value) {
      alerts.push(
        buildAlert({
          stationId,
          pollutant: d.pollutant,
          period: "day",
          time: d.day,
          value: d.mean,
          norm,
        }),
      );
    }
  }
  return alerts;
}

export function check827(limits, { hourlyCounts, dailyDocs, annualMeans }) {
  return limits.items.map((l) => {
    let actual;
    if (l.period === "hour") {
      actual = hourlyCounts[`${l.pollutant}|${l.value}`] ?? 0;
    } else if (l.period === "day") {
      actual = dailyDocs.filter(
        (d) => d.pollutant === l.pollutant && d.complete && d.mean > l.value,
      ).length;
    } else if (l.period === "max_daily_8h") {
      actual = dailyDocs.filter(
        (d) =>
          d.pollutant === l.pollutant &&
          d.max_8h !== null &&
          d.max_8h > l.value,
      ).length;
    } else if (l.period === "year") {
      actual = annualMeans[l.pollutant] ?? null;
    }

    let ok;
    if (l.period === "year") {
      ok = actual === null ? null : actual <= l.value;
    } else {
      ok = actual <= (l.max_exceedances_per_year ?? 0);
    }

    return {
      pollutant: l.pollutant,
      period: l.period,
      type: l.type,
      limit: l.value,
      unit: l.unit,
      allowed_exceedances: l.max_exceedances_per_year,
      actual,
      ok,
      source: l.source,
    };
  });
}

export function hourlyThresholds(gdk, limits) {
  const set = new Map();
  for (const i of gdk.items) {
    if (i.gdk_mr !== null)
      set.set(`${i.pollutant}|${i.gdk_mr}`, {
        pollutant: i.pollutant,
        value: i.gdk_mr,
      });
  }
  for (const l of limits.items) {
    if (l.period === "hour")
      set.set(`${l.pollutant}|${l.value}`, {
        pollutant: l.pollutant,
        value: l.value,
      });
  }
  return [...set.values()];
}
