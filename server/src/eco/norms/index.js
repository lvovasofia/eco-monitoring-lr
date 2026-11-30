import { readFileSync } from "node:fs";

function loadJson(fileName) {
  const url = new URL(`./${fileName}`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

export const v8Norms = loadJson("v8-ghg.json");
export const gdkNorms = loadJson("gdk.json");
export const limits827 = loadJson("limits-827.json");
export const aqiUa = loadJson("aqi-ua.json");
