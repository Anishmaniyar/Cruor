import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

const futureDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 20);
  return d.toISOString().slice(0, 10);
};

describe("Donations (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("records a donation via an appointment and creates a blood unit", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-don@example.com",
    });
    const { user, token: donorToken } = await createDonor({
      email: "donor-don@example.com",
      bloodGroup: "O+",
    });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const appointmentId = bookRes.body.data.appointment.id;

    // Hospital confirms the appointment before a donation can be recorded.
    await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);

    const donationDate = futureDate();
    const res = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .send({
        donationDate,
        bloodGroup: "O+",
        volume: 450,
        status: "COMPLETED",
      })
      .expect(201);

    expect(res.body.status).toBe("success");
    expect(res.body.data.donation.bloodGroup).toBe("O+");
    expect(res.body.data.donation.volume).toBe(450);

    // A blood unit was created with +42 day expiry
    const units = await testDb.bloodUnit.findMany({ where: { donationId: res.body.data.donation.id } });
    expect(units.length).toBe(1);
    expect(units[0].currentStatus).toBe("AVAILABLE");
    expect(units[0].bloodGroup).toBe("O+");
    expect(units[0].componentType).toBe("WHOLE_BLOOD");

    const expectedExpiry = new Date(donationDate);
    expectedExpiry.setDate(expectedExpiry.getDate() + 42);
    expect(new Date(units[0].expirationDate).getTime()).toBe(expectedExpiry.getTime());

    // Appointment marked completed
    const appt = await testDb.appointment.findUnique({ where: { id: appointmentId } });
    expect(appt.status).toBe("COMPLETED");
  });

  it("prevents a duplicate donation for the same appointment", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-dup@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-dup@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const appointmentId = bookRes.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);

    await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .send({ donationDate: futureDate(), bloodGroup: "O+", volume: 450, status: "COMPLETED" })
      .expect(201);

    const dupRes = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .send({ donationDate: futureDate(), bloodGroup: "O+", volume: 450, status: "COMPLETED" });

    // The duplicate is rejected (the appointment is now COMPLETED, so the
    // slot-ownership check fails before the duplicate-donation check).
    expect([400, 404, 409]).toContain(dupRes.status);

    // Exactly one donation exists for the appointment.
    const count = await testDb.donation.count({ where: { appointmentId } });
    expect(count).toBe(1);
  });

  it("records a donation via a campaign registration", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-campdon@example.com",
    });
    const { user, token: donorToken } = await createDonor({
      email: "donor-campdon@example.com",
      bloodGroup: "A+",
    });

    const campRes = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(hospitalToken))
      .send({
        campName: "Donation Camp",
        description: "A campaign used to record a campaign-based donation.",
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
    const registrationId = regRes.body.data.id;

    const res = await request(app)
      .post(`/api/v1/donations/campaigns/${registrationId}`)
      .set(authHeader(hospitalToken))
      .send({ donationDate: futureDate(), bloodGroup: "A+", volume: 450, status: "COMPLETED" })
      .expect(201);

    expect(res.body.status).toBe("success");

    // Registration marked COMPLETED
    const reg = await testDb.campaignRegistration.findUnique({ where: { id: registrationId } });
    expect(reg.status).toBe("COMPLETED");
  });

  it("lists a donor's donations", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-list@example.com",
    });
    const { user, token: donorToken } = await createDonor({ email: "donor-list@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);

    await request(app)
      .patch(`/api/v1/appointments/${bookRes.body.data.appointment.id}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);

    await request(app)
      .post(`/api/v1/donations/appointments/${bookRes.body.data.appointment.id}`)
      .set(authHeader(hospitalToken))
      .send({ donationDate: futureDate(), bloodGroup: "O+", volume: 450, status: "COMPLETED" })
      .expect(201);

    const res = await request(app)
      .get("/api/v1/donations/my")
      .set(authHeader(donorToken))
      .expect(200);

    expect(res.body.data.totalDonation).toBeGreaterThanOrEqual(1);
  });

  it("replays an idempotent donation request from cache", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-idemdon@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-idemdon@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const appointmentId = bookRes.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);

    const body = { donationDate: futureDate(), bloodGroup: "O+", volume: 450, status: "COMPLETED" };

    const first = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .set("Idempotency-Key", "donation-replay-key")
      .send(body)
      .expect(201);

    const replay = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .set("Idempotency-Key", "donation-replay-key")
      .send(body)
      .expect(200);

    expect(replay.body.data.cached).toBe(true);
    expect(replay.body.data.donation.id).toBe(first.body.data.donation.id);
  });

  it("updates donor donation history after a donation", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-hist@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-hist@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const appointmentId = bookRes.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);

    await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .send({ donationDate: futureDate(), bloodGroup: "O+", volume: 450, status: "COMPLETED" })
      .expect(201);

    const res = await request(app)
      .get("/api/v1/donations/my")
      .set(authHeader(donorToken))
      .expect(200);

    expect(res.body.data.totalDonation).toBeGreaterThanOrEqual(1);
  });
});
