import {
  INPUT_SECTIONS,
  applyDifyParameterSchema,
  buildInitialFormState,
  flattenDifyInputs,
  validateForm
} from "./schema.js";
import {
  clearSavedState,
  loadSavedState,
  saveDraft,
  saveResult
} from "./storage.js";
import { buildCopyAllText, getResultDialog, getStatusTone } from "./uiState.js";

const viewLabels = {
  overview: "首页",
  workspace: "上传页",
  result: "结果页"
};

const steps = [
  ["产品信息采集", "商品、站点、类目、属性"],
  ["卖点与关键词", "核心卖点、差异点、ST 词"],
  ["竞对输入", "标题、五点、价格和评论"],
  ["Listing 生成", "调用 Dify 工作流"],
  ["合规自检", "风险标签和人工复核判断"]
];

const sampleDraft = {
  product_name: "140cm 带抽屉L型电脑桌",
  marketplace: "英国站",
  category: "家具",
  brand: "ODK",
  product_type: "电脑桌",
  size: "140cm x 70cm x 100cm",
  colour: "黑色",
  material: "刨花板",
  target_users: "家中办公/游戏人群",
  use_scenarios: "家中办公室/电竞房/卧室",
  competitor_title_1:
    "Coleshome Computer Corner Desk with Drawers, 140×70 cm L Shaped Office Desk with Power Outlet, Reversible Study PC Table with Storage for Bedroom, Black",
  competitor_title_2: "L Shaped Computer Desk with Storage and Power Outlets",
  competitor_title_3: "Corner Desk with Drawers for Home Office",
  selling_point_1: "L型设计，节省空间，适合角落摆放",
  selling_point_2: "带抽屉设计，增加储物空间",
  selling_point_3: "稳固结构，承重能力强",
  selling_point_4: "内置电源插座，方便充电",
  selling_point_5: "大尺寸桌面，提供充足的工作/游戏空间",
  differentiation:
    "提供更大尺寸和更多储物空间，同时设计更适合英国市场的审美和使用习惯。",
  competitor_bullet_1:
    "Filing cabinet and fabric drawers keep office supplies organised.",
  competitor_bullet_2:
    "Built-in power outlets support charging phones and gaming gear.",
  competitor_bullet_3:
    "Wider leg room and stable metal frame for home office use.",
  competitor_price: "£89.99",
  competitor_rating: "4.5",
  competitor_reviews: "165",
  competitor_frequent_selling_points: "布艺抽屉；大尺寸空间；内置电源插座",
  competitor_negative_reviews: "",
  competitor_keywords:
    "Computer Desk；Corner Desk；L Shaped Office Desk；Computer Desk with Drawers",
  core_keyword: "Computer Desk",
  long_tail_keyword: "L Shaped Computer Desk with Drawers",
  scenario_keywords: "home office；bedroom",
  functional_keywords: "Raised Monitor Stand；Reversible Storage Shelves；Power Outlets",
  forbidden_words: "folding；foldable；adjustable height；standing desk",
  attribute_keywords: "140x70 cm；Black"
};

const state = {
  view: "overview",
  sections: INPUT_SECTIONS,
  form: buildInitialFormState(),
  errors: {},
  result: null,
  isSubmitting: false,
  elapsedSeconds: 0,
  timerId: null
};

const els = {
  stepper: document.querySelector("#stepper"),
  currentViewLabel: document.querySelector("#currentViewLabel"),
  overview: document.querySelector("#overviewView"),
  workspace: document.querySelector("#workspaceView"),
  result: document.querySelector("#resultView"),
  sidebarSubmit: document.querySelector("#sidebarSubmit"),
  restoreDraft: document.querySelector("#restoreDraft"),
  dialogBackdrop: document.querySelector("#dialogBackdrop"),
  dialogTitle: document.querySelector("#dialogTitle"),
  dialogMessage: document.querySelector("#dialogMessage"),
  dialogActions: document.querySelector("#dialogActions"),
  dialogClose: document.querySelector("#dialogClose"),
  toast: document.querySelector("#toast")
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("is-visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    els.toast.classList.remove("is-visible");
  }, 2600);
}

