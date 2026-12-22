import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

const futureDate = (days = 30) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const today = () => new Date().toISOString().slice(0, 10);

async function seedUnits(hospitalId, bloodGroup, count) {
  const donor = await testDb.user.create({
    data: {
      name: "E2E Seed Donor",
      email: `e2e-seed-${hospitalId}-${Date.now()}@cruor.test`,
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

async function registerAndLoginDonor(email) {
  const phoneNo = `9${Math.floor(100000000 + Math.random() * 900000000)}`;

  await request(app)
    .post("/api/v1/auth/register")
    .send({
      name: "E2E Donor",
      email,
      password: "Str0ng!Pass",
      gender: "male",
      dateOfBirth: "1995-01-01",
      bloodGroup: "O+",
      phoneNo,
    })
    .expect(201);

  const login = await request(app)
    .post("/api/v1/auth/login")
    .send({ email, password: "Str0ng!Pass" })
    .expect(200);

  return { token: login.body.data.accessToken, user: login.body.data.user };
}

describe("End-to-end workflows (integration API)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("donor registers, logs in, books, donates, and inventory updates", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "e2e-hosp-appt@example.com",
    });
    const { token: donorToken, user } = await registerAndLoginDonor(
      "e2e-donor-appt@example.com",
    );

    const booked = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({
        hospitalId: hospital.id,
        appointmentDate: futureDate(),
        appointmentTime: "10:00",
      })
      .expect(201);
    const appointmentId = booked.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);

    await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .send({
        donationDate: today(),
        bloodGroup: "O+",
        volume: 450,
        status: "COMPLETED",
      })
      .expect(201);

    const history = await request(app)
      .get("/api/v1/donations/my")
      .set(authHeader(donorToken))
      .expect(200);
    expect(history.body.data.totalDonation).toBe(1);

    const inventory = await request(app)
      .get("/api/v1/blood-units/inventory")
      .set(authHeader(hospitalToken))
      .expect(200);

    expect(inventory.body.data.inventoryData[0]._count.id).toBe(1);
    expect(inventory.body.data.units).toHaveLength(1);
    expect(inventory.body.data.units[0].currentStatus).toBe("AVAILABLE");
    expect(inventory.body.data.units[0].donor.name).toBe(user.name);
  });

  it("donor registers for a campaign, donates, and stock updates", async () => {
    const { token: hospitalToken } = await createHospital({
      email: "e2e-hosp-camp@example.com",
    });
    const { token: donorToken } = await registerAndLoginDonor(
      "e2e-donor-camp@example.com",
    );

    const campaign = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(hospitalToken))
      .send({
        campName: "E2E Community Drive",
        description: "A campaign used for the end-to-end workflow test.",
        address: "123 E2E Street",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 5,
      })
      .expect(201);
    const campaignId = campaign.body.data.campaign.id;

    await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorToken))
      .expect(200);

    const registrations = await request(app)
      .get(`/api/v1/campaigns/${campaignId}/registrations`)
      .set(authHeader(hospitalToken))
      .expect(200);

    const registration = registrations.body.data.allRegistrations[0];
    expect(registration).toBeDefined();

    await request(app)
      .post(`/api/v1/donations/campaigns/${registration.id}`)
      .set(authHeader(hospitalToken))
      .send({
        donationDate: today(),
        bloodGroup: "O+",
        volume: 450,
        status: "COMPLETED",
      })
      .expect(201);

    const inventory = await request(app)
      .get("/api/v1/blood-units/inventory")
      .set(authHeader(hospitalToken))
      .expect(200);
    expect(inventory.body.data.inventoryData[0]._count.id).toBe(1);

    const stored = await testDb.campaignRegistration.findUnique({
      where: { id: registration.id },
    });
    expect(stored.status).toBe("COMPLETED");
  });

  it("runs the request → offer → transfer workflow end to end", async () => {
    const { hospital: destination, token: destinationToken } =
      await createHospital({ email: "e2e-hosp-dest@example.com" });
    const { hospital: source, token: sourceToken } = await createHospital({
      email: "e2e-hosp-source@example.com",
    });
    await seedUnits(source.id, "O+", 1);

    const createdRequest = await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(destinationToken))
      .send({
        bloodGroup: "O+",
        unitsRequired: 1,
        priority: "HIGH",
        reason: "Emergency units for the end-to-end workflow",
      })
      .expect(201);
    const requestId = createdRequest.body.data.bloodRequestData.id;

    await request(app)
      .post(`/api/v1/blood-requests/${requestId}/accept`)
      .set(authHeader(sourceToken))
      .expect(200);

    const offers = await request(app)
      .get("/api/v1/blood-requests/offers/incoming")
      .set(authHeader(destinationToken))
      .expect(200);
    expect(offers.body.data).toHaveLength(1);

    const offerId = offers.body.data[0].id;

    const selection = await request(app)
      .post(`/api/v1/blood-requests/${requestId}/select-offer/${offerId}`)
      .set(authHeader(destinationToken))
      .expect(200);
    const transferId = selection.body.data.transfer.id;

    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "DISPATCHED" })
      .expect(200);

    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/status`)
      .set(authHeader(destinationToken))
      .send({ status: "RECEIVED" })
      .expect(200);

    await request(app)
      .patch(`/api/v1/blood-transfers/${transferId}/status`)
      .set(authHeader(sourceToken))
      .send({ status: "COMPLETED" })
      .expect(200);

    const requestRow = await testDb.bloodRequest.findUnique({
      where: { id: requestId },
    });
    expect(requestRow.status).toBe("FULFILLED");

    const sourceUnits = await testDb.bloodUnit.count({
      where: { hospitalId: source.id },
    });
    const destinationUnits = await testDb.bloodUnit.findMany({
      where: { hospitalId: destination.id, currentStatus: "AVAILABLE" },
    });

    expect(sourceUnits).toBe(0);
    expect(destinationUnits).toHaveLength(1);
  });
});
