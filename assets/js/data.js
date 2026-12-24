import { CONFIG } from "./config.js";

// Loads one dataset, for example loadData("schemes") reads data/schemes.json.
// Each file is an array of row objects. Throws if it cannot be loaded, so the
// page can show a message instead of an empty table.
export async function loadData(name) {
  const response = await fetch(`${CONFIG.dataBase}${name}.json`);
  if (!response.ok) {
    throw new Error(`Could not load ${name} (${response.status})`);
  }
  const rows = await response.json();
  if (!Array.isArray(rows)) {
    throw new Error(`${name}.json is not a list of rows`);
  }
  return rows;
}
