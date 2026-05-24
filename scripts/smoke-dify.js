import { readFile } from "node:fs/promises";

import { normalizeWorkflowResponse, parseWorkflowSse } from "../src/difyClient.js";
import { parseEnvFile } from "../src/envFile.js";
import { sampleInputs } from "../src/samplePayload.js";

const env = parseEnvFile(await readFile(".env.local", "utf8"));
const baseUrl = env.DIFY_API_BASE_URL.replace(/\/+$/, "");

const started = Date.now();
const response = await fetch(`${baseUrl}/workflows/run`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${env.DIFY_API_KEY}`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    inputs: sampleInputs,
    response_mode: "streaming",
    user: env.DIFY_USER_ID || "listing-codex-user"
  })
});
const elapsed = ((Date.now() - started) / 1000).toFixed(1);
const raw = await response.text();

console.log(`HTTP_STATUS=${response.status}`);
console.log(`ELAPSED_SECONDS=${elapsed}`);

let payload = null;
try {
  payload = response.headers.get("content-type")?.includes("text/event-stream")
    ? parseWorkflowSse(raw)
    : JSON.parse(raw);
} catch {
  console.log(`RAW_BODY=${raw.slice(0, 1000)}`);
  process.exit(response.ok ? 0 : 1);
}

console.log(`TASK_ID=${payload.task_id || ""}`);
console.log(`WORKFLOW_RUN_ID=${payload.workflow_run_id || ""}`);
console.log(`DATA_STATUS=${payload.data?.status || payload.status || ""}`);
console.log(`ERROR=${payload.data?.error || payload.message || payload.error || ""}`);
console.log(
  `OUTPUT_KEYS=${payload.data?.outputs ? Object.keys(payload.data.outputs).join(",") : ""}`
);

if (payload.data?.outputs) {
  const result = normalizeWorkflowResponse(payload);
  console.log(`TITLE=${result.title || ""}`);
  console.log(`OVERALL=${result.overallStatus || ""}`);
  console.log(`RISK=${result.riskLevel || ""}`);
  console.log(`STATUS=${result.status || ""}`);
  console.log(`BULLETS=${result.bulletPoints.length}`);
  console.log(`SEARCH_TERMS_LENGTH=${result.searchTerms.length}`);
}

if (!response.ok || (payload.data?.status && payload.data.status !== "succeeded")) {
  process.exit(1);
}
