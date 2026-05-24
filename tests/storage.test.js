import test from "node:test";
import assert from "node:assert/strict";

import {
  clearSavedState,
  loadSavedState,
  saveDraft,
  saveResult
} from "../src/storage.js";

function createMemoryStorage() {
  const data = new Map();
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    }
  };
}

test("storage saves and loads draft plus latest result", () => {
  const storage = createMemoryStorage();

  saveDraft({ product_name: "Desk" }, storage);
  saveResult({ title: "Generated title" }, storage);
  const state = loadSavedState(storage);

  assert.deepEqual(state.draft, { product_name: "Desk" });
  assert.equal(state.result.title, "Generated title");
});

test("storage hydrates older saved results from raw Dify outputs", () => {
  const storage = createMemoryStorage();
  const reviewText = "\u9700\u4eba\u5de5\u590d\u6838";

  saveResult(
    {
      title: "Generated title",
      raw: {
        data: {
          status: "succeeded",
          outputs: {
            text: "Generated title",
            bullet_1: "One",
            bullet_2: "Two",
            bullet_3: "Three",
            bullet_4: "Four",
            bullet_5: "Five",
            search_terms: "terms",
            overall_status: reviewText,
            risk_level: "medium",
            final_suggestion: "Manual review recommended."
          }
        }
      }
    },
    storage
  );

  const state = loadSavedState(storage);

  assert.equal(state.result.overallStatus, reviewText);
  assert.equal(state.result.riskLevel, "medium");
  assert.equal(state.result.status, "review");
  assert.equal(state.result.finalSuggestion, "Manual review recommended.");
});

test("clearSavedState removes local app state", () => {
  const storage = createMemoryStorage();

  saveDraft({ product_name: "Desk" }, storage);
  clearSavedState(storage);

  assert.deepEqual(loadSavedState(storage), {
    draft: null,
    result: null,
    savedAt: null
  });
});
