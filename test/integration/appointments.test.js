import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, createHospital, authHeader } from "../helpers/auth.js";

vi.mock("@/db.js", () => ({ default: testDb }));
import app from "@/app.js";

const futureDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
};

describe("Appointments (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  it("books an appointment, lists it, and cancels it", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-appt@example.com",
    });
    const { user, token } = await createDonor({ email: "donor-appt@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(token))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:30" })
      .expect(201);

    expect(bookRes.body.status).toBe("success");
    expect(bookRes.body.data.appointment.status).toBe("BOOKED");
    const appointmentId = bookRes.body.data.appointment.id;

    // List my appointments
    const listRes = await request(app)
      .get("/api/v1/appointments/my")
      .set(authHeader(token))
      .expect(200);
    expect(listRes.body.data.appointments.length).toBeGreaterThanOrEqual(1);

    // Cancel as the donor
    const cancelRes = await request(app)
      .patch(`/api/v1/appointments/${appointmentId}/cancel`)
      .set(authHeader(token))
      .expect(200);
    expect(cancelRes.body.data.appointment.status).toBe("CANCELLED");

    // Verify persisted state
    const persisted = await testDb.appointment.findUnique({ where: { id: appointmentId } });
    expect(persisted.status).toBe("CANCELLED");
  });

  it("prevents a user from having two active appointments", async () => {
    const { hospital } = await createHospital({ email: "hosp-active@example.com" });
    const { user, token } = await createDonor({ email: "donor-active@example.com" });

    const date = futureDate();
    await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(token))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "09:00" })
      .expect(201);

    const res = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(token))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "11:00" })
      .expect(409);

    expect(res.body.status).toBe("fail");
  });

  it("rejects a conflicting slot for the same hospital/date/time", async () => {
    const { hospital } = await createHospital({ email: "hosp-slot@example.com" });
    const { token: donorA } = await createDonor({ email: "slot-a@example.com" });
    const { token: donorB } = await createDonor({ email: "slot-b@example.com" });

    const date = futureDate();
    await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorA))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "12:00" })
      .expect(201);

    await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorB))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "12:00" })
      .expect(409);
  });

  it("rejects an appointment in the past", async () => {
    const { hospital } = await createHospital({ email: "hosp-past@example.com" });
    const { token } = await createDonor({ email: "donor-past@example.com" });

    const d = new Date();
    d.setDate(d.getDate() - 1);
    await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(token))
      .send({
        hospitalId: hospital.id,
        appointmentDate: d.toISOString().slice(0, 10),
        appointmentTime: "10:00",
      })
      .expect(400);
  });

  it("hospital confirms and completes an appointment it owns", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-own@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-own@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const id = bookRes.body.data.appointment.id;

    const confirmRes = await request(app)
      .patch(`/api/v1/appointments/${id}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);
    expect(confirmRes.body.data.appointment.status).toBe("CONFIRMED");

    const completeRes = await request(app)
      .patch(`/api/v1/appointments/${id}/complete`)
      .set(authHeader(hospitalToken))
      .expect(200);
    expect(completeRes.body.data.appointment.status).toBe("COMPLETED");
  });

  it("rejects hospital confirming another hospital's appointment", async () => {
    const { hospital } = await createHospital({ email: "hosp-victim@example.com" });
    const { hospital: otherHospital, token: otherToken } = await createHospital({
      email: "hosp-attacker@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-victim@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const id = bookRes.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/${id}/confirm`)
      .set(authHeader(otherToken))
      .expect(403);
  });

  it("cannot cancel a completed appointment", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-completed@example.com",
    });
    const { token: donorToken } = await createDonor({ email: "donor-completed@example.com" });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const id = bookRes.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/${id}/confirm`)
      .set(authHeader(hospitalToken))
      .expect(200);
    await request(app)
      .patch(`/api/v1/appointments/${id}/complete`)
      .set(authHeader(hospitalToken))
      .expect(200);

    await request(app)
      .patch(`/api/v1/appointments/${id}/cancel`)
      .set(authHeader(donorToken))
      .expect(400);
  });

  it("hospital cancels an appointment it owns via the hospital route", async () => {
    const { hospital, token: hospitalToken } = await createHospital({
      email: "hosp-cancelroute@example.com",
    });
    const { token: donorToken } = await createDonor({
      email: "donor-cancelroute@example.com",
    });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const id = bookRes.body.data.appointment.id;

    const cancelRes = await request(app)
      .patch(`/api/v1/appointments/hospital-my/${id}/cancel`)
      .set(authHeader(hospitalToken))
      .expect(200);
    expect(cancelRes.body.data.appointment.status).toBe("CANCELLED");
  });

  it("hospital cannot cancel another hospital's appointment", async () => {
    const { hospital } = await createHospital({
      email: "hosp-cancelvictim@example.com",
    });
    const { hospital: otherHospital, token: otherToken } = await createHospital({
      email: "hosp-cancelattacker@example.com",
    });
    const { token: donorToken } = await createDonor({
      email: "donor-cancelvictim@example.com",
    });

    const date = futureDate();
    const bookRes = await request(app)
      .post("/api/v1/appointments")
      .set(authHeader(donorToken))
      .send({ hospitalId: hospital.id, appointmentDate: date, appointmentTime: "10:00" })
      .expect(201);
    const id = bookRes.body.data.appointment.id;

    await request(app)
      .patch(`/api/v1/appointments/hospital-my/${id}/cancel`)
      .set(authHeader(otherToken))
      .expect(403);
  });
});
