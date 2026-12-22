import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

async function registerDonor(email) {
  const response = await request(app)
    .post("/api/v1/auth/register")
    .send({
      name: "Security Test Donor",
      email,
      password: "Str0ng!Pass",
      gender: "male",
      dateOfBirth: "1995-01-01",
      bloodGroup: "O+",
      phoneNo: `9${Math.floor(100000000 + Math.random() * 900000000)}`,
    })
    .expect(201);

  const cookies = response.headers["set-cookie"] ?? [];
  const cookieHeader = cookies.map((cookie) => cookie.split(";")[0]).join("; ");

  return { response, cookieHeader };
}

describe("API security controls (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("sets security headers and hides the Express fingerprint", async () => {
    const res = await request(app).get("/api/v1/health").expect(200);

    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("allows only configured CORS origins", async () => {
    const allowed = await request(app)
      .get("/api/v1/health")
      .set("Origin", "http://localhost:3000")
      .expect(200);

    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://localhost:3000",
    );
    expect(allowed.headers["access-control-allow-credentials"]).toBe("true");

    const blocked = await request(app)
      .get("/api/v1/health")
      .set("Origin", "https://evil.example")
      .expect(200);

    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("blocks cookie-authenticated writes with a missing or foreign origin", async () => {
    const { cookieHeader } = await registerDonor("csrf-blocked@example.com");

    const noOrigin = await request(app)
      .patch("/api/v1/auth/me")
      .set("Cookie", cookieHeader)
      .send({ name: "No Origin" })
      .expect(403);

    expect(noOrigin.body.message).toMatch(/origin/i);

    await request(app)
      .patch("/api/v1/auth/me")
      .set("Cookie", cookieHeader)
      .set("Origin", "https://evil.example")
      .send({ name: "Evil Origin" })
      .expect(403);
  });

  it("allows cookie-authenticated writes from the configured frontend", async () => {
    const { cookieHeader } = await registerDonor("csrf-allowed@example.com");

    const res = await request(app)
      .patch("/api/v1/auth/me")
      .set("Cookie", cookieHeader)
      .set("Origin", "http://localhost:3000")
      .send({ name: "Allowed Origin" })
      .expect(200);

    expect(res.body.data.name).toBe("Allowed Origin");
  });

  it("keeps bearer-token clients working without an Origin header", async () => {
    const { token } = await createDonor({ email: "bearer-ok@example.com" });

    const res = await request(app)
      .patch("/api/v1/auth/me")
      .set(authHeader(token))
      .send({ name: "Bearer User" })
      .expect(200);

    expect(res.body.data.name).toBe("Bearer User");
  });

  it("never returns password hashes or tokens in profile responses", async () => {
    const { token } = await createDonor({ email: "no-secrets@example.com" });

    for (const res of [
      await request(app).get("/api/v1/auth/me").set(authHeader(token)).expect(200),
      await request(app)
        .patch("/api/v1/auth/me")
        .set(authHeader(token))
        .send({ name: "No Secrets" })
        .expect(200),
    ]) {
      expect(res.body.data.passwordHash).toBeUndefined();
      expect(res.body.data.password).toBeUndefined();
      expect(res.body.data.refreshToken).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash/);
    }
  });

  it("returns 400 for malformed ids instead of a database error", async () => {
    const { token: donorToken } = await createDonor({
      email: "bad-uuid@example.com",
    });
    const { token: hospitalToken } = await createHospital({
      email: "bad-uuid-hosp@example.com",
    });

    await request(app)
      .patch("/api/v1/notifications/not-a-uuid/read")
      .set(authHeader(donorToken))
      .expect(400);

    await request(app)
      .get("/api/v1/blood-transfers/not-a-uuid")
      .set(authHeader(hospitalToken))
      .expect(400);
  });
});
