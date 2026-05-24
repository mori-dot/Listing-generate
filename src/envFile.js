import { readFile } from "node:fs/promises";

export function parseEnvFile(content) {
  const values = {};

  for (const line of String(content || "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    let value = trimmed.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key) {
      values[key] = value;
    }
  }

  return values;
}

export async function loadEnvFile(filePath, target = process.env) {
  try {
    const parsed = parseEnvFile(await readFile(filePath, "utf8"));
    for (const [key, value] of Object.entries(parsed)) {
      if (target[key] == null || target[key] === "") {
        target[key] = value;
      }
    }
    return parsed;
  } catch {
    return {};
  }
}
