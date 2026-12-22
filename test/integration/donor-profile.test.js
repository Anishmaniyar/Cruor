import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

describe("Donor profile APIs (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("returns the current donor profile", async () => {
    const { user, token } = await createDonor({ email: "profile-me@example.com" });

    const res = await request(app)
      .get("/api/v1/users/me")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.status).toBe("success");
    expect(res.body.data.id).toBe(user.id);
    expect(res.body.data.email).toBe("profile-me@example.com");
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  it("updates the current donor profile", async () => {
    const { user, token } = await createDonor({ email: "profile-update@example.com" });

    const res = await request(app)
      .patch("/api/v1/users/me")
      .set(authHeader(token))
      .send({ name: "Updated Name", bloodGroup: "A-" })
      .expect(200);

    expect(res.body.data.name).toBe("Updated Name");
    expect(res.body.data.bloodGroup).toBe("A-");

    const stored = await testDb.user.findUnique({ where: { id: user.id } });
    expect(stored.name).toBe("Updated Name");
    expect(stored.bloodGroup).toBe("A-");
  });

  it("rejects invalid profile input", async () => {
    const { token } = await createDonor({ email: "profile-invalid@example.com" });

    await request(app)
      .patch("/api/v1/users/me")
      .set(authHeader(token))
      .send({ name: "Al" })
      .expect(400);

    await request(app)
      .patch("/api/v1/users/me")
      .set(authHeader(token))
      .send({ bloodGroup: "Z+" })
      .expect(400);
  });

  it("stops a donor from viewing or updating another donor's profile", async () => {
    const { user: owner } = await createDonor({ email: "profile-owner@example.com" });
    const { token: otherToken } = await createDonor({
      email: "profile-other@example.com",
    });

    await request(app)
      .get(`/api/v1/users/${owner.id}`)
      .set(authHeader(otherToken))
      .expect(403);

    await request(app)
      .patch(`/api/v1/users/${owner.id}`)
      .set(authHeader(otherToken))
      .send({ name: "Hijacked" })
      .expect(403);

    const stored = await testDb.user.findUnique({ where: { id: owner.id } });
    expect(stored.name).not.toBe("Hijacked");
  });

  it("returns 401 without a token", async () => {
    await request(app).get("/api/v1/users/me").expect(401);
  });
});
