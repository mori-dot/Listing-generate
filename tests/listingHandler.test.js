import test from "node:test";
import assert from "node:assert/strict";

import { createListingHandler } from "../src/listingHandler.js";

function createMockResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end(payload) {
      this.body = payload;
      return this;
    }
  };
}

test("listing handler rejects non-POST requests", async () => {
  const handler = createListingHandler({
    runWorkflow: async () => {
      throw new Error("should not call Dify");
    }
  });
  const res = createMockResponse();

  await handler({ method: "GET", body: {} }, res);

  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, "POST");
});

test("api listing module imports before Dify env vars are configured", async () => {
  const previousBaseUrl = process.env.DIFY_API_BASE_URL;
  const previousApiKey = process.env.DIFY_API_KEY;
  delete process.env.DIFY_API_BASE_URL;
  delete process.env.DIFY_API_KEY;

  try {
    const module = await import(`../api/listing.js?case=${Date.now()}`);
    assert.equal(typeof module.default, "function");
  } finally {
    if (previousBaseUrl === undefined) {
      delete process.env.DIFY_API_BASE_URL;
    } else {
      process.env.DIFY_API_BASE_URL = previousBaseUrl;
    }
    if (previousApiKey === undefined) {
      delete process.env.DIFY_API_KEY;
    } else {
      process.env.DIFY_API_KEY = previousApiKey;
    }
  }
});

test("listing handler validates required inputs before calling Dify", async () => {
  let called = false;
  const handler = createListingHandler({
    runWorkflow: async () => {
      called = true;
    }
  });
  const res = createMockResponse();

  await handler({ method: "POST", body: { inputs: { product_name: "" } } }, res);

  assert.equal(called, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.ok, false);
  assert.ok(res.body.errors.product_name);
});

test("listing handler returns normalized Dify result on success", async () => {
  const handler = createListingHandler({
    runWorkflow: async (inputs, user) => {
      assert.equal(inputs.product_name, "Desk");
      assert.equal(user, "browser-user");
      return {
        taskId: "task-1",
        title: "Title",
        bulletPoints: ["One", "Two", "Three", "Four", "Five"],
        searchTerms: "terms",
        overallStatus: "通过",
        riskLevel: "low",
        status: "pass",
        issues: [],
        suggestions: [],
        highRiskTerms: [],
        finalSuggestion: "可以进入人工终审。"
      };
    }
  });
  const res = createMockResponse();

  await handler(
    {
      method: "POST",
      body: {
        user: "browser-user",
        inputs: {
          product_name: "Desk",
          marketplace: "英国站",
          category: "家具",
          product_type: "电脑桌",
          size: "140 x 70 cm",
          colour: "黑色",
          material: "刨花板",
          target_users: "home office",
          use_scenarios: "bedroom",
          competitor_title_1: "Competitor one",
          competitor_title_2: "Competitor two",
          competitor_title_3: "Competitor three",
          selling_point_1: "Storage",
          differentiation: "More storage",
          competitor_bullet_1: "Bullet one",
          competitor_bullet_2: "Bullet two",
          competitor_bullet_3: "Bullet three",
          competitor_price: "89.99",
          competitor_rating: "4.5",
          competitor_reviews: "165",
          competitor_keywords: "computer desk",
          core_keyword: "Computer Desk",
          long_tail_keyword: "L shaped desk",
          scenario_keywords: "home office"
        }
      }
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
  assert.equal(res.body.result.title, "Title");
});

test("listing handler can validate against dynamic Dify parameter schema", async () => {
  const handler = createListingHandler({
    getParameters: async () => ({
      user_input_form: [
        {
          "text-input": {
            variable: "product_name",
            label: "商品名称",
            required: true
          }
        },
        {
          paragraph: {
            variable: "competitor_bullet_points",
            label: "竞对五点描述1",
            required: true
          }
        }
      ]
    }),
    runWorkflow: async (inputs) => {
      assert.equal(inputs.competitor_bullet_points, "Bullet one");
      return {
        taskId: "task-1",
        title: "Title",
        bulletPoints: ["One", "Two", "Three", "Four", "Five"],
        searchTerms: "terms",
        overallStatus: "通过",
        riskLevel: "low",
        status: "pass",
        issues: [],
        suggestions: [],
        highRiskTerms: [],
        finalSuggestion: "可以进入人工终审。"
      };
    }
  });
  const res = createMockResponse();

  await handler(
    {
      method: "POST",
      body: {
        user: "browser-user",
        inputs: {
          product_name: "Desk",
          competitor_bullet_points: "Bullet one"
        }
      }
    },
    res
  );

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.ok, true);
});

test("listing handler maps Dify failures to retryable frontend error", async () => {
  const logMessages = [];
  const handler = createListingHandler({
    runWorkflow: async () => {
      throw new Error("Dify timeout");
    }
  }, {
    logger: {
      error: (...args) => logMessages.push(args)
    }
  });
  const res = createMockResponse();

  await handler({
    method: "POST",
    body: {
      inputs: {
        product_name: "Desk",
        marketplace: "英国站",
        category: "家具",
        product_type: "电脑桌",
        size: "140 x 70 cm",
        colour: "黑色",
        material: "刨花板",
        target_users: "home office",
        use_scenarios: "bedroom",
        competitor_title_1: "Competitor one",
        competitor_title_2: "Competitor two",
        competitor_title_3: "Competitor three",
        selling_point_1: "Storage",
        differentiation: "More storage",
        competitor_bullet_1: "Bullet one",
        competitor_bullet_2: "Bullet two",
        competitor_bullet_3: "Bullet three",
        competitor_price: "89.99",
        competitor_rating: "4.5",
        competitor_reviews: "165",
        competitor_keywords: "computer desk",
        core_keyword: "Computer Desk",
        long_tail_keyword: "L shaped desk",
        scenario_keywords: "home office"
      }
    }
  }, res);

  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, {
    ok: false,
    code: "DIFY_WORKFLOW_FAILED",
    message: "请重试"
  });
  assert.equal(logMessages.length, 1);
});
