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

  async function seedAvailableUnit(
    hospitalId,
    donorId,
    bloodGroup = "O+",
    { status = "AVAILABLE", expirationDate: expiry } = {},
  ) {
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
    const expirationDate = expiry ?? new Date(collectionDate);
    if (!expiry) expirationDate.setDate(expirationDate.getDate() + 42);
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
        currentStatus: status,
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

  it("filters the inventory list by blood group and status", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-filter@example.com" });
    const { user } = await createDonor({ email: "donor-filter@example.com" });

    await seedAvailableUnit(hospital.id, user.id, "O+");
    await seedAvailableUnit(hospital.id, user.id, "A-");
    await seedAvailableUnit(hospital.id, user.id, "A-", { status: "RESERVED" });

    const byGroup = await request(app)
      .get("/api/v1/blood-units/inventory?bloodGroup=A-")
      .set(authHeader(token))
      .expect(200);

    expect(byGroup.body.data.total).toBe(2);
    expect(byGroup.body.data.units).toHaveLength(2);
    expect(byGroup.body.data.units.every((u) => u.bloodGroup === "A-")).toBe(true);

    const byStatus = await request(app)
      .get("/api/v1/blood-units/inventory?status=RESERVED")
      .set(authHeader(token))
      .expect(200);

    expect(byStatus.body.data.total).toBe(1);
    expect(byStatus.body.data.units[0].currentStatus).toBe("RESERVED");
  });

  it("updates inventory counts after a status change", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-count@example.com" });
    const { user } = await createDonor({ email: "donor-count@example.com" });

    const unit = await seedAvailableUnit(hospital.id, user.id, "O+");

    const before = await request(app)
      .get("/api/v1/blood-units/inventory")
      .set(authHeader(token))
      .expect(200);

    expect(before.body.data.inventoryData).toEqual([
      { bloodGroup: "O+", _count: { id: 1 } },
    ]);

    await request(app)
      .patch(`/api/v1/blood-units/${unit.id}/status`)
      .set(authHeader(token))
      .send({ newStatus: "RESERVED" })
      .expect(200);

    const after = await request(app)
      .get("/api/v1/blood-units/inventory")
      .set(authHeader(token))
      .expect(200);

    expect(after.body.data.inventoryData).toEqual([]);
  });

  it("marks overdue available units as expired on inventory read", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-autoexp@example.com" });
    const { user } = await createDonor({ email: "donor-autoexp@example.com" });

    await seedAvailableUnit(hospital.id, user.id, "O+", {
      expirationDate: new Date(Date.now() - 86400000),
    });

    const res = await request(app)
      .get("/api/v1/blood-units/inventory")
      .set(authHeader(token))
      .expect(200);

    expect(res.body.data.inventoryData).toEqual([]);
    expect(res.body.data.units[0].currentStatus).toBe("EXPIRED");
  });

  it("does not allocate expired or unavailable units to blood requests", async () => {
    const { hospital, token } = await createHospital({ email: "hosp-alloc@example.com" });
    const { user } = await createDonor({ email: "donor-alloc@example.com" });

    // Only an expired unit exists, so the hospital may request blood.
    await seedAvailableUnit(hospital.id, user.id, "O+", {
      expirationDate: new Date(Date.now() - 86400000),
    });

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({ bloodGroup: "O+", unitsRequired: 1, priority: "LOW", reason: "Stock below safety level" })
      .expect(201);

    // A fresh available unit counts toward stock and blocks the request.
    const validUnit = await seedAvailableUnit(hospital.id, user.id, "A+");

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({ bloodGroup: "A+", unitsRequired: 1, priority: "LOW", reason: "Stock below safety level" })
      .expect(400);

    // A reserved unit does not count toward available stock either.
    await request(app)
      .patch(`/api/v1/blood-units/${validUnit.id}/status`)
      .set(authHeader(token))
      .send({ newStatus: "RESERVED" })
      .expect(200);

    await request(app)
      .post("/api/v1/blood-requests")
      .set(authHeader(token))
      .send({ bloodGroup: "A+", unitsRequired: 1, priority: "LOW", reason: "Stock below safety level" })
      .expect(201);
  });
});
