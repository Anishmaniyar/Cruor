import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb } from "../helpers/testDb.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

describe("Health and reliability (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps the liveness probe dependency-free and fast", async () => {
    const res = await request(app).get("/api/v1/health").expect(200);

    expect(res.body.status).toBe("success");
    expect(res.body.message).toBe("Backend is reachable");
    expect(res.body.checks).toBeUndefined();
  });

  it("reports readiness only when the database answers", async () => {
    const res = await request(app).get("/api/v1/health/ready").expect(200);

    expect(res.body.status).toBe("success");
    expect(res.body.checks.database).toBe("up");
    expect(res.body.checks.redis).toBe("disabled");
    expect(res.body.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("returns 503 when the database check fails", async () => {
    vi.spyOn(testDb, "$queryRaw").mockRejectedValueOnce(
      new Error("database is down"),
    );

    const res = await request(app).get("/api/v1/health/ready").expect(503);

    expect(res.body.status).toBe("fail");
    expect(res.body.checks.database).toBe("down");
  });

  it("serves a 404 without stopping the process", async () => {
    await request(app).get("/api/v1/does-not-exist").expect(404);
    await request(app).get("/api/v1/health").expect(200);
  });
});
