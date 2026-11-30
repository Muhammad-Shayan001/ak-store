import assert from "node:assert/strict";
import test from "node:test";
import { checkRateLimit } from "../lib/security/rate-limit.mjs";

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
  const previousConsoleError = console.error;
  const logMessages = [];
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.NODE_ENV = "production";
  console.error = (...args) =>
    logMessages.push(
      args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")
    );

  try {
    const result = await checkRateLimit("checkout:ip", 10, 60000);
    assert.equal(result.available, false);
    assert.equal(result.allowed, false);
    assert.match(logMessages.join(" "), /missing_configuration/);
    assert.match(logMessages.join(" "), /urlConfigured.*false/);
    assert.match(logMessages.join(" "), /tokenConfigured.*false/);
  } finally {
    console.error = previousConsoleError;
    if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
    if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});

test("logs Upstash HTTP failures without exposing response bodies or tokens", async () => {
  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const previousFetch = globalThis.fetch;
  const previousConsoleError = console.error;
  const logMessages = [];
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example";
  process.env.UPSTASH_REDIS_REST_TOKEN = "private-test-token";
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: "private response details" }), {
      status: 401,
    });
  console.error = (...args) =>
    logMessages.push(
      args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")
    );

  try {
    const result = await checkRateLimit("login:ip:127.0.0.1", 10, 60000);
    const logs = logMessages.join(" ");
    assert.equal(result.available, false);
    assert.match(logs, /upstream_http_error/);
    assert.match(logs, /401/);
    assert.doesNotMatch(logs, /private-test-token|private response details/);
  } finally {
    globalThis.fetch = previousFetch;
    console.error = previousConsoleError;
    if (previousUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = previousUrl;
    if (previousToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
  }
});
