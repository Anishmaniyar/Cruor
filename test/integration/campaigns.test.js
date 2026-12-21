import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

const futureDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 10);
  return d.toISOString().slice(0, 10);
};

describe("Campaigns (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("creates a campaign and lists it publicly", async () => {
    const { hospital, token } = await createHospital({
      email: "hosp-camp@example.com",
    });
    const { token: donorToken } = await createDonor({
      email: "donor-camp@example.com",
    });

    const res = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(token))
      .send({
        campName: "Community Blood Drive",
        description: "A community blood donation drive for local donors.",
        address: "123 Main Street, Pune",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 50,
      })
      .expect(201);

    expect(res.body.status).toBe("success");
    expect(res.body.data.campaign.status).toBe("ACTIVE");
    const campaignId = res.body.data.campaign.id;

    const listRes = await request(app)
      .get("/api/v1/campaigns")
      .set(authHeader(donorToken))
      .expect(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

    // Persisted check
    const persisted = await testDb.campaign.findUnique({ where: { id: campaignId } });
    expect(persisted.targetDonors).toBe(50);
  });

  it("rejects a campaign with a past date", async () => {
    const { token } = await createHospital({ email: "hosp-past@example.com" });
    const d = new Date();
    d.setDate(d.getDate() - 1);

    await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(token))
      .send({
        campName: "Past Drive",
        description: "A description with enough length here.",
        address: "Somewhere",
        campaignDate: d.toISOString().slice(0, 10),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 10,
      })
      .expect(400);
  });

  it("rejects end time not after start time", async () => {
    const { token } = await createHospital({ email: "hosp-time@example.com" });

    await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(token))
      .send({
        campName: "Bad Time Drive",
        description: "A description with enough length here.",
        address: "Somewhere",
        campaignDate: futureDate(),
        startTime: "15:00",
        endTime: "09:00",
        targetDonors: 10,
      })
      .expect(400);
  });

  it("rejects target donors of zero or less", async () => {
    const { token } = await createHospital({ email: "hosp-target@example.com" });

    await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(token))
      .send({
        campName: "Bad Target Drive",
        description: "A description with enough length here.",
        address: "Somewhere",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 0,
      })
      .expect(400);
  });

  it("registers a donor for a campaign and prevents duplicate registration", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-reg@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-reg@example.com" });

    const campRes = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(hospitalToken))
      .send({
        campName: "Registration Drive",
        description: "A campaign to test donor registration behaviour.",
        address: "Camp Address",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 10,
      })
      .expect(201);
    const campaignId = campRes.body.data.campaign.id;

    const regRes = await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorToken))
      .expect(200);
    expect(regRes.body.status).toBe("success");

    // Duplicate registration → 409
    await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorToken))
      .expect(409);

    // Persisted
    const count = await testDb.campaignRegistration.count({
      where: { campaignId, status: "REGISTERED" },
    });
    expect(count).toBe(1);
  });

  it("rejects registration when campaign capacity is reached", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-cap@example.com",
    });
    const { token: donorA } = await createDonor({ email: "cap-a@example.com" });
    const { token: donorB } = await createDonor({ email: "cap-b@example.com" });

    const campRes = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(hospitalToken))
      .send({
        campName: "Capacity Drive",
        description: "A campaign with a very small donor target.",
        address: "Camp Address",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 1,
      })
      .expect(201);
    const campaignId = campRes.body.data.campaign.id;

    await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorA))
      .expect(200);

    await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorB))
      .expect(409);
  });

  it("cancels a campaign registration", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-cancel@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-cancel@example.com" });

    const campRes = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(hospitalToken))
      .send({
        campName: "Cancel Drive",
        description: "A campaign used to test registration cancellation.",
        address: "Camp Address",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 10,
      })
      .expect(201);
    const campaignId = campRes.body.data.campaign.id;

    await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorToken))
      .expect(200);

    const cancelRes = await request(app)
      .patch(`/api/v1/campaigns/${campaignId}/cancel-registration`)
      .set(authHeader(donorToken))
      .expect(200);
    expect(cancelRes.body.status).toBe("success");

    const reg = await testDb.campaignRegistration.findFirst({
      where: { campaignId },
    });
    expect(reg.status).toBe("CANCELLED");
  });
});
