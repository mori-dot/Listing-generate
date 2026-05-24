const DEFAULT_TIMEOUT_MS = 420000;

export function buildDifyWorkflowPayload(inputs, user, responseMode = "blocking") {
  return {
    inputs,
    response_mode: responseMode,
    user
  };
}

function trimTrailingSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

function toArray(value) {
  if (Array.isArray(value)) {
    return value;
  }

  if (value == null || value === "") {
    return [];
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return [];
    }
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : [trimmed];
      } catch {
        return [trimmed];
      }
    }
    return trimmed
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [value];
}

function stripThinkBlocks(value) {
  return String(value || "")
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim();
}

function extractJsonObject(value) {
  const text = stripThinkBlocks(value);
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

function outputString(outputs, name, jsonKey = name) {
  const value = outputs?.[name];
  if (value == null) {
    return "";
  }

  const object = extractJsonObject(value);
  if (object && object[jsonKey] != null) {
    return String(object[jsonKey]).trim();
  }

  return stripThinkBlocks(value);
}

function outputStringAny(outputs, names, jsonKey = names[0]) {
  for (const name of names) {
    const value = outputString(outputs, name, jsonKey);
    if (value) {
      return value;
    }
  }

  return "";
}

function outputArrayAny(outputs, names) {
  for (const name of names) {
    const value = toArray(outputs?.[name]);
    if (value.length) {
      return value;
    }
  }

  return [];
}

function inferStatus(overallStatus) {
  if (overallStatus === "通过") {
    return "pass";
  }
  if (overallStatus === "需人工复核") {
    return "review";
  }
  if (overallStatus === "不建议使用") {
    return "fail";
  }
  return "";
}

export function normalizeWorkflowResponse(payload) {
  const data = payload?.data || {};
  const status = data.status || payload?.status;
  if (status && !["succeeded", "success"].includes(status)) {
    throw new Error(data.error || payload?.message || "Dify workflow failed");
  }

  const outputs = data.outputs || payload?.outputs || {};
  const overallStatus = outputStringAny(outputs, [
    "overall_status",
    "overall",
    "overallStatus"
  ]);
  const explicitStatus = outputString(outputs, "status");
  const title = outputString(outputs, "text", "title");
  const bulletPoints = [1, 2, 3, 4, 5].map((index) =>
    outputString(outputs, `bullet_${index}`)
  );

  return {
    taskId: payload?.task_id || data?.task_id || "",
    workflowRunId: payload?.workflow_run_id || data?.workflow_run_id || data?.id || "",
    title,
    bulletPoints,
    searchTerms: outputString(outputs, "search_terms"),
    overallStatus,
    riskLevel: outputStringAny(outputs, ["risk_level", "risk", "riskLevel"]),
    status: explicitStatus || inferStatus(overallStatus),
    issues: outputArrayAny(outputs, ["issues", "issue_list"]),
    suggestions: outputArrayAny(outputs, ["suggestions", "suggestion_list"]),
    highRiskTerms: outputArrayAny(outputs, [
      "high_risk_terms",
      "highRiskTerms",
      "risk_terms"
    ]),
    finalSuggestion: outputStringAny(outputs, [
      "final_suggestion",
      "final",
      "finalSuggestion"
    ]),
    raw: payload,
    generatedAt: new Date().toISOString(),
    elapsedTime: data.elapsed_time ?? null
  };
}

export function parseWorkflowSse(text) {
  const events = [];

  for (const block of String(text || "").split(/\n\n+/)) {
    const dataLines = block
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);

    if (!dataLines.length) {
      continue;
    }

    const data = dataLines.join("\n");
    if (data === "[DONE]") {
      continue;
    }

    try {
      events.push(JSON.parse(data));
    } catch {
      // Ignore malformed keepalive chunks; Dify final events are JSON.
    }
  }

  const failed = events.find(
    (event) =>
      event.event === "workflow_failed" ||
      event.event === "error" ||
      event.data?.status === "failed"
  );
  if (failed) {
    return failed;
  }

  const finished = [...events]
    .reverse()
    .find(
      (event) =>
        event.event === "workflow_finished" ||
        event.data?.outputs ||
        event.data?.status === "succeeded"
    );

  if (!finished) {
    throw new Error("Dify streaming response did not include workflow_finished");
  }

  return finished;
}

async function readError(response) {
  try {
    const body = await response.json();
    return body?.message || body?.error || JSON.stringify(body);
  } catch {
    try {
      return await response.text();
    } catch {
      return response.statusText || "Dify request failed";
    }
  }
}

export function createDifyClient({
  baseUrl,
  apiKey,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  responseMode = "streaming"
} = {}) {
  const root = trimTrailingSlash(baseUrl);

  if (!root) {
    throw new Error("DIFY_API_BASE_URL is required");
  }

  if (!apiKey) {
    throw new Error("DIFY_API_KEY is required");
  }

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(`${root}${path}`, {
        ...options,
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...(options.headers || {})
        }
      });

      if (!response.ok) {
        throw new Error(await readError(response));
      }

      const contentType = response.headers?.get?.("content-type") || "";
      if (contentType.includes("text/event-stream")) {
        return parseWorkflowSse(await response.text());
      }

      return response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  return {
    async runWorkflow(inputs, user) {
      const payload = buildDifyWorkflowPayload(inputs, user, responseMode);
      const response = await request("/workflows/run", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      return normalizeWorkflowResponse(response);
    },

    async getParameters(user) {
      const query = user ? `?user=${encodeURIComponent(user)}` : "";
      return request(`/parameters${query}`, { method: "GET" });
    }
  };
}
