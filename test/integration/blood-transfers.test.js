import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

describe("Blood transfers (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  async function seedTransfer(sourceId, destinationId, status = "PENDING") {
    const request = await testDb.bloodRequest.create({
      data: {
        requestingHospitalId: destinationId,
        bloodGroup: "O+",
        unitsRequired: 2,
        priority: "HIGH",
        reason: "Seed reason text here",
        status: "OPEN",
      },
    });
    return await testDb.bloodTransfer.create({
      data: {
        requestId: request.id,
        sourceHospitalId: sourceId,
        destinationHospitalId: destinationId,
        unitsTransferred: 2,
        status,
        createdAt: new Date(),
      },
    });
  }

  it("advances a transfer through its allowed lifecycle", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "hosp-dest@example.com",
    });

    const transfer = await seedTransfer(source.id, dest.id, "PENDING");

    // PENDING → DISPATCHED
    const d1 = await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "DISPATCHED" })
      .expect(200);
    expect(d1.body.data.status).toBe("DISPATCHED");

    // DISPATCHED → RECEIVED (destination hospital)
    const d2 = await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(destToken))
      .send({ status: "RECEIVED" })
      .expect(200);
    expect(d2.body.data.status).toBe("RECEIVED");

    // RECEIVED → COMPLETED (source hospital)
    const d3 = await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "COMPLETED" })
      .expect(200);
    expect(d3.body.data.status).toBe("COMPLETED");

    // Persisted
    const persisted = await testDb.bloodTransfer.findUnique({ where: { id: transfer.id } });
    expect(persisted.completedAt).not.toBeNull();
  });

  it("rejects an invalid transfer status transition", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-bad-src@example.com",
    });
    const { hospital: dest } = await createHospital({ email: "hosp-bad-dest@example.com" });

    const transfer = await seedTransfer(source.id, dest.id, "PENDING");

    // PENDING → COMPLETED skips DISPATCHED/RECEIVED
    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "COMPLETED" })
      .expect(400);
  });

  it("rejects a transition from a terminal state", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-term-src@example.com",
    });
    const { hospital: dest } = await createHospital({ email: "hosp-term-dest@example.com" });

    const transfer = await seedTransfer(source.id, dest.id, "COMPLETED");

    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "DISPATCHED" })
      .expect(400);
  });

  it("rejects access to a transfer by an unrelated hospital", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-unrel-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "hosp-unrel-dest@example.com",
    });
    const { token: attackerToken } = await createHospital({
      email: "hosp-attacker@example.com",
    });

    const transfer = await seedTransfer(source.id, dest.id, "PENDING");

    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(attackerToken))
      .send({ status: "DISPATCHED" })
      .expect(404);
  });

  it("lists sent transfers for the source hospital", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-sent-src@example.com",
    });
    const { hospital: dest } = await createHospital({ email: "hosp-sent-dest@example.com" });

    await seedTransfer(source.id, dest.id, "PENDING");
    await seedTransfer(source.id, dest.id, "PENDING");

    const res = await request(app)
      .get("/api/v1/blood-transfers/sent")
      .set(authHeader(sourceToken))
      .expect(200);

    expect(res.body.status).toBe("success");
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
  });

  async function seedAvailableUnits(hospitalId, bloodGroup, count) {
    const donor = await testDb.user.create({
      data: {
        name: "Transfer Seed Donor",
        email: `transfer-seed-${hospitalId}-${Date.now()}@cruor.test`,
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
    for (let i = 0; i < count; i++) {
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
      });
    }
  }

  async function createRequestWithOffer(requesterToken, responderToken, units = 1) {
    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(requesterToken))
      .send({
        bloodGroup: "O+",
        unitsRequired: units,
        priority: "HIGH",
        reason: "Emergency units for the transfer test",
      })
      .expect(201);
    const requestId = created.body.data.bloodRequestData.id;

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(200);

    return requestId;
  }

  it("initiates a transfer from an accepted offer", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-init-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "hosp-init-dest@example.com",
    });
    await seedAvailableUnits(source.id, "O+", 1);

    const requestId = await createRequestWithOffer(destToken, sourceToken);

    // Another hospital cannot start the transfer.
    await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(sourceToken))
      .send({ requestId })
      .expect(403);

    const res = await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .send({ requestId })
      .expect(201);

    expect(res.body.data.status).toBe("PENDING");
    expect(res.body.data.sourceHospitalId).toBe(source.id);
    expect(res.body.data.destinationHospitalId).toBe(dest.id);

    const requestRow = await testDb.bloodRequest.findUnique({
      where: { id: requestId },
    });
    expect(requestRow.status).toBe("FULFILLED");

    const reserved = await testDb.bloodUnit.count({
      where: { hospitalId: source.id, currentStatus: "RESERVED" },
    });
    expect(reserved).toBe(1);

    // A fulfilled request cannot start a second transfer.
    await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .send({ requestId })
      .expect(400);
  });

  it("rejects a transfer when no accepted offer exists", async () => {
    const { token } = await createHospital({ email: "hosp-nooffer@example.com" });

    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "O+",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Some detailed reason text here",
      })
      .expect(201);

    await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(token))
      .send({ requestId: created.body.data.bloodRequestData.id })
      .expect(400);
  });

  it("moves units to the destination inventory on completion", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-move-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "hosp-move-dest@example.com",
    });
    await seedAvailableUnits(source.id, "O+", 1);

    const requestId = await createRequestWithOffer(destToken, sourceToken);
    const created = await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .send({ requestId })
      .expect(201);
    const transferId = created.body.data.id;

    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "DISPATCHED" })
      .expect(200);
    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/status`)
      .set(authHeader(destToken))
      .send({ status: "RECEIVED" })
      .expect(200);
    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "COMPLETED" })
      .expect(200);

    const sourceUnits = await testDb.bloodUnit.count({
      where: { hospitalId: source.id },
    });
    const destUnits = await testDb.bloodUnit.findMany({
      where: { hospitalId: dest.id },
    });

    expect(sourceUnits).toBe(0);
    expect(destUnits).toHaveLength(1);
    expect(destUnits[0].currentStatus).toBe("AVAILABLE");
  });

  it("releases units and reopens the request when a pending transfer is cancelled", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "hosp-cancel-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "hosp-cancel-dest@example.com",
    });
    await seedAvailableUnits(source.id, "O+", 1);

    const requestId = await createRequestWithOffer(destToken, sourceToken);
    const created = await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .send({ requestId })
      .expect(201);
    const transferId = created.body.data.id;

    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/cancel`)
      .set(authHeader(destToken))
      .expect(200);

    const units = await testDb.bloodUnit.findMany({
      where: { hospitalId: source.id },
    });
    expect(units).toHaveLength(1);
    expect(units[0].currentStatus).toBe("AVAILABLE");

    const requestRow = await testDb.bloodRequest.findUnique({
      where: { id: requestId },
    });
    expect(requestRow.status).toBe("OPEN");

    // Only pending transfers can be cancelled.
    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/cancel`)
      .set(authHeader(destToken))
      .expect(400);
  });
});
