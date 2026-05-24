import { createDifyClient } from "../src/difyClient.js";

export const config = {
  maxDuration: 30
};

export default async function parametersHandler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      ok: false,
      code: "METHOD_NOT_ALLOWED",
      message: "Method not allowed"
    });
  }

  try {
    const client = createDifyClient({
      baseUrl: process.env.DIFY_API_BASE_URL,
      apiKey: process.env.DIFY_API_KEY,
      timeoutMs: 30000
    });
    const user = req.query?.user || process.env.DIFY_USER_ID || "listing-codex-user";
    const parameters = await client.getParameters(user);
    return res.status(200).json({ ok: true, parameters });
  } catch (error) {
    console.error("Dify parameters failed", error);
    return res.status(502).json({
      ok: false,
      code: "DIFY_PARAMETERS_FAILED",
      message: "无法读取 Dify 参数，已使用本地字段配置"
    });
  }
}
