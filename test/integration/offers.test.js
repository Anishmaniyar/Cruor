import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

async function seedUnits(hospitalId, bloodGroup, count) {
  const donor = await testDb.user.create({
    data: {
      name: "Offer Seed Donor",
      email: `offer-seed-${hospitalId}-${Date.now()}@cruor.test`,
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

async function createRequest(token) {
  const res = await request(app)
    .post("/api/v1/blood-requests")
    .set(authHeader(token))
    .send({
      bloodGroup: "O+",
      unitsRequired: 1,
      priority: "HIGH",
      reason: "Emergency unit needed for surgery",
    })
    .expect(201);
  return res.body.data.bloodRequestData.id;
}

describe("Blood request offers (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("lists incoming and outgoing offers", async () => {
    const { token: requesterToken } = await createHospital({
      email: "offer-req-list@example.com",
    });
    const { hospital: responder, token: responderToken } = await createHospital({
      email: "offer-res-list@example.com",
    });
    await seedUnits(responder.id, "O+", 1);

    const requestId = await createRequest(requesterToken);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(200);

    const incoming = await request(app)
      .get("/api/v1/blood-requests/offers/incoming")
      .set(authHeader(requesterToken))
      .expect(200);

    expect(incoming.body.data).toHaveLength(1);
    expect(incoming.body.data[0].bloodRequestId).toBe(requestId);
    expect(incoming.body.data[0].status).toBe("ACCEPTED");

    const outgoing = await request(app)
      .get("/api/v1/blood-requests/offers/outgoing")
      .set(authHeader(responderToken))
      .expect(200);

    expect(outgoing.body.data).toHaveLength(1);
    expect(outgoing.body.data[0].bloodRequestId).toBe(requestId);
  });

  it("prevents duplicate offers from the same hospital", async () => {
    const { token: requesterToken } = await createHospital({
      email: "offer-req-dup@example.com",
    });
    const { hospital: responder, token: responderToken } = await createHospital({
      email: "offer-res-dup@example.com",
    });
    await seedUnits(responder.id, "O+", 2);

    const requestId = await createRequest(requesterToken);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(200);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(409);
  });

  it("accepts an offer and updates request and inventory states", async () => {
    const { hospital: requester, token: requesterToken } = await createHospital({
      email: "offer-req-accept@example.com",
    });
    const { hospital: responder, token: responderToken } = await createHospital({
      email: "offer-res-accept@example.com",
    });
    await seedUnits(responder.id, "O+", 2);

    const requestId = await createRequest(requesterToken);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(200);

    const incoming = await request(app)
      .get("/api/v1/blood-requests/offers/incoming")
      .set(authHeader(requesterToken))
      .expect(200);
    const offerId = incoming.body.data[0].id;

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/select-offer/${offerId}`)
      .set(authHeader(requesterToken))
      .expect(200);

    const requestRow = await testDb.bloodRequest.findUnique({
      where: { id: requestId },
    });
    expect(requestRow.status).toBe("FULFILLED");

    const reserved = await testDb.bloodUnit.count({
      where: { hospitalId: responder.id, currentStatus: "RESERVED" },
    });
    expect(reserved).toBe(1);

    const transfer = await testDb.bloodTransfer.findFirst({
      where: {
        sourceHospitalId: responder.id,
        destinationHospitalId: requester.id,
      },
    });
    expect(transfer).not.toBeNull();
  });

  it("rejects an incoming offer and fails the request when none remain", async () => {
    const { token: requesterToken } = await createHospital({
      email: "offer-req-reject@example.com",
    });
    const { hospital: responder, token: responderToken } = await createHospital({
      email: "offer-res-reject@example.com",
    });
    await seedUnits(responder.id, "O+", 1);

    const requestId = await createRequest(requesterToken);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(200);

    const incoming = await request(app)
      .get("/api/v1/blood-requests/offers/incoming")
      .set(authHeader(requesterToken))
      .expect(200);
    const offerId = incoming.body.data[0].id;

    const rejected = await request(app)
      .patch(`/api/v1/blood-requests/${requestId}/offers/${offerId}/reject`)
      .set(authHeader(requesterToken))
      .expect(200);
    expect(rejected.body.data.status).toBe("REJECTED");

    const requestRow = await testDb.bloodRequest.findUnique({
      where: { id: requestId },
    });
    expect(requestRow.status).toBe("FAILED");

    // The same offer cannot be rejected twice.
    await request(app)
      .patch(`/api/v1/blood-requests/${requestId}/offers/${offerId}/reject`)
      .set(authHeader(requesterToken))
      .expect(400);
  });

  it("prevents accepting an offer that is no longer valid", async () => {
    const { token: requesterToken } = await createHospital({
      email: "offer-req-stale@example.com",
    });
    const { hospital: responder, token: responderToken } = await createHospital({
      email: "offer-res-stale@example.com",
    });
    await seedUnits(responder.id, "O+", 1);

    const requestId = await createRequest(requesterToken);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(200);

    const incoming = await request(app)
      .get("/api/v1/blood-requests/offers/incoming")
      .set(authHeader(requesterToken))
      .expect(200);
    const offerId = incoming.body.data[0].id;

    await request(app)
      .patch(`/api/v1/blood-requests/${requestId}/cancel`)
      .set(authHeader(requesterToken))
      .expect(200);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/select-offer/${offerId}`)
      .set(authHeader(requesterToken))
      .expect(400);
  });

  it("prevents another hospital from rejecting or selecting an offer", async () => {
    const { token: requesterToken } = await createHospital({
      email: "offer-req-own@example.com",
    });
    const { hospital: responder, token: responderToken } = await createHospital({
      email: "offer-res-own@example.com",
    });
    const { token: otherToken } = await createHospital({
      email: "offer-other-own@example.com",
    });
    await seedUnits(responder.id, "O+", 1);

    const requestId = await createRequest(requesterToken);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(responderToken))
      .expect(200);

    const incoming = await request(app)
      .get("/api/v1/blood-requests/offers/incoming")
      .set(authHeader(requesterToken))
      .expect(200);
    const offerId = incoming.body.data[0].id;

    await request(app)
      .patch(`/api/v1/blood-requests/${requestId}/offers/${offerId}/reject`)
      .set(authHeader(otherToken))
      .expect(403);

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/select-offer/${offerId}`)
      .set(authHeader(otherToken))
      .expect(403);
  });
});
