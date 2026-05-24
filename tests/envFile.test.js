import test from "node:test";
import assert from "node:assert/strict";

import { parseEnvFile } from "../src/envFile.js";

test("parseEnvFile reads simple key-value pairs and ignores comments", () => {
  assert.deepEqual(
    parseEnvFile(`
# local secrets
DIFY_API_BASE_URL=https://api.dify.ai/v1
DIFY_API_KEY=secret
DIFY_USER_ID="listing user"
`),
    {
      DIFY_API_BASE_URL: "https://api.dify.ai/v1",
      DIFY_API_KEY: "secret",
      DIFY_USER_ID: "listing user"
    }
  );
});
