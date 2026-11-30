import { readFileSync } from "node:fs";

function loadJson(fileName) {
  const url = new URL(`./${fileName}`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8"));
}

export const v8Norms = loadJson("v8-ghg.json");
