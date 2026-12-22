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

describe("Business invariants (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("keeps one active appointment per donor under concurrent bookings", async () => {
    const { hospital } = await createHospital({ email: "inv-appt-hosp@example.com" });
    const { user, token } = await createDonor({ email: "inv-appt-donor@example.com" });

    const [first, second] = await Promise.all([
      request(app)
        .post("/api/v1/appointments")
        .set(authHeader(token))
        .send({
          hospitalId: hospital.id,
          appointmentDate: futureDate(),
          appointmentTime: "09:00",
        }),
      request(app)
        .post("/api/v1/appointments")
        .set(authHeader(token))
        .send({
          hospitalId: hospital.id,
          appointmentDate: futureDate(),
          appointmentTime: "14:00",
        }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const active = await testDb.appointment.count({
      where: { userId: user.id, status: { in: ["BOOKED", "CONFIRMED"] } },
    });
    expect(active).toBe(1);
  });

  it("does not allow campaign capacity below the current registrations", async () => {
    const { token: hospitalToken } = await createHospital({
      email: "inv-camp-hosp@example.com",
    });
    const { token: donorA } = await createDonor({ email: "inv-camp-a@example.com" });
    const { token: donorB } = await createDonor({ email: "inv-camp-b@example.com" });

    const created = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(hospitalToken))
      .send({
        campName: "Invariant Campaign",
        description: "A campaign used to test the capacity invariant.",
        address: "123 Invariant Street",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 5,
      })
      .expect(201);
    const campaignId = created.body.data.campaign.id;

    await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorA))
      .expect(200);
    await request(app)
      .post(`/api/v1/campaigns/${campaignId}/register`)
      .set(authHeader(donorB))
      .expect(200);

    await request(app)
      .patch(`/api/v1/campaigns/${campaignId}`)
      .set(authHeader(hospitalToken))
      .send({ targetDonors: 1 })
      .expect(400);

    const campaign = await testDb.campaign.findUnique({ where: { id: campaignId } });
    expect(campaign.targetDonors).toBe(5);

    // A target equal to the current registrations is allowed.
    await request(app)
      .patch(`/api/v1/campaigns/${campaignId}`)
      .set(authHeader(hospitalToken))
      .send({ targetDonors: 2 })
      .expect(200);
  });

  it("writes consistent records for one appointment donation", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "inv-don-hosp@example.com",
    });
    const { user, token: donorToken } = await createDonor({
      email: "inv-don-donor@example.com",
    });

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

    const donationDate = futureDate(1);
    const donationRes = await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .send({
        donationDate,
        bloodGroup: "O+",
        volume: 450,
        status: "COMPLETED",
      })
      .expect(201);

    const donation = await testDb.donation.findUnique({
      where: { id: donationRes.body.data.donation.id },
    });
    expect(donation.appointmentId).toBe(appointmentId);
    expect(donation.userId).toBe(user.id);
    expect(donation.hospitalId).toBe(hospital.id);

    const units = await testDb.bloodUnit.findMany({
      where: { donationId: donation.id },
    });
    expect(units).toHaveLength(1);
    expect(units[0].hospitalId).toBe(hospital.id);
    expect(units[0].bloodGroup).toBe("O+");
    expect(units[0].volume).toBe(450);
    expect(units[0].currentStatus).toBe("AVAILABLE");

    const appointment = await testDb.appointment.findUnique({
      where: { id: appointmentId },
    });
    expect(appointment.status).toBe("COMPLETED");

    // A second donation for the same appointment creates no extra records.
    await request(app)
      .post(`/api/v1/donations/appointments/${appointmentId}`)
      .set(authHeader(hospitalToken))
      .send({
        donationDate,
        bloodGroup: "O+",
        volume: 450,
        status: "COMPLETED",
      })
      .expect(404);

    const allDonations = await testDb.donation.count({ where: { appointmentId } });
    const allUnits = await testDb.bloodUnit.count({
      where: { donationId: donation.id },
    });
    expect(allDonations).toBe(1);
    expect(allUnits).toBe(1);
  });

  it("stops a hospital from modifying another hospital's campaign", async () => {
    const { token: ownerToken } = await createHospital({
      email: "inv-auth-owner@example.com",
    });
    const { token: otherToken } = await createHospital({
      email: "inv-auth-other@example.com",
    });

    const created = await request(app)
      .post("/api/v1/campaigns")
      .set(authHeader(ownerToken))
      .send({
        campName: "Owned Campaign",
        description: "A campaign used to test hospital ownership.",
        address: "456 Owned Street",
        campaignDate: futureDate(),
        startTime: "09:00",
        endTime: "15:00",
        targetDonors: 10,
      })
      .expect(201);
    const campaignId = created.body.data.campaign.id;

    await request(app)
      .patch(`/api/v1/campaigns/${campaignId}`)
      .set(authHeader(otherToken))
      .send({ campName: "Hijacked Campaign" })
      .expect(403);

    const campaign = await testDb.campaign.findUnique({ where: { id: campaignId } });
    expect(campaign.campName).toBe("Owned Campaign");
  });
});
