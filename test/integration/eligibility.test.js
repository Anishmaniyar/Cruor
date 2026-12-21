import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

describe("Eligibility (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("reports eligible when the donor has never donated", async () => {
    const { user, token } = await createDonor({ email: "elig-new@example.com" });

    const res = await request(app)
      .get("/api/v1/eligibility")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.data.eligible).toBe(true);
    expect(res.body.data.reasons).toEqual([]);
  });

  it("reports ineligible within 90 days of a whole-blood donation", async () => {
    const { user, token } = await createDonor({ email: "elig-recent@example.com" });
    const { hospital } = await createHospital({ email: "hosp-elig-recent@example.com" });

    await testDb.donation.create({
      data: {
        userId: user.id,
        hospitalId: hospital.id,
        bloodGroup: "O+",
        volume: 450,
        status: "COMPLETED",
        donationDate: new Date(Date.now() - 86400000 * 30), // 30 days ago
      },
    });

    const res = await request(app)
      .get("/api/v1/eligibility")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.data.eligible).toBe(false);
    expect(res.body.data.nextEligibleDate).toBeDefined();
    expect(res.body.data.reasons.length).toBeGreaterThan(0);
  });

  it("reports eligible after 90 days since the last whole-blood donation", async () => {
    const { user, token } = await createDonor({ email: "elig-old@example.com" });
    const { hospital } = await createHospital({ email: "hosp-elig-old@example.com" });

    await testDb.donation.create({
      data: {
        userId: user.id,
        hospitalId: hospital.id,
        bloodGroup: "O+",
        volume: 450,
        status: "COMPLETED",
        donationDate: new Date(Date.now() - 86400000 * 100), // 100 days ago
      },
    });

    const res = await request(app)
      .get("/api/v1/eligibility")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.data.eligible).toBe(true);
    expect(res.body.data.reasons).toEqual([]);
  });

  it("accepts a healthy health screening", async () => {
    const { user, token } = await createDonor({ email: "elig-screen@example.com" });

    const res = await request(app)
      .post("/api/v1/eligibility/screening")
      .set(authHeader(token))
      .send({
        hasFever: false,
        takingMedication: false,
        recentTattoo: false,
        recentSurgery: false,
        pregnant: false,
        weight: 65,
        travelHistory: false,
      })
      .expect(200);

    expect(res.body.data.eligible).toBe(true);
    expect(res.body.data.reasons).toEqual([]);
  });

  it("rejects a screening with multiple deferral reasons", async () => {
    const { user, token } = await createDonor({
      email: "elig-screen-bad@example.com",
    });

    // weight must be >= 50 to pass Zod validation; use other deferral reasons.
    const res = await request(app)
      .post("/api/v1/eligibility/screening")
      .set(authHeader(token))
      .send({
        hasFever: true,
        weight: 60,
        pregnant: true,
      })
      .expect(200);

    expect(res.body.data.eligible).toBe(false);
    expect(res.body.data.reasons.length).toBeGreaterThan(1);
  });
});
