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

  it("creation via API is currently broken (known bug)", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-create-bug@example.com" });

    // createBloodTransferService reads non-existent BloodRequest fields
    // (approvedByHospitalId, sourceHospital, unitsRequested) and requires
    // status === "APPROVED", which does not exist. Expect a server error.
    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({
        bloodGroup: "O+",
        unitsRequired: 1,
        priority: "LOW",
        reason: "Some detailed reason text here",
      })
      .expect(201);

    const listRes = await request(app)
      .get("/api/v1/blood-requests/my")
      .set(authHeader(token))
      .expect(200);
    const [bloodRequestItem] = listRes.body.data;

    await request(app)
      .post(`/api/v1/blood-transfers/${bloodRequestItem.id}`)
      .set(authHeader(token))
      .expect(500);
  });
});
