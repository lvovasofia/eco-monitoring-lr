export const IZA_K = { 1: 1.7, 2: 1.3, 3: 1.0, 4: 0.9 };

export function aqiLevel(pollutant, value, aqi) {
  const bounds = aqi.upper_bounds_ugm3[pollutant];
  if (!bounds || !Number.isFinite(value) || value < 0) return null;
  const index = bounds.findIndex((upper) => value <= upper);
  return index === -1 ? bounds.length : index + 1;
}

function category(level, aqi) {
  return aqi.categories.find((c) => c.level === level);
}

function hasRequired(present, required) {
  return required.every((r) => r.split("|").some((p) => present.includes(p)));
}

export function hourlyAqi(values, aqi, stationType = "urban_background") {
  const subIndices = {};
  for (const [pollutant, value] of Object.entries(values)) {
    const level = aqiLevel(pollutant, value, aqi);
    if (level === null) continue;
    const c = category(level, aqi);
    subIndices[pollutant] = {
      value,
      level,
      key: c.key,
      name: c.name,
      color: c.color,
    };
  }

  const present = Object.keys(subIndices);
  if (present.length === 0) {
    return {
      level: null,
      category: null,
      worst_pollutant: null,
      sub_indices: {},
      complete: false,
    };
  }

  const worst = present.reduce((a, b) =>
    subIndices[b].level > subIndices[a].level ? b : a,
  );
  const level = subIndices[worst].level;

  return {
    level,
    category: category(level, aqi),
    worst_pollutant: worst,
    sub_indices: subIndices,
    complete: hasRequired(present, aqi.required_pollutants[stationType]),
  };
}

export function iza(annualMeans, gdk) {
  const terms = [];
  for (const item of gdk.items) {
    const c = annualMeans[item.pollutant];
    if (
      item.gdk_sd === null ||
      item.hazard_class === null ||
      !Number.isFinite(c)
    )
      continue;
    const k = IZA_K[item.hazard_class];
    const ratio = c / item.gdk_sd;
    terms.push({
      pollutant: item.pollutant,
      annual_mean: c,
      gdk_sd: item.gdk_sd,
      hazard_class: item.hazard_class,
      k,
      ratio,
      term: ratio ** k,
    });
  }
  return { value: terms.reduce((acc, t) => acc + t.term, 0), terms };
}
