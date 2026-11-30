function finite(values) {
  return values.filter((v) => Number.isFinite(v));
}

export function mean(values) {
  const v = finite(values);
  if (v.length === 0) return null;
  return v.reduce((acc, x) => acc + x, 0) / v.length;
}

export function dailyMean(hourly, { minHours = 18 } = {}) {
  const valid = finite(hourly);
  if (valid.length < minHours) {
    return { value: null, n: valid.length, complete: false };
  }
  const sum = valid.reduce((acc, v) => acc + v, 0);
  return { value: sum / valid.length, n: valid.length, complete: true };
}

export function annualMean(values, { expected, minShare = 0.9 } = {}) {
  const valid = finite(values);
  const coverage = expected ? valid.length / expected : 1;
  const complete = coverage >= minShare;
  return {
    value: complete ? mean(valid) : null,
    n: valid.length,
    coverage,
    complete,
  };
}

export function rolling8hMeans(hourly, { minValid = 6 } = {}) {
  return hourly.map((_, i) => {
    if (i < 7) return null;
    const window = finite(hourly.slice(i - 7, i + 1));
    return window.length >= minValid ? mean(window) : null;
  });
}

export function dailyMax8h(rolling) {
  const v = finite(rolling);
  return v.length > 0 ? Math.max(...v) : null;
}

export function percentile(values, p) {
  const v = finite(values).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const rank = Math.max(1, Math.ceil((p / 100) * v.length));
  return v[rank - 1];
}

export function median(values) {
  const v = finite(values).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

export function countExceedances(values, limit) {
  return finite(values).filter((v) => v > limit).length;
}

export function describe(values) {
  const v = finite(values);
  if (v.length === 0) {
    return {
      n: 0,
      mean: null,
      median: null,
      min: null,
      max: null,
      p90_4: null,
      p98: null,
    };
  }
  return {
    n: v.length,
    mean: mean(v),
    median: median(v),
    min: Math.min(...v),
    max: Math.max(...v),
    p90_4: percentile(v, 90.4),
    p98: percentile(v, 98),
  };
}