function openDialog({ title, message, confirmText = "确定", onConfirm = closeDialog }) {
  els.dialogTitle.textContent = title;
  els.dialogMessage.textContent = message;
  els.dialogActions.innerHTML = "";
  const button = document.createElement("button");
  button.className = "primary";
  button.type = "button";
  button.textContent = confirmText;
  button.addEventListener("click", onConfirm);
  els.dialogActions.append(button);
  els.dialogBackdrop.hidden = false;
}

function closeDialog() {
  els.dialogBackdrop.hidden = true;
}

function activeStepIndex() {
  if (state.isSubmitting) return 3;
  if (state.result) return 4;
  if (state.view === "workspace") return 1;
  if (state.view === "result") return 4;
  return 0;
}

function renderStepper() {
  const active = activeStepIndex();
  els.stepper.innerHTML = steps
    .map(([title, copy], index) => {
      const className = [
        "step-item",
        index === active ? "is-active" : "",
        index < active ? "is-done" : ""
      ]
        .filter(Boolean)
        .join(" ");
      return `
        <article class="${className}">
          <span class="step-icon">${index < active ? "✓" : String(index + 1).padStart(2, "0")}</span>
          <div>
            <p class="step-title">${title}</p>
            <p class="step-copy">${copy}</p>
          </div>
        </article>
      `;
    })
    .join("");
}

function switchView(view) {
  state.view = view;
  document
    .querySelectorAll(".nav-tab")
    .forEach((button) =>
      button.classList.toggle("is-active", button.dataset.view === view)
    );
  document
    .querySelectorAll(".view")
    .forEach((panel) => panel.classList.remove("is-active"));
  document.querySelector(`#${view}View`).classList.add("is-active");
  els.currentViewLabel.textContent = viewLabels[view];
  renderStepper();
  if (view === "result") renderResult();
}

function renderOverview() {
  els.overview.innerHTML = `
    <section class="hero">
      <div class="hero-content">
        <p class="section-kicker">Amazon UK Listing Workflow</p>
        <h1>跨境电商 Listing 自动生成工作台</h1>
        <p>
          面向公司内部同事，把商品资料、竞对信息和关键词一次性整理为 Dify 工作流输入，
          生成标题、五点描述、ST 后台搜索词和合规检查结果。
        </p>
        <div class="hero-actions">
          <button class="primary" data-action="go-workspace" type="button">立即开始填写</button>
          <button class="secondary" data-action="load-sample" type="button">填入示例数据</button>
        </div>
      </div>
    </section>

    <section class="feature-grid">
      <article class="card feature-card">
        <div class="feature-icon">⌘</div>
        <h2>结构化输入</h2>
        <p>字段按 Dify 工作流组织，必填项前端即时校验，减少同事反复补资料。</p>
      </article>
      <article class="card feature-card">
        <div class="feature-icon">↔</div>
        <h2>后端代理</h2>
        <p>前端只请求本项目 API，Dify Key 存在 Vercel 环境变量里，不暴露给浏览器。</p>
      </article>
      <article class="card feature-card">
        <div class="feature-icon">✓</div>
        <h2>结果复核</h2>
        <p>输出标题、五点、ST 和合规标签；遇到“需人工复核”自动弹窗提醒。</p>
      </article>
    </section>
  `;
}

