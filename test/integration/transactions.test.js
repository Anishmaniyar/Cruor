import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

const futureDate = (days = 30) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

async function seedUnits(hospitalId, bloodGroup, count) {
  const donor = await testDb.user.create({
    data: {
      name: "Transaction Seed Donor",
      email: `tx-seed-${hospitalId}-${Date.now()}@cruor.test`,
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

describe("Transaction consistency (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("creates only one appointment for a concurrent booking of the same slot", async () => {
    const { hospital } = await createHospital({ email: "tx-appt-hosp@example.com" });
    const { token: tokenA } = await createDonor({ email: "tx-appt-a@example.com" });
    const { token: tokenB } = await createDonor({ email: "tx-appt-b@example.com" });

    const date = futureDate();
    const payload = {
      hospitalId: hospital.id,
      appointmentDate: date,
      appointmentTime: "10:00",
    };

    const [resA, resB] = await Promise.all([
      request(app).post("/api/v1/appointments").set(authHeader(tokenA)).send(payload),
      request(app).post("/api/v1/appointments").set(authHeader(tokenB)).send(payload),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const appointments = await testDb.appointment.count({
      where: {
        hospitalId: hospital.id,
        appointmentDate: new Date(date),
        status: { in: ["BOOKED", "CONFIRMED"] },
      },
    });
    expect(appointments).toBe(1);
  });

  it("enforces campaign capacity under concurrent registration", async () => {
    const { token: hospitalToken } = await createHospital({
      email: "tx-camp-hosp@example.com",
    });
    const { token: donorA } = await createDonor({ email: "tx-camp-a@example.com" });
    const { token: donorB } = await createDonor({ email: "tx-camp-b@example.com" });

    const created = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(hospitalToken))
      .send({
        campName: "Capacity Test Drive",
        description: "A campaign used to test capacity under concurrency.",
        address: "123 Test Street",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 1,
      })
      .expect(201);
    const campaignId = created.body.data.campaign.id;

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/v1/campaigns/${campaignId}/register`)
        .set(authHeader(donorA)),
      request(app)
        .post(`/api/v1/campaigns/${campaignId}/register`)
        .set(authHeader(donorB)),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const registrations = await testDb.campaignRegistration.count({
      where: { campaignId, status: "REGISTERED" },
    });
    expect(registrations).toBe(1);
  });

  it("rolls back a duplicate donation and keeps one donation with one unit", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "tx-don-hosp@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "tx-don-donor@example.com" });

    const booked = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({
        hospitalId: hospital.id,
        appointmentDate: futureDate(),
        appointmentTime: "11:00",
      })
      .expect(201);
    const appointmentId = booked.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);

    const body = {
      donationDate: futureDate(),
      bloodGroup: "O+",
      volume: 450,
      status: "COMPLETED",
    };

    const [first, second] = await Promise.all([
      request(app)
        .post(`/api/v1/donations/appointments/${appointmentId}`)
        .set(authHeader(hospitalToken))
        .send(body),
      request(app)
        .post(`/api/v1/donations/appointments/${appointmentId}`)
        .set(authHeader(hospitalToken))
        .send(body),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const donations = await testDb.donation.findMany({ where: { appointmentId } });
    expect(donations).toHaveLength(1);

    const units = await testDb.bloodUnit.findMany({
      where: { donationId: donations[0].id },
    });
    expect(units).toHaveLength(1);
  });

  it("lets only one hospital reserve the same blood unit", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "tx-unit-src@example.com",
    });
    const { token: tokenA } = await createHospital({ email: "tx-unit-a@example.com" });
    const { token: tokenB } = await createHospital({ email: "tx-unit-b@example.com" });
    await seedUnits(source.id, "O+", 1);

    const createRequest = async (token, reason) => {
      const res = await request(app)
        .post("/api/v1/blood-requests")
        .set(authHeader(token))
        .send({ bloodGroup: "O+", unitsRequired: 1, priority: "HIGH", reason })
        .expect(201);
      return res.body.data.bloodRequestData.id;
    };

    const requestA = await createRequest(tokenA, "Request A needs one unit now");
    const requestB = await createRequest(tokenB, "Request B needs one unit now");

    await request(app)
      .post(`/api/v1/blood-requests/${requestA}/accept`)
      .set(authHeader(sourceToken))
      .expect(200);
    await request(app)
      .post(`/api/v1/blood-requests/${requestB}/accept`)
      .set(authHeader(sourceToken))
      .expect(200);

    const [startA, startB] = await Promise.all([
      request(app)
        .post("/api/v1/blood-transfers")
        .set(authHeader(tokenA))
        .send({ requestId: requestA }),
      request(app)
        .post("/api/v1/blood-transfers")
        .set(authHeader(tokenB))
        .send({ requestId: requestB }),
    ]);

    const statuses = [startA.status, startB.status].sort();
    expect(statuses[0]).toBe(201);
    expect([400, 409]).toContain(statuses[1]);

    // The single unit is reserved once and only one transfer exists.
    const reserved = await testDb.bloodUnit.count({
      where: { hospitalId: source.id, currentStatus: "RESERVED" },
    });
    expect(reserved).toBe(1);

    const transfers = await testDb.bloodTransfer.count({
      where: { sourceHospitalId: source.id },
    });
    expect(transfers).toBe(1);
  });

  it("resolves two conflicting offer selections to one winner", async () => {
    const { token: requesterToken } = await createHospital({
      email: "tx-offer-req@example.com",
    });
    const { hospital: responderA, token: responderAToken } = await createHospital({
      email: "tx-offer-a@example.com",
    });
    const { hospital: responderB, token: responderBToken } = await createHospital({
      email: "tx-offer-b@example.com",
    });
    await seedUnits(responderA.id, "O+", 1);
    await seedUnits(responderB.id, "O+", 1);

    const created = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(requesterToken))
      .send({
        bloodGroup: "O+",
        unitsRequired: 1,
        priority: "HIGH",
        reason: "Emergency units for the offer race test",
      })
      .expect(201);
    const requestId = created.body.data.bloodRequestData.id;

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderAToken))
      .expect(200);
    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderBToken))
      .expect(200);

    const incoming = await request(app)
      .get("/api/v1/blood-requests/offers/incoming")
      .set(authHeader(requesterToken))
      .expect(200);
    expect(incoming.body.data).toHaveLength(2);

    const [offerA, offerB] = incoming.body.data.map((o) => o.id);

    const [selectA, selectB] = await Promise.all([
      request(app)
        .post(`/api/v1/blood-requests/${requestId}/select-offer/${offerA}`)
        .set(authHeader(requesterToken)),
      request(app)
        .post(`/api/v1/blood-requests/${requestId}/select-offer/${offerB}`)
        .set(authHeader(requesterToken)),
    ]);

    const statuses = [selectA.status, selectB.status].sort();
    expect(statuses[0]).toBe(200);
    expect(statuses[1]).toBe(400);

    // Only the winner's unit is reserved, and only one transfer exists.
    const reservedA = await testDb.bloodUnit.count({
      where: { hospitalId: responderA.id, currentStatus: "RESERVED" },
    });
    const reservedB = await testDb.bloodUnit.count({
      where: { hospitalId: responderB.id, currentStatus: "RESERVED" },
    });
    expect(reservedA + reservedB).toBe(1);

    const transfers = await testDb.bloodTransfer.count({ where: { requestId } });
    expect(transfers).toBe(1);

    const requestRow = await testDb.bloodRequest.findUnique({
      where: { id: requestId },
    });
    expect(requestRow.status).toBe("FULFILLED");
  });

  it("creates only one open request for simultaneous duplicate submissions", async () => {
    const { hospital, token } = await createHospital({
      email: "tx-dup-request@example.com",
    });

    const payload = {
      bloodGroup: "AB+",
      unitsRequired: 1,
      priority: "LOW",
      reason: "Duplicate submission concurrency test",
    };

    const [first, second] = await Promise.all([
      request(app).post("/api/v1/blood-requests").set(authHeader(token)).send(payload),
      request(app).post("/api/v1/blood-requests").set(authHeader(token)).send(payload),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const openRequests = await testDb.bloodRequest.count({
      where: {
        requestingHospitalId: hospital.id,
        bloodGroup: "AB+",
        status: "OPEN",
      },
    });
    expect(openRequests).toBe(1);
  });

  it("returns the same transfer when a client retries with an idempotency key", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "tx-retry-src@example.com",
    });
    const { token: destToken } = await createHospital({
      email: "tx-retry-dest@example.com",
    });
    await seedUnits(source.id, "O+", 1);

    const createdRequest = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(destToken))
      .send({
        bloodGroup: "O+",
        unitsRequired: 1,
        priority: "HIGH",
        reason: "Emergency units for the retry test",
      })
      .expect(201);
    const requestId = createdRequest.body.data.bloodRequestData.id;

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(sourceToken))
      .expect(200);

    const first = await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .set("Idempotency-Key", "transfer-retry-key")
      .send({ requestId })
      .expect(201);

    const retry = await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .set("Idempotency-Key", "transfer-retry-key")
      .send({ requestId })
      .expect(200);

    expect(retry.body.data.cached).toBe(true);
    expect(retry.body.data.transfer.id).toBe(first.body.data.id);

    const transfers = await testDb.bloodTransfer.count({
      where: { requestId },
    });
    expect(transfers).toBe(1);
  });

  it("rolls back a failed transfer start and leaves state unchanged", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "tx-rollback-src@example.com",
    });
    const { token: destToken } = await createHospital({
      email: "tx-rollback-dest@example.com",
    });
    await seedUnits(source.id, "O+", 1);

    const createdRequest = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(destToken))
      .send({
        bloodGroup: "O+",
        unitsRequired: 1,
        priority: "HIGH",
        reason: "Emergency units for the rollback test",
      })
      .expect(201);
    const requestId = createdRequest.body.data.bloodRequestData.id;

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(sourceToken))
      .expect(200);

    // The stock disappears before the transfer starts.
    await testDb.bloodUnit.updateMany({
      where: { hospitalId: source.id, currentStatus: "AVAILABLE" },
      data: { currentStatus: "EXPIRED" },
    });

    await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .send({ requestId })
      .expect(400);

    const requestRow = await testDb.bloodRequest.findUnique({
      where: { id: requestId },
    });
    expect(requestRow.status).toBe("OPEN");

    const transfers = await testDb.bloodTransfer.count({ where: { requestId } });
    expect(transfers).toBe(0);

    const offer = await testDb.bloodRequestResponse.findFirst({
      where: { bloodRequestId: requestId },
    });
    expect(offer.status).toBe("ACCEPTED");
  });

  it("completes a transfer only once under concurrent requests", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "tx-transfer-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "tx-transfer-dest@example.com",
    });
    await seedUnits(source.id, "O+", 1);

    const createdRequest = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(destToken))
      .send({
        bloodGroup: "O+",
        unitsRequired: 1,
        priority: "HIGH",
        reason: "Emergency units for the transaction test",
      })
      .expect(201);
    const requestId = createdRequest.body.data.bloodRequestData.id;

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(sourceToken))
      .expect(200);

    const transferRes = await request(app)
      .post("/api/v1/blood-transfers")
      .set(authHeader(destToken))
      .send({ requestId })
      .expect(201);
    const transferId = transferRes.body.data.id;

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

    const [completeA, completeB] = await Promise.all([
      request(app)
        .patch(`/api/v1/blood-transfers/${transferId}/status`)
        .set(authHeader(sourceToken))
        .send({ status: "COMPLETED" }),
      request(app)
        .patch(`/api/v1/blood-transfers/${transferId}/status`)
        .set(authHeader(sourceToken))
        .send({ status: "COMPLETED" }),
    ]);

    const statuses = [completeA.status, completeB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const sourceUnits = await testDb.bloodUnit.count({
      where: { hospitalId: source.id },
    });
    const destUnits = await testDb.bloodUnit.count({
      where: { hospitalId: dest.id },
    });

    expect(sourceUnits).toBe(0);
    expect(destUnits).toBe(1);
  });
});
