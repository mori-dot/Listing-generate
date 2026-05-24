import { sampleInputs } from "../src/samplePayload.js";

const started = Date.now();
const response = await fetch("http://localhost:3000/api/listing", {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    inputs: sampleInputs
  })
});

const raw = await response.text();
const elapsed = ((Date.now() - started) / 1000).toFixed(1);

console.log(`HTTP_STATUS=${response.status}`);
console.log(`ELAPSED_SECONDS=${elapsed}`);

let payload = null;
try {
  payload = JSON.parse(raw);
} catch {
  console.log(`RAW_BODY=${raw.slice(0, 1000)}`);
  process.exit(1);
}

console.log(`OK=${payload.ok}`);
console.log(`CODE=${payload.code || ""}`);
console.log(`MESSAGE=${payload.message || ""}`);

if (payload.result) {
  console.log(`TASK_ID=${payload.result.taskId || ""}`);
  console.log(`TITLE=${payload.result.title || ""}`);
  console.log(`OVERALL=${payload.result.overallStatus || ""}`);
  console.log(`RISK=${payload.result.riskLevel || ""}`);
  console.log(`STATUS=${payload.result.status || ""}`);
  console.log(`BULLETS=${payload.result.bulletPoints?.length || 0}`);
  console.log(`SEARCH_TERMS_LENGTH=${payload.result.searchTerms?.length || 0}`);
}

if (!response.ok || !payload.ok) {
  process.exit(1);
}
