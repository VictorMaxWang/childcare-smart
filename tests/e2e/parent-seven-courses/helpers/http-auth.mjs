import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

export function resolveBaseUrl() {
  const raw = process.env.BASE_URL?.trim() || "";
  return raw ? raw.replace(/\/+$/u, "") : null;
}

export function isReadOnlyMode() {
  const raw = process.env.E2E_READ_ONLY?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

export function isAiRecommendationAllowed() {
  if (isReadOnlyMode()) return false;
  const raw = process.env.E2E_ALLOW_ONE_RECOMMENDATION?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

export function parseSetCookieHeaders(headers) {
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

export class HttpSessionClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/u, "");
    this.cookies = new Map();
  }

  get cookieHeader() {
    return [...this.cookies.entries()]
      .map(([name, val]) => `${name}=${val}`)
      .join("; ");
  }

  updateCookies(headers) {
    for (const raw of parseSetCookieHeaders(headers)) {
      const firstPart = raw.split(";", 1)[0];
      const eq = firstPart.indexOf("=");
      if (eq > 0) {
        const name = firstPart.slice(0, eq).trim();
        const val = firstPart.slice(eq + 1).trim();
        if (val) this.cookies.set(name, val);
        else this.cookies.delete(name);
      }
    }
  }

  async request(path, options = {}) {
    const method = options.method ?? (options.body !== undefined ? "POST" : "GET");
    const headers = {
      ...(options.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(this.cookieHeader ? { cookie: this.cookieHeader } : {}),
      ...(options.headers ?? {}),
    };
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      redirect: options.redirect ?? "manual",
      signal: AbortSignal.timeout(options.timeoutMs ?? 25_000),
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    this.updateCookies(response.headers);
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, headers: response.headers, text, json };
  }

  get(path, options = {}) {
    return this.request(path, { ...options, method: "GET" });
  }

  post(path, body, options = {}) {
    return this.request(path, { ...options, method: "POST", body });
  }
}

export async function demoLogin(baseUrl, accountId) {
  const client = new HttpSessionClient(baseUrl);
  const res = await client.post("/api/auth/demo-login", { accountId });
  return { client, res };
}

export async function loginNormalUser(baseUrl, credentials) {
  const client = new HttpSessionClient(baseUrl);
  const res = await client.post("/api/auth/login", credentials);
  return { client, res };
}

export async function loginReadOnlyParent(baseUrl) {
  const { client, res } = await demoLogin(baseUrl, "u-parent");
  if (res.status === 200) {
    return { ok: true, mode: "demo", client, res };
  }
  const username = process.env.E2E_TEST_USERNAME?.trim();
  const password = process.env.E2E_TEST_PASSWORD;
  if ((res.status === 403 || res.status === 404) && username && password) {
    const fallback = await loginNormalUser(baseUrl, { username, password });
    return {
      ok: fallback.res.status === 200,
      mode: "credentials",
      client: fallback.client,
      res: fallback.res,
    };
  }
  return { ok: false, mode: "demo", client, res };
}

export async function registerNormalParent(baseUrl, options = {}) {
  const suffix = randomUUID().slice(0, 8);
  const username = options.username ?? `e2e-parent-${suffix}`;
  const password = options.password ?? `E2e!${randomBytes(12).toString("base64url")}`;
  const displayName = options.displayName ?? `E2E家长-${suffix}`;
  const className = options.className ?? "E2E托育班";
  const client = new HttpSessionClient(baseUrl);
  const res = await client.post("/api/auth/register", {
    username,
    displayName,
    role: "家长",
    className,
    password,
    confirmPassword: password,
  });
  assert.equal(
    res.status,
    200,
    `Expected /api/auth/register to return 200, got ${res.status}: ${res.text}`
  );
  assert.equal(res.json?.ok, true, "Expected register response ok=true");
  return { client, username, password, user: res.json.user };
}

export async function createChildProfile(client, options = {}) {
  const suffix = randomUUID().slice(0, 8);
  const res = await client.post("/api/parent/children", {
    requestId: options.requestId ?? `e2e-child-${suffix}`,
    name: options.name ?? `E2E宝宝-${suffix}`,
    ageMonth: options.ageMonth ?? 18,
    gender: options.gender ?? "女",
    consentAccepted: true,
  });
  assert.equal(
    res.status,
    201,
    `Expected /api/parent/children to return 201, got ${res.status}: ${res.text}`
  );
  assert.equal(res.json?.ok, true, "Expected create child response ok=true");
  return res.json.data;
}
