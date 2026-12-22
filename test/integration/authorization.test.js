import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import {
  testDb,
  connectTestDb,
  disconnectTestDb,
  cleanDb,
} from "../helpers/testDb.js";
import {
  createDonor,
  createHospital,
  authHeader,
} from "../helpers/auth.js";
import { generateAccessToken } from "@/utils/jwt.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

async function seedUnits(hospitalId, bloodGroup, count) {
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

async function seedRequest(requestingHospitalId, overrides = {}) {
  return await testDb.bloodRequest.create({
    data: {
      requestingHospitalId,
      bloodGroup: overrides.bloodGroup || "O+",
      unitsRequired: overrides.unitsRequired || 2,
      priority: "HIGH",
      reason: "Authorization test reason text",
      status: overrides.status || "OPEN",
    },
  });
}

async function seedResponse(bloodRequestId, respondingHospitalId, status = "ACCEPTED") {
  return await testDb.bloodRequestResponse.create({
    data: { bloodRequestId, respondingHospitalId, status },
  });
}

async function seedTransfer(sourceHospitalId, destinationHospitalId, status = "PENDING") {
  const bloodRequest = await seedRequest(destinationHospitalId);
  return await testDb.bloodTransfer.create({
    data: {
      requestId: bloodRequest.id,
      sourceHospitalId,
      destinationHospitalId,
      unitsTransferred: 2,
      status,
    },
  });
}

async function seedAppointment(userId, hospitalId, status = "CONFIRMED") {
  const appointmentDate = new Date(Date.now() + 86400000 * 3);
  const appointmentTime = new Date(appointmentDate);
  appointmentTime.setUTCHours(10, 0, 0, 0);
  return await testDb.appointment.create({
    data: {
      userId,
      hospitalId,
      appointmentDate,
      appointmentTime,
      status,
    },
  });
}

describe("Authorization ownership (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("rejects selecting an offer on another hospital's request and allows the owner", async () => {
    const { hospital: requester, token: requesterToken } = await createHospital({
      email: "auth-req@example.com",
    });
    const { hospital: responder } = await createHospital({
      email: "auth-resp@example.com",
    });
    const { token: attackerToken } = await createHospital({
      email: "auth-attacker@example.com",
    });

    await seedUnits(responder.id, "O+", 3);
    const bloodRequest = await seedRequest(requester.id);
    const response = await seedResponse(bloodRequest.id, responder.id);

    await request(app)
      .post(`/api/v1/blood-requests/${bloodRequest.id}/select-offer/${response.id}`)
      .set(authHeader(attackerToken))
      .expect(403);

    const res = await request(app)
      .post(`/api/v1/blood-requests/${bloodRequest.id}/select-offer/${response.id}`)
      .set(authHeader(requesterToken))
      .expect(200);

    expect(res.body.data.transfer.destinationHospitalId).toBe(requester.id);
    expect(res.body.data.transfer.sourceHospitalId).toBe(responder.id);
  });

  it("scopes GET /blood-requests/:id private details to the requester and responders", async () => {
    const { hospital: requester, token: requesterToken } = await createHospital({
      email: "auth-detail-req@example.com",
    });
    const { hospital: responderA } = await createHospital({
      email: "auth-detail-a@example.com",
    });
    const { hospital: responderB, token: responderBToken } = await createHospital({
      email: "auth-detail-b@example.com",
    });
    const { token: outsiderToken } = await createHospital({
      email: "auth-detail-out@example.com",
    });

    const bloodRequest = await seedRequest(requester.id);
    const responseA = await seedResponse(bloodRequest.id, responderA.id);
    const responseB = await seedResponse(bloodRequest.id, responderB.id);

    await request(app)
      .get(`/api/v1/blood-requests/${bloodRequest.id}`)
      .set(authHeader(outsiderToken))
      .expect(403);

    const responderView = await request(app)
      .get(`/api/v1/blood-requests/${bloodRequest.id}`)
      .set(authHeader(responderBToken))
      .expect(200);
    expect(responderView.body.data.responses).toHaveLength(1);
    expect(responderView.body.data.responses[0].id).toBe(responseB.id);

    const requesterView = await request(app)
      .get(`/api/v1/blood-requests/${bloodRequest.id}`)
      .set(authHeader(requesterToken))
      .expect(200);
    expect(requesterView.body.data.responses).toHaveLength(2);
    expect(requesterView.body.data.responses.map((r) => r.id)).toEqual(
      expect.arrayContaining([responseA.id, responseB.id]),
    );
  });

  it("rejects non-USER roles on donor-only appointment routes", async () => {
    const { user, token: validToken } = await createDonor({
      email: "auth-role-donor@example.com",
    });
    const { hospital } = await createHospital({
      email: "auth-role-hosp@example.com",
    });
    const appointment = await seedAppointment(user.id, hospital.id);

    const badUser = await testDb.user.update({
      where: { id: user.id },
      data: { role: "ADMIN" },
    });
    const invalidRoleToken = generateAccessToken(badUser);

    await request(app)
      .get("/api/v1/appointments/my")
      .set(authHeader(invalidRoleToken))
      .expect(403);
    await request(app)
      .get(`/api/v1/appointments/${appointment.id}`)
      .set(authHeader(invalidRoleToken))
      .expect(403);
    await request(app)
      .patch(`/api/v1/appointments/${appointment.id}/cancel`)
      .set(authHeader(invalidRoleToken))
      .expect(403);

    await testDb.user.update({
      where: { id: user.id },
      data: { role: "USER" },
    });

    await request(app)
      .get(`/api/v1/appointments/${appointment.id}`)
      .set(authHeader(validToken))
      .expect(200);
  });

  it("rejects a donor accessing or cancelling another donor's appointment", async () => {
    const { user: owner } = await createDonor({ email: "auth-appt-owner@example.com" });
    const { token: otherToken } = await createDonor({
      email: "auth-appt-other@example.com",
    });
    const { hospital } = await createHospital({ email: "auth-appt-hosp@example.com" });
    const appointment = await seedAppointment(owner.id, hospital.id);

    await request(app)
      .get(`/api/v1/appointments/${appointment.id}`)
      .set(authHeader(otherToken))
      .expect(403);
    await request(app)
      .patch(`/api/v1/appointments/${appointment.id}/cancel`)
      .set(authHeader(otherToken))
      .expect(403);
  });

  it("rejects non-HOSPITAL roles on hospital-only routes", async () => {
    const { hospital } = await createHospital({ email: "auth-role-hosp2@example.com" });
    const invalidHospital = await testDb.hospital.update({
      where: { id: hospital.id },
      data: { role: "ADMIN" },
    });
    const token = generateAccessToken(invalidHospital);

    await request(app)
      .get("/api/v1/blood-requests/my")
      .set(authHeader(token))
      .expect(403);
  });

  it("enforces party-specific transfer status transitions", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "auth-xfer-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "auth-xfer-dest@example.com",
    });
    const transfer = await seedTransfer(source.id, dest.id, "PENDING");

    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(destToken))
      .send({ status: "DISPATCHED" })
      .expect(403);
    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "DISPATCHED" })
      .expect(200);

    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "RECEIVED" })
      .expect(403);
    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(destToken))
      .send({ status: "RECEIVED" })
      .expect(200);

    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(destToken))
      .send({ status: "COMPLETED" })
      .expect(403);
    await request(app)
      .patch(`/api/v1/blood-transfers/${transfer.id}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "COMPLETED" })
      .expect(200);
  });

  it("cancels pending transfers for either party and notifies the counterparty", async () => {
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "auth-cancel-src@example.com",
    });
    const { hospital: dest, token: destToken } = await createHospital({
      email: "auth-cancel-dest@example.com",
    });

    const first = await seedTransfer(source.id, dest.id, "PENDING");
    await request(app)
      .patch(`/api/v1/blood-transfers/${first.id}/cancel`)
      .set(authHeader(sourceToken))
      .expect(200);
    const destNotification = await testDb.notification.findFirst({
      where: {
        hospitalId: dest.id,
        type: "BLOOD_TRANSFER_CANCELLED",
      },
    });
    expect(destNotification).not.toBeNull();

    const second = await seedTransfer(source.id, dest.id, "PENDING");
    await request(app)
      .patch(`/api/v1/blood-transfers/${second.id}/cancel`)
      .set(authHeader(destToken))
      .expect(200);
    const sourceNotification = await testDb.notification.findFirst({
      where: {
        hospitalId: source.id,
        type: "BLOOD_TRANSFER_CANCELLED",
      },
    });
    expect(sourceNotification).not.toBeNull();
  });

  it("scopes idempotency keys to the calling hospital", async () => {
    const { hospital: hospitalA, token: tokenA } = await createHospital({
      email: "auth-idem-a@example.com",
    });
    const { hospital: hospitalB, token: tokenB } = await createHospital({
      email: "auth-idem-b@example.com",
    });
    const { user: userA } = await createDonor({ email: "auth-idem-ua@example.com" });
    const { user: userB } = await createDonor({ email: "auth-idem-ub@example.com" });

    const appointmentA = await seedAppointment(userA.id, hospitalA.id);
    const appointmentB = await seedAppointment(userB.id, hospitalB.id);
    const body = {
      donationDate: "2026-12-22",
      bloodGroup: "O+",
      volume: 450,
    };

    const first = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentA.id}`)
      .set(authHeader(tokenA))
      .set("Idempotency-Key", "shared-key")
      .send(body)
      .expect(201);
    expect(first.body.data.donation.hospitalId).toBe(hospitalA.id);

    const replay = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentA.id}`)
      .set(authHeader(tokenA))
      .set("Idempotency-Key", "shared-key")
      .send(body)
      .expect(200);
    expect(replay.body.data.cached).toBe(true);

    const second = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentB.id}`)
      .set(authHeader(tokenB))
      .set("Idempotency-Key", "shared-key")
      .send(body)
      .expect(201);
    expect(second.body.data.donation.hospitalId).toBe(hospitalB.id);
  });

  it("hides inactive and past campaigns from GET /campaigns/:id", async () => {
    const { token } = await createDonor({
      email: "auth-campaign-donor@example.com",
    });
    const { hospital } = await createHospital({
      email: "auth-campaign-hosp@example.com",
    });

    const futureDate = new Date(Date.now() + 86400000 * 5);
    const pastDate = new Date(Date.now() - 86400000 * 5);
    const base = {
      hospitalId: hospital.id,
      campName: "Auth Test Camp",
      description: "Campaign for authorization checks",
      address: "Test Address",
      targetDonors: 10,
    };

    const active = await testDb.campaign.create({
      data: {
        ...base,
        campaignDate: futureDate,
        startTime: new Date(futureDate.getTime() + 3600000 * 9),
        endTime: new Date(futureDate.getTime() + 3600000 * 12),
        status: "ACTIVE",
      },
    });
    const inactive = await testDb.campaign.create({
      data: {
        ...base,
        campName: "Inactive Camp",
        campaignDate: futureDate,
        startTime: new Date(futureDate.getTime() + 3600000 * 9),
        endTime: new Date(futureDate.getTime() + 3600000 * 12),
        status: "CANCELLED",
      },
    });
    const past = await testDb.campaign.create({
      data: {
        ...base,
        campName: "Past Camp",
        campaignDate: pastDate,
        startTime: new Date(pastDate.getTime() + 3600000 * 9),
        endTime: new Date(pastDate.getTime() + 3600000 * 12),
        status: "ACTIVE",
      },
    });

    await request(app)
      .get(`/api/v1/campaigns/${active.id}`)
      .set(authHeader(token))
      .expect(200);
    await request(app)
      .get(`/api/v1/campaigns/${inactive.id}`)
      .set(authHeader(token))
      .expect(404);
    await request(app)
      .get(`/api/v1/campaigns/${past.id}`)
      .set(authHeader(token))
      .expect(404);
  });
});