function renderField(item) {
  const value = state.form[item.name] ?? "";
  const error = state.errors[item.name] || "";
  const isWide = item.type !== "text" && item.type !== "number";
  const label = `${escapeHtml(item.label)}${item.required ? ' <span class="required">必填</span>' : ""}`;

  if (item.type === "file") {
    return `
      <div class="field is-wide">
        <label for="${item.name}">${label}</label>
        <input id="${item.name}" name="${item.name}" type="file" multiple />
        <span class="field-hint">${escapeHtml(item.hint || "选填")}</span>
      </div>
    `;
  }

  if (item.type === "text" || item.type === "number") {
    return `
      <div class="field">
        <label for="${item.name}">${label}</label>
        <input
          id="${item.name}"
          name="${item.name}"
          type="${item.type}"
          value="${escapeHtml(value)}"
          placeholder="${escapeHtml(item.placeholder)}"
          ${item.required ? "required" : ""}
        />
        <span class="field-error">${escapeHtml(error)}</span>
      </div>
    `;
  }

  return `
    <div class="field ${isWide ? "is-wide" : ""}">
      <label for="${item.name}">${label}</label>
      <textarea
        id="${item.name}"
        name="${item.name}"
        rows="${item.rows || 3}"
        placeholder="${escapeHtml(item.placeholder)}"
        ${item.required ? "required" : ""}
      >${escapeHtml(value)}</textarea>
      <span class="field-error">${escapeHtml(error)}</span>
    </div>
  `;
}

function renderWorkspace() {
  const invalidCount = Object.keys(state.errors).length;
  els.workspace.innerHTML = `
    <section class="workspace-header">
      <div>
        <p class="section-kicker">生成工作台</p>
        <h1>Listing Input Console</h1>
        <p>填写完整必填字段后提交。Dify 当前为非流式返回，平均耗时 3-5 分钟。</p>
      </div>
      <div class="toolbar">
        <button class="secondary" data-action="load-sample" type="button">填入示例</button>
        <button class="ghost" data-action="clear-draft" type="button">清空草稿</button>
      </div>
    </section>

    <section class="workspace-grid">
      <form class="form-stack" id="listingForm">
        ${state.sections
          .map(
            (section) => `
            <section class="form-section">
              <h2>${escapeHtml(section.title)}</h2>
              <p>${escapeHtml(section.description || "")}</p>
              <div class="field-grid">
                ${section.fields.map(renderField).join("")}
              </div>
            </section>
          `
          )
          .join("")}
      </form>

      <aside class="card submit-panel">
        <h2>提交生成</h2>
        <p>
          提交后页面会等待 Dify blocking 返回。等待过程中不要关闭页面，也不要重复点击提交。
        </p>
        ${
          state.isSubmitting
            ? `<div class="progress-box">
                <strong>生成中 · ${formatElapsed(state.elapsedSeconds)}</strong>
                <span>预计 3-5 分钟，请勿关闭页面。</span>
                <div class="progress-bar"><span></span></div>
              </div>`
            : `<div class="progress-box">
                <strong>${invalidCount ? `${invalidCount} 个字段待补充` : "字段状态正常"}</strong>
                <span>通过前端校验后会进入 Dify 工作流。</span>
              </div>`
        }
        <button class="primary wide" data-action="submit" type="button" ${
          state.isSubmitting ? "disabled" : ""
        }>${state.isSubmitting ? "生成中..." : "开始生成 Listing"}</button>
      </aside>
    </section>
  `;
}

function formatElapsed(seconds) {
  const minute = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const second = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  return `${minute}:${second}`;
}

function statusClass(result) {
  return `tone-${getStatusTone(result)}`;
}

