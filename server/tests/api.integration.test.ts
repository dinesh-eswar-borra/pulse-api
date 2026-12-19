import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import type { Express } from "express";

// Isolate external monitoring from API and database integration tests.
vi.mock("../src/services/monitorService.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../src/services/monitorService.js")>();

  return {
    ...actual,
    dispatchCheck: vi.fn(async () => undefined),
  };
});

const origin = "http://localhost:5173";
const password = "TestPassword@2026!";

let app: Express;
let replicaSet: MongoMemoryReplSet;
let owner: ReturnType<typeof request.agent>;
let stranger: ReturnType<typeof request.agent>;
let ownerCsrf: string;
let strangerCsrf: string;

function cookieValue(
  response: { headers: Record<string, unknown> },
  name: string
): string {
  const cookies = response.headers["set-cookie"];
  const values = Array.isArray(cookies)
    ? cookies
    : typeof cookies === "string"
      ? [cookies]
      : [];

  const cookie = values.find(
    (value) => typeof value === "string" &&
      value.startsWith(`${name}=`)
  );

  if (typeof cookie !== "string") {
    throw new Error(`Missing cookie: ${name}`);
  }

  return cookie.split(";")[0]!.slice(name.length + 1);
}

beforeAll(async () => {
  replicaSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });

  const uri = replicaSet.getUri("pulseapi_test");

  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = uri;
  process.env.JWT_SECRET = "isolated-test-secret-not-for-production-123456";
  process.env.JWT_EXPIRES_IN = "24h";
  process.env.CLIENT_ORIGIN = origin;

  app = (await import("../src/app.js")).default;

  await mongoose.connect(uri);

  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init())
  );

  owner = request.agent(app);
  stranger = request.agent(app);

  const ownerResponse = await owner
    .post("/api/auth/register")
    .set("Origin", origin)
    .send({
      name: "Test Owner",
      email: "owner@example.com",
      password,
    });

  expect(ownerResponse.status).toBe(201);
  ownerCsrf = cookieValue(ownerResponse, "pulseapi_csrf");

  const strangerResponse = await stranger
    .post("/api/auth/register")
    .set("Origin", origin)
    .send({
      name: "Test Stranger",
      email: "stranger@example.com",
      password,
    });

  expect(strangerResponse.status).toBe(201);
  strangerCsrf = cookieValue(strangerResponse, "pulseapi_csrf");
}, 300000);

afterAll(async () => {
  await mongoose.disconnect();
  await replicaSet?.stop();
}, 30000);

const endpointInput = {
  name: "Integration Test API",
  url: "https://example.com",
  description: "Isolated integration test",
  intervalMinutes: 5,
};

describe("Health and routing", () => {
  it("returns a healthy API response", async () => {
    const result = await request(app).get("/api/health");

    expect(result.status).toBe(200);
    expect(result.body.success).toBe(true);
  });

  it("returns 404 for unknown routes", async () => {
    const result = await request(app).get("/api/not-a-route");

    expect(result.status).toBe(404);
  });

  it("rejects unauthenticated endpoint access", async () => {
    const result = await request(app).get("/api/endpoints");

    expect(result.status).toBe(401);
  });
});

describe("Authentication", () => {
  it("restores the authenticated user session", async () => {
    const result = await owner.get("/api/auth/me");

    expect(result.status).toBe(200);
    expect(result.body.data.email).toBe("owner@example.com");
    expect(result.body.data.password).toBeUndefined();
    expect(result.body.data.passwordHash).toBeUndefined();
  });

  it("rejects duplicate email registration", async () => {
    const result = await request(app)
      .post("/api/auth/register")
      .set("Origin", origin)
      .send({
        name: "Duplicate",
        email: "owner@example.com",
        password,
      });

    expect(result.status).toBe(409);
  });

  it("rejects invalid credentials", async () => {
    const result = await request(app)
      .post("/api/auth/login")
      .set("Origin", origin)
      .send({
        email: "owner@example.com",
        password: "IncorrectPassword123",
      });

    expect(result.status).toBe(401);
  });

  it("validates invalid registration input", async () => {
    const result = await request(app)
      .post("/api/auth/register")
      .set("Origin", origin)
      .send({
        name: "",
        email: "invalid-email",
        password: "123",
      });

    expect(result.status).toBe(400);
  });

  it("logs in, logs out and revokes the session", async () => {
    const session = request.agent(app);

    const login = await session
      .post("/api/auth/login")
      .set("Origin", origin)
      .send({
        email: "owner@example.com",
        password,
      });

    expect(login.status).toBe(200);

    const csrf = cookieValue(login, "pulseapi_csrf");
    const token = cookieValue(login, "pulseapi_token");

    const logout = await session
      .post("/api/auth/logout")
      .set("Origin", origin)
      .set("X-CSRF-Token", csrf);

    expect(logout.status).toBe(200);

    const replay = await request(app)
      .get("/api/auth/me")
      .set("Cookie", `pulseapi_token=${token}`);

    expect(replay.status).toBe(401);
  });
});

