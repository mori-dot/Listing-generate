import { createDifyClient } from "./difyClient.js";
import {
  INPUT_SECTIONS,
  applyDifyParameterSchema,
  flattenDifyInputs,
  validateForm
} from "./schema.js";

function readBody(req) {
  if (typeof req.body === "string") {
    return JSON.parse(req.body || "{}");
  }
  return req.body || {};
}

function defaultDifyClient() {
  return createDifyClient({
    baseUrl: process.env.DIFY_API_BASE_URL,
    apiKey: process.env.DIFY_API_KEY
  });
}

export function createListingHandler(client = null, options = {}) {
  const logger = options.logger || console;
  let cachedSections = null;

  async function getValidationSections(activeClient, user) {
    if (cachedSections) {
      return cachedSections;
    }

    if (typeof activeClient.getParameters !== "function") {
      return INPUT_SECTIONS;
    }

    try {
      cachedSections = applyDifyParameterSchema(
        await activeClient.getParameters(user)
      );
      return cachedSections;
    } catch (error) {
      logger.error("Dify parameters unavailable, using fallback schema", error);
      return INPUT_SECTIONS;
    }
  }

  return async function listingHandler(req, res) {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return res.status(405).json({
        ok: false,
        code: "METHOD_NOT_ALLOWED",
        message: "Method not allowed"
      });
    }

    let body;
    try {
      body = readBody(req);
    } catch {
      return res.status(400).json({
        ok: false,
        code: "INVALID_JSON",
        message: "请求格式不正确"
      });
    }

    const user =
      body.user || process.env.DIFY_USER_ID || "listing-codex-user";
    const activeClient = client || defaultDifyClient();
    const rawInputs = body.inputs || body;
    const inputs = flattenDifyInputs(rawInputs);
    const validation = validateForm(
      inputs,
      await getValidationSections(activeClient, user)
    );

    if (!validation.valid) {
      return res.status(400).json({
        ok: false,
        code: "VALIDATION_FAILED",
        message: "请补充必填字段",
        errors: validation.errors
      });
    }

    try {
      const result = await activeClient.runWorkflow(inputs, user);
      return res.status(200).json({
        ok: true,
        result
      });
    } catch (error) {
      logger.error("Dify workflow failed", error);
      return res.status(502).json({
        ok: false,
        code: "DIFY_WORKFLOW_FAILED",
        message: "请重试"
      });
    }
  };
}
