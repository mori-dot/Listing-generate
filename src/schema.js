export const STORAGE_KEY = "listing-codex:v1";

const field = (
  name,
  label,
  {
    required = false,
    type = "textarea",
    placeholder = "",
    rows = 3,
    hint = "",
    aliases = []
  } = {}
) => ({
  name,
  label,
  required,
  type,
  placeholder,
  rows,
  hint,
  aliases
});

export const INPUT_SECTIONS = [
  {
    id: "product",
    title: "基础产品信息",
    description: "用于确定标题核心结构、站点、本地化表达和基础属性。",
    fields: [
      field("product_name", "商品名称", {
        required: true,
        type: "text",
        placeholder: "例如：140cm 带抽屉 L 型电脑桌"
      }),
      field("marketplace", "站点", {
        required: true,
        type: "text",
        placeholder: "例如：英国站"
      }),
      field("category", "类目", {
        required: true,
        type: "text",
        placeholder: "例如：家具"
      }),
      field("brand", "品牌名", {
        type: "text",
        placeholder: "例如：ODK"
      }),
      field("product_type", "产品类型", {
        required: true,
        type: "text",
        placeholder: "例如：电脑桌"
      }),
      field("size", "产品尺寸", {
        required: true,
        type: "text",
        placeholder: "例如：140cm x 70cm x 100cm"
      }),
      field("colour", "颜色", {
        required: true,
        type: "text",
        placeholder: "例如：黑色"
      }),
      field("material", "材质", {
        required: true,
        type: "text",
        placeholder: "例如：刨花板"
      }),
      field("target_users", "适用人群", {
        required: true,
        placeholder: "例如：家中办公、游戏人群"
      }),
      field("use_scenarios", "使用场景", {
        required: true,
        placeholder: "例如：home office、bedroom、gaming room"
      })
    ]
  },
  {
    id: "selling",
    title: "核心卖点",
    description: "至少填写核心卖点 1 和差异点，其他卖点可选。",
    fields: [
      field("selling_point_1", "核心卖点1", {
        required: true,
        placeholder: "例如：L 型设计，节省空间，适合角落摆放"
      }),
      field("selling_point_2", "核心卖点2"),
      field("selling_point_3", "核心卖点3"),
      field("selling_point_4", "核心卖点4"),
      field("selling_point_5", "核心卖点5（可选）"),
      field("differentiation", "与普通产品的差异点", {
        required: true,
        placeholder: "说明相较普通产品的真实差异，不写无法证明的承诺"
      })
    ]
  },
  {
    id: "competitor",
    title: "竞对信息",
    description: "按 Dify 工作流截图，竞对标题 1-3 和核心竞对数据为必填。",
    fields: [
      field("competitor_title_1", "竞对标题1", { required: true }),
      field("competitor_title_2", "竞对标题2", { required: true }),
      field("competitor_title_3", "竞对标题3", { required: true }),
      field("competitor_bullet_1", "竞对五点描述1", {
        required: true,
        aliases: ["competitor_bullet_description_1"]
      }),
      field("competitor_bullet_2", "竞对五点描述2", {
        required: true,
        aliases: ["competitor_bullet_description_2"]
      }),
      field("competitor_bullet_3", "竞对五点描述3", {
        required: true,
        aliases: ["competitor_bullet_description_3"]
      }),
      field("competitor_price", "竞对价格", {
        required: true,
        type: "text",
        placeholder: "例如：£89.99"
      }),
      field("competitor_rating", "竞对评分", {
        required: true,
        type: "number",
        placeholder: "例如：4.5"
      }),
      field("competitor_reviews", "竞对评论数", {
        required: true,
        type: "number",
        placeholder: "例如：165",
        aliases: ["competitor_review_count", "competitor_review_number"]
      }),
      field("competitor_frequent_selling_points", "竞对高频卖点", {
        aliases: ["competitor_frequent_points", "competitor_frequent_selling"]
      }),
      field("competitor_negative_reviews", "竞对差评痛点", {
        type: "text",
        aliases: ["competitor_negative_points", "competitor_negative_review"]
      }),
      field("competitor_keywords", "竞对关键词", {
        required: true,
        aliases: ["competitor_keyword"]
      })
    ]
  },
  {
    id: "keywords",
    title: "关键词信息",
    description: "用于标题、五点和 ST 后台词的覆盖与避让。",
    fields: [
      field("core_keyword", "核心关键词", {
        required: true,
        placeholder: "例如：Computer Desk"
      }),
      field("long_tail_keyword", "长尾关键词", {
        required: true,
        placeholder: "例如：L Shaped Computer Desk with Drawers"
      }),
      field("scenario_keywords", "场景词", {
        required: true,
        placeholder: "例如：home office；bedroom"
      }),
      field("functional_keywords", "功能卖点词", {
        placeholder: "例如：Power Outlets；Storage Shelves"
      }),
      field("forbidden_words", "禁用词", {
        placeholder: "例如：perfect；best；foldable"
      }),
      field("attribute_keywords", "属性词", {
        placeholder: "例如：140 x 70 cm；black"
      }),
      field("userinput.files", "附件", {
        type: "file",
        hint: "选填。若 Dify 工作流需要图片或文件，后端会先上传再提交。"
      })
    ]
  }
];

