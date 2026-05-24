export function getResultDialog(result, error = null) {
  if (error) {
    return {
      title: "请重试",
      message: "生成失败，请检查网络或稍后重新提交。"
    };
  }

  if (result?.overallStatus === "需人工复核") {
    return {
      title: "请人工复核",
      message: "当前结果需要人工复核后再进入终审或发布。"
    };
  }

  return null;
}

export function getStatusTone(result) {
  if (!result) {
    return "neutral";
  }

  if (result.status === "fail" || result.overallStatus === "不建议使用") {
    return "danger";
  }

  if (result.status === "review" || result.overallStatus === "需人工复核") {
    return "warning";
  }

  if (result.status === "pass" || result.overallStatus === "通过") {
    return "success";
  }

  return "neutral";
}

function listLines(values) {
  if (!Array.isArray(values) || values.length === 0) {
    return "无";
  }
  return values.filter(Boolean).join("；") || "无";
}

export function buildCopyAllText(result) {
  const bullets = (result.bulletPoints || [])
    .map((item, index) => `${index + 1}. ${item}`)
    .join("\n");

  return [
    `Title:\n${result.title || ""}`,
    `Bullet Points:\n${bullets}`,
    `Search Terms:\n${result.searchTerms || ""}`,
    [
      "Compliance:",
      `整体状态：${result.overallStatus || ""}`,
      `风险等级：${result.riskLevel || ""}`,
      `状态标签：${result.status || ""}`,
      `问题：${listLines(result.issues)}`,
      `建议：${listLines(result.suggestions)}`,
      `高风险词：${listLines(result.highRiskTerms)}`,
      `最终建议：${result.finalSuggestion || ""}`
    ].join("\n")
  ].join("\n\n");
}
