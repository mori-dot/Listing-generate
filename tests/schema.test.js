import test from "node:test";
import assert from "node:assert/strict";

import {
  INPUT_SECTIONS,
  buildInitialFormState,
  getRequiredFields,
  validateForm,
  flattenDifyInputs
} from "../src/schema.js";

test("schema exposes required fields from the Dify user input screenshots", () => {
  const required = getRequiredFields();

  assert.ok(required.includes("product_name"));
  assert.ok(required.includes("marketplace"));
  assert.ok(required.includes("competitor_title_1"));
  assert.ok(required.includes("competitor_price"));
  assert.ok(required.includes("core_keyword"));
  assert.ok(!required.includes("brand"));
  assert.ok(!required.includes("selling_point_5"));
  assert.ok(INPUT_SECTIONS.length >= 4);
});

test("validateForm blocks missing required values and allows optional blanks", () => {
  const form = buildInitialFormState();
  const result = validateForm(form);

  assert.equal(result.valid, false);
  assert.ok(result.errors.product_name);
  assert.ok(result.errors.marketplace);
  assert.ok(!result.errors.brand);
});

test("flattenDifyInputs removes UI-only file field and trims string values", () => {
  const form = {
    ...buildInitialFormState(),
    product_name: "  140cm Desk  ",
    marketplace: "英国站",
    "userinput.files": [{ name: "ignored.png" }]
  };

  const inputs = flattenDifyInputs(form);

  assert.equal(inputs.product_name, "140cm Desk");
  assert.equal(inputs.marketplace, "英国站");
  assert.equal("userinput.files" in inputs, false);
});
