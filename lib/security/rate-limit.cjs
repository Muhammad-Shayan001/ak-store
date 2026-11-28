const { createHash } = require("node:crypto");

const localStore = new Map();
const UPSTASH_WINDOW_SCRIPT = [
  "local count = redis.call('INCR', KEYS[1])",
  "if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end",
  "return { count, redis.call('PTTL', KEYS[1]) }",
].join("\n");

function checkLocalRateLimit(key, maxRequests, windowMs) {
  const now = Date.now();
  const existing = localStore.get(key);

  if (!existing || existing.resetAt <= now) {
    localStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      available: true,
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxRequests) {
    return {
      available: true,
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  localStore.set(key, existing);

  return {
    available: true,
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

function parseUpstashResult(payload) {
  if (!Array.isArray(payload) || payload.length !== 1) return null;
  const first = payload[0];
  if (typeof first !== "object" || first === null || !("result" in first)) return null;
  const result = first.result;
  if (!Array.isArray(result) || result.length !== 2) return null;

  const count = Number(result[0]);
  const ttl = Number(result[1]);
  if (!Number.isSafeInteger(count) || !Number.isFinite(ttl) || ttl < 0) return null;
  return [count, ttl];
}

function unavailableRateLimit() {
  return {
    available: false,
    allowed: false,
    remaining: 0,
    retryAfterSeconds: 60,
  };
}

/**
 * @param {string} key
 * @param {number} maxRequests
 * @param {number} windowMs
 */
async function checkRateLimit(key, maxRequests, windowMs) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!redisUrl && !redisToken && process.env.NODE_ENV !== "production") {
    return checkLocalRateLimit(key, maxRequests, windowMs);
  }

  if (!redisUrl || !redisToken) {
    return unavailableRateLimit();
  }

  let endpoint;
  try {
    endpoint = new URL(redisUrl);
  } catch {
    return unavailableRateLimit();
  }

  if (endpoint.protocol !== "https:") {
    return unavailableRateLimit();
  }

  const keyHash = createHash("sha256").update(key).digest("hex");

  try {
    const response = await fetch(`${endpoint.toString().replace(/\/+$/, "")}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${redisToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["EVAL", UPSTASH_WINDOW_SCRIPT, 1, `ak-store:rate-limit:${keyHash}`, windowMs],
      ]),
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });

    if (!response.ok) {
      console.error("[RateLimit] Shared rate-limit service returned an error");
      return unavailableRateLimit();
    }

    const result = parseUpstashResult(await response.json());
    if (!result) {
      console.error("[RateLimit] Shared rate-limit service returned an invalid response");
      return unavailableRateLimit();
    }

    const [count, ttlMs] = result;
    return {
      available: true,
      allowed: count <= maxRequests,
      remaining: Math.max(0, maxRequests - count),
      retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)),
    };
  } catch {
    console.error("[RateLimit] Shared rate-limit service is unavailable");
    return unavailableRateLimit();
  }
}

/** @param {Request} request */
function getClientIp(request) {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();

  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",").pop()?.trim() || "unknown";
  return "unknown";
}

module.exports = { checkRateLimit, getClientIp };
