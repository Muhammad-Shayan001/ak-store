import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { checkRateLimit } = require("../lib/security/rate-limit.cjs");

test("uses the shared Redis limiter with a hashed key", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const previousFetch = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

  let requestBody;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://redis.example/pipeline");
    assert.equal(options.headers.Authorization, "Bearer test-token");
    requestBody = JSON.parse(options.body);
    return new Response(JSON.stringify([{ result: [1, 60000] }]), { status: 200 });
  };

  try {
    const result = await checkRateLimit("signup:email:test@example.com", 5, 60000);
    assert.equal(result.available, true);
    assert.equal(result.allowed, true);
    assert.equal(result.remaining, 4);
    assert.equal(JSON.stringify(requestBody).includes("test@example.com"), false);
    assert.equal(requestBody[0][0], "EVAL");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
    if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
  }
});

test("fails closed when the shared limiter is required but not configured", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const previousNodeEnv = process.env.NODE_ENV;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.NODE_ENV = "production";

  try {
    const result = await checkRateLimit("checkout:ip", 10, 60000);
    assert.equal(result.available, false);
    assert.equal(result.allowed, false);
  } finally {
    if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
    if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});