export const RESULT_FIELDS = [
  { name: "text", label: "标题", target: "title" },
  { name: "bullet_1", label: "五点描述1", target: "bulletPoints.0" },
  { name: "bullet_2", label: "五点描述2", target: "bulletPoints.1" },
  { name: "bullet_3", label: "五点描述3", target: "bulletPoints.2" },
  { name: "bullet_4", label: "五点描述4", target: "bulletPoints.3" },
  { name: "bullet_5", label: "五点描述5", target: "bulletPoints.4" },
  { name: "search_terms", label: "ST 后台搜索词", target: "searchTerms" },
  { name: "overall_status", label: "整体状态", target: "overallStatus" },
  { name: "risk_level", label: "风险等级", target: "riskLevel" },
  { name: "status", label: "合规标签", target: "status" },
  { name: "issues", label: "问题列表", target: "issues" },
  { name: "suggestions", label: "修改建议", target: "suggestions" },
  { name: "high_risk_terms", label: "高风险词", target: "highRiskTerms" },
  { name: "final_suggestion", label: "最终建议", target: "finalSuggestion" }
];

export function getAllFields(sections = INPUT_SECTIONS) {
  return sections.flatMap((section) => section.fields);
}

export function getRequiredFields(sections = INPUT_SECTIONS) {
  return getAllFields(sections)
    .filter((item) => item.required)
    .map((item) => item.name);
}

export function buildInitialFormState(sections = INPUT_SECTIONS) {
  return Object.fromEntries(getAllFields(sections).map((item) => [item.name, ""]));
}

export function isBlank(value) {
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  return value == null || String(value).trim() === "";
}

export function validateForm(form, sections = INPUT_SECTIONS) {
  const errors = {};

  for (const item of getAllFields(sections)) {
    if (item.required && isBlank(form[item.name])) {
      errors[item.name] = `${item.label}为必填项`;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  };
}

export function flattenDifyInputs(form) {
  const inputs = {};

  for (const [key, value] of Object.entries(form || {})) {
    if (key === "userinput.files") {
      continue;
    }

    if (Array.isArray(value)) {
      inputs[key] = value.map((item) => String(item).trim()).filter(Boolean);
      continue;
    }

    inputs[key] = typeof value === "string" ? value.trim() : value;
  }

  return inputs;
}

export function applyDifyParameterSchema(parameters) {
  const userInputForm = parameters?.user_input_form;
  if (!Array.isArray(userInputForm) || userInputForm.length === 0) {
    return INPUT_SECTIONS;
  }

  const knownByName = new Map(getAllFields().map((item) => [item.name, item]));
  const fields = userInputForm
    .map((entry) => {
      const type = Object.keys(entry || {})[0];
      const config = entry?.[type];
      if (!config?.variable) {
        return null;
      }

      const known = knownByName.get(config.variable);
      return {
        ...(known || field(config.variable, config.label || config.variable)),
        name: config.variable,
        label: config.label || known?.label || config.variable,
        required: Boolean(config.required),
        type: type === "number" ? "number" : type === "file" ? "file" : known?.type || "textarea",
        placeholder: config.placeholder || known?.placeholder || "",
        hint: known?.hint || "",
        rows: known?.rows || 3
      };
    })
    .filter(Boolean);

  if (!fields.length) {
    return INPUT_SECTIONS;
  }

  return [
    {
      id: "dify",
      title: "Dify 工作流输入",
      description: "字段来自 Dify 应用参数接口；必填规则以当前工作流为准。",
      fields
    }
  ];
}
