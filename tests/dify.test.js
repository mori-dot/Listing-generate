import test from "node:test";
import assert from "node:assert/strict";

import {
  buildDifyWorkflowPayload,
  createDifyClient,
  normalizeWorkflowResponse,
  parseWorkflowSse
} from "../src/difyClient.js";

test("buildDifyWorkflowPayload uses blocking mode and preserves inputs", () => {
  const payload = buildDifyWorkflowPayload(
    { product_name: "Desk", marketplace: "英国站" },
    "listing-user",
    "blocking"
  );

  assert.deepEqual(payload, {
    inputs: { product_name: "Desk", marketplace: "英国站" },
    response_mode: "blocking",
    user: "listing-user"
  });
});

test("buildDifyWorkflowPayload can use streaming mode for long Dify Cloud runs", () => {
  const payload = buildDifyWorkflowPayload(
    { product_name: "Desk" },
    "listing-user",
    "streaming"
  );

  assert.equal(payload.response_mode, "streaming");
});

test("normalizeWorkflowResponse maps Dify output variables to UI result fields", () => {
  const normalized = normalizeWorkflowResponse({
    task_id: "task-1",
    workflow_run_id: "run-1",
    data: {
      status: "succeeded",
      elapsed_time: 132.4,
      outputs: {
        text: "ODK L Shaped Computer Desk",
        bullet_1: "AMPLE STORAGE: Built-in drawer.",
        bullet_2: "POWER OUTLETS: Charge devices.",
        bullet_3: "RAISED MONITOR STAND: Lifts screen.",
        bullet_4: "SPACIOUS DESIGN: Fits corners.",
        bullet_5: "EASY ASSEMBLY: Clear setup.",
        search_terms: "corner desk storage shelves",
        overall_status: "需人工复核",
        risk_level: "medium",
        status: "review",
        issues: ["五点中存在绝对化词语"],
        suggestions: ["替换风险词后复核"],
        high_risk_terms: ["perfect"],
        final_suggestion: "建议人工复核后发布。"
      }
    }
  });

  assert.equal(normalized.taskId, "task-1");
  assert.equal(normalized.workflowRunId, "run-1");
  assert.equal(normalized.title, "ODK L Shaped Computer Desk");
  assert.equal(normalized.bulletPoints.length, 5);
  assert.equal(normalized.searchTerms, "corner desk storage shelves");
  assert.equal(normalized.overallStatus, "需人工复核");
  assert.deepEqual(normalized.issues, ["五点中存在绝对化词语"]);
});

test("normalizeWorkflowResponse strips think blocks and extracts title JSON from text output", () => {
  const normalized = normalizeWorkflowResponse({
    task_id: "task-1",
    data: {
      status: "succeeded",
      outputs: {
        text: '<think>reasoning</think>{"title":"Clean Amazon Title"}',
        bullet_1: "One",
        bullet_2: "Two",
        bullet_3: "Three",
        bullet_4: "Four",
        bullet_5: "Five",
        search_terms: "terms",
        overall_status: "需人工复核",
        risk_level: "high",
        final_suggestion: "建议人工复核。"
      }
    }
  });

  assert.equal(normalized.title, "Clean Amazon Title");
  assert.equal(normalized.status, "review");
});

test("normalizeWorkflowResponse infers status from overall status when Dify omits status", () => {
  const pass = normalizeWorkflowResponse({
    data: {
      status: "succeeded",
      outputs: {
        overall_status: "通过",
        text: "Title",
        bullet_1: "One",
        bullet_2: "Two",
        bullet_3: "Three",
        bullet_4: "Four",
        bullet_5: "Five",
        search_terms: "terms"
      }
    }
  });
  const fail = normalizeWorkflowResponse({
    data: {
      status: "succeeded",
      outputs: {
        overall_status: "不建议使用",
        text: "Title",
        bullet_1: "One",
        bullet_2: "Two",
        bullet_3: "Three",
        bullet_4: "Four",
        bullet_5: "Five",
        search_terms: "terms"
      }
    }
  });

  assert.equal(pass.status, "pass");
  assert.equal(fail.status, "fail");
});

