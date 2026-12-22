import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createHospital, createDonor, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

async function seedUnits(hospitalId, bloodGroup, count) {
  // BloodUnit.donationId references donations(id) and donorId references users(id).
  const donor = await testDb.user.create({
    data: {
      name: "Seed Donor",
      email: `seed-donor-${hospitalId}-${Date.now()}@cruor.test`,
      phoneNo: `+91${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
      passwordHash: "x",
      role: "USER",
    },
  });
  const donation = await testDb.donation.create({
    data: {
      userId: donor.id,
      hospitalId,
      bloodGroup,
      volume: 450,
      status: "COMPLETED",
      donationDate: new Date(),
    },
  });
  const units = [];
  for (let i = 0; i < count; i++) {
    units.push(
      await testDb.bloodUnit.create({
        data: {
          donationId: donation.id,
          donorId: donor.id,
          hospitalId,
          bloodGroup,
          componentType: "WHOLE_BLOOD",
          collectionDate: new Date(),
          expirationDate: new Date(Date.now() + 86400000 * 40),
          volume: 450,
          storageLocation: "Shelf",
          currentStatus: "AVAILABLE",
        },
      }),
    );
  }
  return units;
}

describe("Blood requests (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("creates a blood request and lists it", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-req@example.com" });

    const res = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "O-",
        unitsRequired: 3,
        priority: "HIGH",
        reason: "Emergency surgery — trauma patient",
      })
      .expect(201);

    expect(res.body.status).toBe("success");
    expect(res.body.data.bloodRequestData.status).toBe("OPEN");

    const listRes = await request(app)
      .get("/api/v1/blood-requests/my")
      .set(authHeader(token))
      .expect(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it("rejects a request when the hospital already has sufficient inventory", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-suff@example.com" });

    // Hospital already has 5 O+ available units
    await seedUnits(hospital.id, "O+", 5);

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "O+",
        unitsRequired: 2,
        priority: "LOW",
        reason: "Routine stock replenishment with enough reason text",
      })
      .expect(400);
  });

  it("rejects a duplicate open request for the same hospital and blood group", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-dupreq@example.com" });

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "A+",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Some detailed reason text here",
      })
      .expect(201);

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "A+",
        unitsRequired: 1,
        priority: "MEDIUM",
        reason: "Another detailed reason text here",
      })
      .expect(409);
  });

  it("allows another hospital to accept an open request", async () => {
    const { hospital: requesting, token: reqToken } = await createHospital({
      email: "hosp-req-a@example.com",
    });
    const { hospital: responding, token: respToken } = await createHospital({
      email: "hosp-req-b@example.com",
    });
    // Responding hospital must have enough units to accept.
    await seedUnits(responding.id, "O-", 5);

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(reqToken))
      .send({
        bloodGroup: "O-",
        unitsRequired: 2,
        priority: "HIGH",
        reason: "Emergency surgery — trauma patient",
      })
      .expect(201);

    const listRes = await request(app)
      .get("/api/v1/blood-requests/available")
      .set(authHeader(respToken))
      .expect(200);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);

    const [bloodRequestItem] = listRes.body.data;
    const acceptRes = await request(app)
      .post(`/api/v1/blood-requests/${bloodRequestItem.id}/accept`)
      .set(authHeader(respToken))
      .expect(200);
    expect(acceptRes.body.data.status).toBe("ACCEPTED");
  });

  it("rejects accepting your own request", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-ownreq@example.com" });

    const res = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "B+",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Some detailed reason text here",
      })
      .expect(201);

    await request(app)
      .post(`/api/v1/blood-requests/${res.body.data.bloodRequestData.id}/accept`)
      .set(authHeader(token))
      .expect(400);
  });

  it("rejects accepting when insufficient units are available", async () => {
    const { hospital: requesting, token: reqToken } = await createHospital({
      email: "hosp-insuff-a@example.com",
    });
    const { hospital: responding, token: respToken } = await createHospital({
      email: "hosp-insuff-b@example.com",
    });
    // Responding hospital has only 1 unit but request needs 2
    await seedUnits(responding.id, "O-", 1);

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(reqToken))
      .send({
        bloodGroup: "O-",
        unitsRequired: 2,
        priority: "HIGH",
        reason: "Some detailed reason text here",
      })
      .expect(201);

    const listRes = await request(app)
      .get("/api/v1/blood-requests/available")
      .set(authHeader(respToken))
      .expect(200);
    const [bloodRequestItem] = listRes.body.data;

    await request(app)
      .post(`/api/v1/blood-requests/${bloodRequestItem.id}/accept`)
      .set(authHeader(respToken))
      .expect(400);
  });

  it("rejects when all responses are rejected (request auto-fails)", async () => {
    const { hospital: requesting, token: reqToken } = await createHospital({
      email: "hosp-fail-a@example.com",
    });
    const { hospital: responding, token: respToken } = await createHospital({
      email: "hosp-fail-b@example.com",
    });
    await seedUnits(responding.id, "O-", 5);

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(reqToken))
      .send({
        bloodGroup: "O-",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Some detailed reason text here",
      })
      .expect(201);

    const listRes = await request(app)
      .get("/api/v1/blood-requests/available")
      .set(authHeader(respToken))
      .expect(200);
    const [bloodRequestItem] = listRes.body.data;

    await request(app)
      .post(`/api/v1/blood-requests/${bloodRequestItem.id}/reject`)
      .set(authHeader(respToken))
      .expect(200);

    const getRes = await request(app)
      .get(`/api/v1/blood-requests/${bloodRequestItem.id}`)
      .set(authHeader(reqToken))
      .expect(200);
    expect(getRes.body.data.status).toBe("FAILED");
  });

  it("allows the requesting hospital to cancel an open request", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-cancelreq@example.com" });

    const res = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "AB+",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Some detailed reason text here",
      })
      .expect(201);
    const id = res.body.data.bloodRequestData.id;

    await request(app)
      .patch(`/api/v1/blood-requests/${id}/cancel`)
      .set(authHeader(token))
      .expect(200);

    const getRes = await request(app)
      .get(`/api/v1/blood-requests/${id}`)
      .set(authHeader(token))
      .expect(200);
    expect(getRes.body.data.status).toBe("CANCELLED");
  });

  it("updates an open request owned by the hospital", async () => {
    const { token } = await createHospital({ email: "hosp-updreq@example.com" });

    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "O+",
        unitsRequired: 2,
        priority: "LOW",
        reason: "Initial reason for the request",
      })
      .expect(201);
    const id = created.body.data.bloodRequestData.id;

    const updated = await request(app)
      .patch(`/api/v1/blood-requests/${id}`)
      .set(authHeader(token))
      .send({
        unitsRequired: 4,
        priority: "CRITICAL",
        reason: "Condition changed, more units needed",
      })
      .expect(200);

    expect(updated.body.data.bloodRequestData.unitsRequired).toBe(4);
    expect(updated.body.data.bloodRequestData.priority).toBe("CRITICAL");
    expect(updated.body.data.bloodRequestData.reason).toBe(
      "Condition changed, more units needed",
    );
  });

  it("rejects updates to another hospital's request", async () => {
    const { token: ownerToken } = await createHospital({
      email: "hosp-updowner@example.com",
    });
    const { token: otherToken } = await createHospital({
      email: "hosp-updother@example.com",
    });

    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(ownerToken))
      .send({
        bloodGroup: "B+",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Reason for the owned request",
      })
      .expect(201);
    const id = created.body.data.bloodRequestData.id;

    await request(app)
      .patch(`/api/v1/blood-requests/${id}`)
      .set(authHeader(otherToken))
      .send({ unitsRequired: 9 })
      .expect(403);

    const getRes = await request(app)
      .get(`/api/v1/blood-requests/${id}`)
      .set(authHeader(ownerToken))
      .expect(200);
    expect(getRes.body.data.unitsRequired).toBe(1);
  });

  it("validates blood group and required quantity on update", async () => {
    const { token } = await createHospital({ email: "hosp-updvalid@example.com" });

    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "A-",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Reason for the validation request",
      })
      .expect(201);
    const id = created.body.data.bloodRequestData.id;

    await request(app)
      .patch(`/api/v1/blood-requests/${id}`)
      .set(authHeader(token))
      .send({ bloodGroup: "Z+" })
      .expect(400);

    await request(app)
      .patch(`/api/v1/blood-requests/${id}`)
      .set(authHeader(token))
      .send({ unitsRequired: 0 })
      .expect(400);

    await request(app)
      .patch(`/api/v1/blood-requests/${id}`)
      .set(authHeader(token))
      .send({})
      .expect(400);
  });

  it("prevents invalid request status transitions", async () => {
    const { token } = await createHospital({ email: "hosp-statusreq@example.com" });
    const { token: otherToken } = await createHospital({
      email: "hosp-statusother@example.com",
    });

    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "O-",
        unitsRequired: 1,
        priority: "MEDIUM",
        reason: "Reason for the status transition test",
      })
      .expect(201);
    const id = created.body.data.bloodRequestData.id;

    await request(app)
      .patch(`/api/v1/blood-requests/${id}/cancel`)
      .set(authHeader(token))
      .expect(200);

    // A cancelled request cannot be cancelled, updated, or accepted again.
    await request(app)
      .patch(`/api/v1/blood-requests/${id}/cancel`)
      .set(authHeader(token))
      .expect(400);

    await request(app)
      .patch(`/api/v1/blood-requests/${id}`)
      .set(authHeader(token))
      .send({ unitsRequired: 2 })
      .expect(400);

    await request(app)
      .post(`/api/v1/blood-requests/${id}/accept`)
      .set(authHeader(otherToken))
      .expect(400);
  });

  it("prevents another hospital from cancelling a request", async () => {
    const { token } = await createHospital({ email: "hosp-cancelowner@example.com" });
    const { token: otherToken } = await createHospital({
      email: "hosp-cancelother@example.com",
    });

    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "AB-",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Reason for the cancel ownership test",
      })
      .expect(201);
    const id = created.body.data.bloodRequestData.id;

    await request(app)
      .patch(`/api/v1/blood-requests/${id}/cancel`)
      .set(authHeader(otherToken))
      .expect(403);
  });
});
