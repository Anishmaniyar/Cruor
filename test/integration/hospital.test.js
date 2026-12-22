import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

describe("Hospital (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await cleanDb();
  });

  it("updates its own profile including address", async () => {
    const { hospital, token } = await createHospital({
      email: "hosp-profile@example.com",
    });

    const res = await request(app)
      .patch(`/api/v1/hospitals/${hospital.id}`)
      .set(authHeader(token))
      .send({ name: "Updated Hospital", address: "123 Main St" })
      .expect(200);

    expect(res.body.status).toBe("success");
    expect(res.body.data.hospital.name).toBe("Updated Hospital");
    expect(res.body.data.hospital.address).toBe("123 Main St");
    expect(res.body.data.hospital.passwordHash).toBeUndefined();

    const persisted = await testDb.hospital.findUnique({
      where: { id: hospital.id },
    });
    expect(persisted.address).toBe("123 Main St");
    expect(persisted.passwordHash).toBeDefined();
  });

  it("prevents a hospital from updating another hospital's profile", async () => {
    const { hospital: other } = await createHospital({
      email: "hosp-other@example.com",
    });
    const { token } = await createHospital({
      email: "hosp-attacker@example.com",
    });

    await request(app)
      .patch(`/api/v1/hospitals/${other.id}`)
      .set(authHeader(token))
      .send({ name: "Hacked" })
      .expect(403);
  });

  it("does not leak passwordHash from public hospital lookup", async () => {
    const { hospital } = await createHospital({
      email: "hosp-public@example.com",
    });

    const res = await request(app)
      .get(`/api/v1/hospitals/${hospital.id}`)
      .expect(200);

    expect(res.body.data.hospital.passwordHash).toBeUndefined();
  });

  it("returns dashboard stats from database records", async () => {
    const { hospital, token } = await createHospital({
      email: "hosp-dash@example.com",
    });

    const res = await request(app)
      .get("/api/v1/hospital/dashboard")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.status).toBe("success");
    expect(res.body.data.hospital.id).toBe(hospital.id);
    expect(res.body.data.appointments.total).toBe(0);
    expect(res.body.data.inventory.availableUnits).toBe(0);
    expect(res.body.data.notifications).toEqual([]);
  });
});