function renderResult() {
  if (!state.result) {
    els.result.innerHTML = `
      <section class="empty-state">
        <h1>还没有生成结果</h1>
        <p>请先在生成工作台填写必填字段并提交 Dify 工作流。成功返回后会在这里展示标题、五点、ST 和合规检查。</p>
        <div class="hero-actions" style="justify-content:center">
          <button class="primary" data-action="go-workspace" type="button">去填写</button>
        </div>
      </section>
    `;
    return;
  }

  const result = state.result;
  els.result.innerHTML = `
    <section class="result-header">
      <div>
        <p class="section-kicker">分析结果</p>
        <h1>Listing 生成结果</h1>
        <p>任务 ID：${escapeHtml(result.taskId || "未返回")} · ${
          result.elapsedTime ? `Dify 耗时 ${escapeHtml(result.elapsedTime)} 秒` : "等待完成"
        }</p>
      </div>
      <div class="result-actions">
        <button class="secondary" data-copy="all" type="button">复制全部结果</button>
        <button class="primary" data-action="go-workspace" type="button">继续填写</button>
      </div>
    </section>

    <section class="result-grid">
      <article class="result-card">
        <button class="copy-inline" data-copy="title" type="button">复制</button>
        <p class="section-kicker">Title</p>
        <h2>标题</h2>
        <div class="copy-block">${escapeHtml(result.title)}</div>
      </article>

      <article class="result-card">
        <button class="copy-inline" data-copy="search" type="button">复制</button>
        <p class="section-kicker">Search Terms</p>
        <h2>ST 后台搜索词</h2>
        <div class="copy-block">${escapeHtml(result.searchTerms)}</div>
      </article>

      <article class="result-card is-wide">
        <button class="copy-inline" data-copy="bullets" type="button">复制</button>
        <p class="section-kicker">Bullet Points</p>
        <h2>五点描述</h2>
        <ol class="bullet-list">
          ${(result.bulletPoints || [])
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join("")}
        </ol>
      </article>

      <article class="status-card is-wide">
        <button class="copy-inline" data-copy="compliance" type="button">复制</button>
        <p class="section-kicker">Compliance Check</p>
        <h2>合规检查</h2>
        <p><span class="status-pill ${statusClass(result)}">${escapeHtml(
          result.overallStatus || "未返回"
        )}</span></p>
        <div class="field-grid">
          <div>
            <strong>风险等级</strong>
            <div class="copy-block">${escapeHtml(result.riskLevel || "未返回")}</div>
          </div>
          <div>
            <strong>状态标签</strong>
            <div class="copy-block">${escapeHtml(result.status || "未返回")}</div>
          </div>
          <div>
            <strong>问题列表</strong>
            <div class="copy-block">${escapeHtml((result.issues || []).join("；") || "无")}</div>
          </div>
          <div>
            <strong>修改建议</strong>
            <div class="copy-block">${escapeHtml((result.suggestions || []).join("；") || "无")}</div>
          </div>
          <div>
            <strong>高风险词</strong>
            <div class="copy-block">${escapeHtml((result.highRiskTerms || []).join("；") || "无")}</div>
          </div>
          <div>
            <strong>最终建议</strong>
            <div class="copy-block">${escapeHtml(result.finalSuggestion || "未返回")}</div>
          </div>
        </div>
      </article>
    </section>
  `;
}

function syncFormFromDOM(event) {
  const target = event.target;
  if (!target?.name || target.type === "file") return;
  state.form[target.name] = target.value;
  saveDraft(state.form);
}

function validateAndRender() {
  const validation = validateForm(state.form, state.sections);
  state.errors = validation.errors;
  renderWorkspace();
  return validation.valid;
}

function startTimer() {
  state.elapsedSeconds = 0;
  window.clearInterval(state.timerId);
  state.timerId = window.setInterval(() => {
    state.elapsedSeconds += 1;
    if (state.view === "workspace") {
      const progress = document.querySelector(".progress-box strong");
      if (progress) progress.textContent = `生成中 · ${formatElapsed(state.elapsedSeconds)}`;
    }
  }, 1000);
}

function stopTimer() {
  window.clearInterval(state.timerId);
  state.timerId = null;
}

async function submitListing() {
  if (state.isSubmitting) return;
  if (!validateAndRender()) {
    openDialog({
      title: "请补充必填字段",
      message: "带“必填”标记的字段需要填写完整后才能提交。"
    });
    return;
  }

  state.isSubmitting = true;
  startTimer();
  renderWorkspace();

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 450000);

  try {
    const response = await fetch("/api/listing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inputs: flattenDifyInputs(state.form) }),
      signal: controller.signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) {
      throw new Error(payload.message || "请重试");
    }

    state.result = payload.result;
    saveResult(state.result);
    switchView("result");
    const dialog = getResultDialog(state.result);
    if (dialog) openDialog(dialog);
  } catch (error) {
    openDialog(getResultDialog(null, error));
  } finally {
    window.clearTimeout(timeout);
    state.isSubmitting = false;
    stopTimer();
    renderWorkspace();
    renderStepper();
  }
}

