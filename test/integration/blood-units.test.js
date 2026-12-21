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

describe("Blood units / inventory (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });
  afterAll(async () => {
    await disconnectTestDb();
  });
  beforeEach(async () => {
    await cleanDb();
  });

  async function seedAvailableUnit(hospitalId, donorId, bloodGroup = "O+") {
    const donation = await testDb.donation.create({
      data: {
        userId: donorId,
        hospitalId,
        bloodGroup,
        volume: 450,
        status: "COMPLETED",
        donationDate: new Date(),
      },
    });
    const collectionDate = new Date();
    const expirationDate = new Date(collectionDate);
    expirationDate.setDate(expirationDate.getDate() + 42);
    return await testDb.bloodUnit.create({
      data: {
        donationId: donation.id,
        donorId,
        hospitalId,
        bloodGroup,
        componentType: "WHOLE_BLOOD",
        collectionDate,
        expirationDate,
        volume: 450,
        storageLocation: "Cold Room A",
        currentStatus: "AVAILABLE",
      },
    });
  }

  it("lists available blood units grouped by blood group", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-inv@example.com" });
    const { user } = await createDonor({ email: "donor-inv@example.com", bloodGroup: "O+" });

    await seedAvailableUnit(hospital.id, user.id, "O+");
    await seedAvailableUnit(hospital.id, user.id, "O+");
    await seedAvailableUnit(hospital.id, user.id, "A-");

    const res = await request(app)
      .get("/api/v1/blood-units/inventory")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.status).toBe("success");
    const byGroup = Object.fromEntries(res.body.data.inventoryData.map((g) => [g.bloodGroup, g._count.id]));
    expect(byGroup["O+"]).toBe(2);
    expect(byGroup["A-"]).toBe(1);
  });

  it("updates blood unit status through allowed transitions", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-trans@example.com" });
    const { user } = await createDonor({ email: "donor-trans@example.com" });

    const unit = await seedAvailableUnit(hospital.id, user.id, "O+");

    // AVAILABLE → RESERVED
    const reserved = await request(app)
      .patch(`/api/v1/blood-units/${unit.id}/status`)
      .set(authHeader(token))
      .send({ newStatus: "RESERVED" })
      .expect(200);
    expect(reserved.body.data.currentStatus).toBe("RESERVED");

    // RESERVED → AVAILABLE
    const back = await request(app)
      .patch(`/api/v1/blood-units/${unit.id}/status`)
      .set(authHeader(token))
      .send({ newStatus: "AVAILABLE" })
      .expect(200);
    expect(back.body.data.currentStatus).toBe("AVAILABLE");
  });

  it("rejects an invalid blood unit status transition", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-badtrans@example.com" });
    const { user } = await createDonor({ email: "donor-badtrans@example.com" });

    const unit = await seedAvailableUnit(hospital.id, user.id, "O+");

    // AVAILABLE → USED is not allowed
    await request(app)
      .patch(`/api/v1/blood-units/${unit.id}/status`)
      .set(authHeader(token))
      .send({ newStatus: "USED" })
      .expect(400);
  });

  it("expires a blood unit only after its expiration date", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-expire@example.com" });
    const { user } = await createDonor({ email: "donor-expire@example.com" });

    const unit = await seedAvailableUnit(hospital.id, user.id, "O+");

    // Cannot expire before expiration date
    await request(app)
      .patch(`/api/v1/blood-units/${unit.id}/expire`)
      .set(authHeader(token))
      .expect(400);

    // Manually set expirationDate to yesterday, then expire succeeds
    await testDb.bloodUnit.update({
      where: { id: unit.id },
      data: { expirationDate: new Date(Date.now() - 86400000) },
    });

    const expired = await request(app)
      .patch(`/api/v1/blood-units/${unit.id}/expire`)
      .set(authHeader(token))
      .expect(200);
    expect(expired.body.data.currentStatus).toBe("EXPIRED");
  });

  it("rejects accessing another hospital's blood unit", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-owner@example.com" });
    const { hospital: other, token: otherToken } = await createHospital({
      email: "hosp-other@example.com",
    });
    const { user } = await createDonor({ email: "donor-other@example.com" });

    const unit = await seedAvailableUnit(hospital.id, user.id, "O+");

    await request(app)
      .get(`/api/v1/blood-units/inventory/${unit.id}`)
      .set(authHeader(otherToken))
      .expect(404);
  });
});
