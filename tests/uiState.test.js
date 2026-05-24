import test from "node:test";
import assert from "node:assert/strict";

import {
  buildCopyAllText,
  getResultDialog,
  getStatusTone
} from "../src/uiState.js";

test("getResultDialog asks for manual review when overall status requires it", () => {
  assert.deepEqual(getResultDialog({ overallStatus: "需人工复核" }), {
    title: "请人工复核",
    message: "当前结果需要人工复核后再进入终审或发布。"
  });
});

test("getResultDialog returns retry message for failed requests", () => {
  assert.deepEqual(getResultDialog(null, new Error("timeout")), {
    title: "请重试",
    message: "生成失败，请检查网络或稍后重新提交。"
  });
});

test("getStatusTone maps compliance status to UI tone", () => {
  assert.equal(getStatusTone({ overallStatus: "通过", status: "pass" }), "success");
  assert.equal(getStatusTone({ overallStatus: "需人工复核", status: "review" }), "warning");
  assert.equal(getStatusTone({ overallStatus: "不建议使用", status: "fail" }), "danger");
});

test("buildCopyAllText includes title, bullets, search terms, and compliance summary", () => {
  const text = buildCopyAllText({
    title: "Title",
    bulletPoints: ["One", "Two", "Three", "Four", "Five"],
    searchTerms: "desk storage",
    overallStatus: "通过",
    riskLevel: "low",
    status: "pass",
    issues: [],
    suggestions: [],
    highRiskTerms: [],
    finalSuggestion: "可以进入人工终审。"
  });

  assert.match(text, /Title:\nTitle/);
  assert.match(text, /Bullet Points:\n1\. One/);
  assert.match(text, /Search Terms:\ndesk storage/);
  assert.match(text, /Compliance:\n整体状态：通过/);
});