test("normalizeWorkflowResponse accepts compliance output aliases", () => {
  const reviewText = "\u9700\u4eba\u5de5\u590d\u6838";
  const normalized = normalizeWorkflowResponse({
    data: {
      status: "succeeded",
      outputs: {
        text: "Title",
        bullet_1: "One",
        bullet_2: "Two",
        bullet_3: "Three",
        bullet_4: "Four",
        bullet_5: "Five",
        search_terms: "terms",
        overall: reviewText,
        risk: "medium",
        final: "Manual review recommended."
      }
    }
  });

  assert.equal(normalized.overallStatus, reviewText);
  assert.equal(normalized.riskLevel, "medium");
  assert.equal(normalized.status, "review");
  assert.equal(normalized.finalSuggestion, "Manual review recommended.");
});

test("parseWorkflowSse returns the workflow_finished event payload", () => {
  const payload = parseWorkflowSse(`
data: {"event":"workflow_started","task_id":"task-1","workflow_run_id":"run-1"}

data: {"event":"workflow_finished","task_id":"task-1","workflow_run_id":"run-1","data":{"status":"succeeded","outputs":{"text":"Title","bullet_1":"One","bullet_2":"Two","bullet_3":"Three","bullet_4":"Four","bullet_5":"Five","search_terms":"terms","overall_status":"通过","risk_level":"low","status":"pass","issues":[],"suggestions":[],"high_risk_terms":[],"final_suggestion":"可以进入人工终审。"}}}

`);

  assert.equal(payload.event, "workflow_finished");
  assert.equal(payload.data.outputs.text, "Title");
});

test("normalizeWorkflowResponse rejects failed workflow status", () => {
  assert.throws(
    () =>
      normalizeWorkflowResponse({
        data: {
          status: "failed",
          error: "node execution failed",
          outputs: {}
        }
      }),
    /node execution failed/
  );
});

test("createDifyClient posts workflow payload to the configured Dify endpoint", async () => {
  const calls = [];
  const client = createDifyClient({
    baseUrl: "https://example.test/v1",
    apiKey: "secret",
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          task_id: "task-1",
          workflow_run_id: "run-1",
          data: {
            status: "succeeded",
            outputs: {
              text: "Title",
              bullet_1: "One",
              bullet_2: "Two",
              bullet_3: "Three",
              bullet_4: "Four",
              bullet_5: "Five",
              search_terms: "terms",
              overall_status: "通过",
              risk_level: "low",
              status: "pass",
              issues: [],
              suggestions: [],
              high_risk_terms: [],
              final_suggestion: "可以进入人工终审。"
            }
          }
        })
      };
    }
  });

  const result = await client.runWorkflow({ product_name: "Desk" }, "listing-user");

  assert.equal(calls[0].url, "https://example.test/v1/workflows/run");
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.headers.Authorization, "Bearer secret");
  assert.equal(result.title, "Title");
});

test("createDifyClient can consume Dify streaming workflow response and return final result", async () => {
  const client = createDifyClient({
    baseUrl: "https://example.test/v1",
    apiKey: "secret",
    responseMode: "streaming",
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: {
        get: () => "text/event-stream"
      },
      text: async () => `
data: {"event":"workflow_started","task_id":"task-1","workflow_run_id":"run-1"}

data: {"event":"workflow_finished","task_id":"task-1","workflow_run_id":"run-1","data":{"status":"succeeded","outputs":{"text":"Title","bullet_1":"One","bullet_2":"Two","bullet_3":"Three","bullet_4":"Four","bullet_5":"Five","search_terms":"terms","overall_status":"通过","risk_level":"low","status":"pass","issues":[],"suggestions":[],"high_risk_terms":[],"final_suggestion":"可以进入人工终审。"}}}

`
    })
  });

  const result = await client.runWorkflow({ product_name: "Desk" }, "listing-user");

  assert.equal(result.title, "Title");
  assert.equal(result.overallStatus, "通过");
});