describe("Request security and validation", () => {
  it("rejects mutations without a CSRF token", async () => {
    const result = await owner
      .post("/api/endpoints")
      .set("Origin", origin)
      .send(endpointInput);

    expect(result.status).toBe(403);
  });

  it("rejects untrusted request origins", async () => {
    const result = await owner
      .post("/api/endpoints")
      .set("Origin", "https://untrusted.example")
      .set("X-CSRF-Token", ownerCsrf)
      .send(endpointInput);

    expect(result.status).toBe(403);
  });

  it("rejects unsupported URL protocols", async () => {
    const result = await owner
      .post("/api/endpoints")
      .set("Origin", origin)
      .set("X-CSRF-Token", ownerCsrf)
      .send({
        ...endpointInput,
        url: "ftp://example.com",
      });

    expect(result.status).toBe(400);
  });

  it("rejects unsupported monitoring intervals", async () => {
    const result = await owner
      .post("/api/endpoints")
      .set("Origin", origin)
      .set("X-CSRF-Token", ownerCsrf)
      .send({
        ...endpointInput,
        intervalMinutes: 2,
      });

    expect(result.status).toBe(400);
  });
});

describe("Endpoint lifecycle and analytics", () => {
  it("creates, reads, updates and deletes an endpoint with history", async () => {
    const created = await owner
      .post("/api/endpoints")
      .set("Origin", origin)
      .set("X-CSRF-Token", ownerCsrf)
      .send(endpointInput);

    expect(created.status).toBe(201);

    const id = created.body.data._id;

    const listed = await owner.get("/api/endpoints");

    expect(listed.status).toBe(200);
    expect(
      listed.body.data.some((item: { _id: string }) => item._id === id)
    ).toBe(true);

    const details = await owner.get(`/api/endpoints/${id}`);

    expect(details.status).toBe(200);
    expect(details.body.data.name).toBe(endpointInput.name);

    const noData = await owner.get("/api/analytics/dashboard?period=24h");

    expect(noData.status).toBe(200);
    expect(noData.body.data.summary.uptime).toBeNull();

    const updated = await owner
      .patch(`/api/endpoints/${id}`)
      .set("Origin", origin)
      .set("X-CSRF-Token", ownerCsrf)
      .send({ description: "Updated description" });

    expect(updated.status).toBe(200);
    expect(updated.body.data.description).toBe("Updated description");

    // Insert deterministic monitoring fixtures for analytics verification.
    const endpoint = await mongoose.model("MonitoredEndpoint").findById(id);
    expect(endpoint).not.toBeNull();

    const checks = mongoose.model("MonitoringCheckResult");

    const common = {
      endpointId: new mongoose.Types.ObjectId(id),
      userId: endpoint!.get("userId"),
      urlGeneration: endpoint!.get("urlGeneration"),
      trigger: "scheduled",
      expiresAt: new Date(Date.now() + 86400000),
    };

    await checks.collection.insertMany([
      {
        ...common,
        success: true,
        statusCode: 200,
        responseTime: 100,
        failureReason: null,
        checkedAt: new Date(Date.now() - 60000),
      },
      {
        ...common,
        success: false,
        statusCode: 404,
        responseTime: 200,
        failureReason: "http_error",
        checkedAt: new Date(),
      },
    ]);

    const dashboard = await owner.get(
      "/api/analytics/dashboard?period=24h"
    );

    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data.summary.totalChecks).toBe(2);
    expect(dashboard.body.data.summary.uptime).toBe(50);
    expect(dashboard.body.data.summary.averageResponseTime).toBe(150);

    const history = await owner.get(
      `/api/analytics/history/${id}?period=24h&page=1`
    );

    expect(history.status).toBe(200);
    expect(history.body.data.records).toHaveLength(2);
    expect(history.body.data.pagination.total).toBe(2);

    const foreignRead = await stranger.get(`/api/endpoints/${id}`);
    expect(foreignRead.status).toBe(404);

    const foreignUpdate = await stranger
      .patch(`/api/endpoints/${id}`)
      .set("Origin", origin)
      .set("X-CSRF-Token", strangerCsrf)
      .send({ name: "Unauthorized modification" });

    expect(foreignUpdate.status).toBe(404);

    const foreignDelete = await stranger
      .delete(`/api/endpoints/${id}`)
      .set("Origin", origin)
      .set("X-CSRF-Token", strangerCsrf);

    expect(foreignDelete.status).toBe(404);

    const foreignHistory = await stranger.get(
      `/api/analytics/history/${id}`
    );

    expect(foreignHistory.status).toBe(404);

    const removed = await owner
      .delete(`/api/endpoints/${id}`)
      .set("Origin", origin)
      .set("X-CSRF-Token", ownerCsrf);

    expect(removed.status).toBe(200);

    const missing = await owner.get(`/api/endpoints/${id}`);

    expect(missing.status).toBe(404);
    expect(await checks.countDocuments({ endpointId: id })).toBe(0);
  }, 60000);
});