function loadSample() {
  state.form = {
    ...buildInitialFormState(state.sections),
    ...state.form,
    ...sampleDraft
  };
  state.errors = {};
  saveDraft(state.form);
  renderWorkspace();
  switchView("workspace");
  showToast("示例数据已填入");
}

function confirmClearDraft() {
  openDialog({
    title: "确认清空草稿",
    message:
      "这会清除当前浏览器本地保存的填写内容和最近一次生成结果，不会删除电脑上的任何文件，也不会影响 Dify 工作流。",
    confirmText: "确认清空",
    onConfirm: () => {
      clearSavedState();
      state.form = buildInitialFormState(state.sections);
      state.result = null;
      state.errors = {};
      closeDialog();
      renderWorkspace();
      renderResult();
      renderStepper();
      showToast("本地草稿已清空");
    }
  });
}

async function copyText(text) {
  await navigator.clipboard.writeText(text || "");
  showToast("已复制到剪贴板");
}

function complianceText(result) {
  return [
    `整体状态：${result.overallStatus || ""}`,
    `风险等级：${result.riskLevel || ""}`,
    `状态标签：${result.status || ""}`,
    `问题：${(result.issues || []).join("；") || "无"}`,
    `建议：${(result.suggestions || []).join("；") || "无"}`,
    `高风险词：${(result.highRiskTerms || []).join("；") || "无"}`,
    `最终建议：${result.finalSuggestion || ""}`
  ].join("\n");
}

function handleCopy(kind) {
  if (!state.result) return;
  const result = state.result;
  const map = {
    all: buildCopyAllText(result),
    title: result.title,
    search: result.searchTerms,
    bullets: (result.bulletPoints || [])
      .map((item, index) => `${index + 1}. ${item}`)
      .join("\n"),
    compliance: complianceText(result)
  };
  copyText(map[kind]);
}

function handleClick(event) {
  const action = event.target.closest("[data-action]")?.dataset.action;
  const copy = event.target.closest("[data-copy]")?.dataset.copy;

  if (copy) {
    handleCopy(copy);
    return;
  }

  if (action === "go-workspace") switchView("workspace");
  if (action === "load-sample") loadSample();
  if (action === "clear-draft") confirmClearDraft();
  if (action === "submit") submitListing();
}

async function loadRemoteSchema() {
  try {
    const response = await fetch("/api/parameters");
    const payload = await response.json();
    if (response.ok && payload.ok) {
      state.sections = applyDifyParameterSchema(payload.parameters);
      state.form = {
        ...buildInitialFormState(state.sections),
        ...state.form
      };
    }
  } catch {
    // Static schema is the fallback when local env vars are not configured.
  }
}

async function init() {
  const saved = loadSavedState();
  state.form = {
    ...buildInitialFormState(state.sections),
    ...(saved.draft || {})
  };
  state.result = saved.result;

  await loadRemoteSchema();

  renderOverview();
  renderWorkspace();
  renderResult();
  renderStepper();

  document.querySelectorAll(".nav-tab").forEach((button) => {
    button.addEventListener("click", () => switchView(button.dataset.view));
  });
  document.body.addEventListener("click", handleClick);
  els.workspace.addEventListener("input", syncFormFromDOM);
  els.sidebarSubmit.addEventListener("click", () => switchView("workspace"));
  els.restoreDraft.addEventListener("click", () => {
    const savedState = loadSavedState();
    state.form = {
      ...buildInitialFormState(state.sections),
      ...(savedState.draft || {})
    };
    state.result = savedState.result;
    renderWorkspace();
    renderResult();
    showToast("已恢复本地草稿");
  });
  els.dialogClose.addEventListener("click", closeDialog);
}

init();
