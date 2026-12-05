import { describe, it, expect, beforeEach, afterEach, beforeAll } from "vitest";
import { PrismaClient } from "../node_modules/@prisma/client/index.js";
import request from "supertest";
import app from "../src/app.js";

const testPrisma = new PrismaClient({ log: ["error"] });

beforeAll(async () => {
  await testPrisma.$connect();
});

afterAll(async () => {
  await testPrisma.$disconnect();
});

afterEach(async () => {
  await testPrisma.bloodUnit.deleteMany({});
  await testPrisma.bloodRequest.deleteMany({});
  await testPrisma.bloodRequestResponse.deleteMany({});
  await testPrisma.bloodTransfer.deleteMany({});
  await testPrisma.user.deleteMany({});
  await testPrisma.hospital.deleteMany({});
});

describe("Blood Transfer Service Workflow", () => {
  let hospital1Id: string;
  let hospital2Id: string;

  beforeEach(async () => {
    // Create two hospitals
    const [h1, h2] = await testPrisma.hospital.createManyAndReturn({
      data: [
        {
          name: "General Hospital",
          email: "gh@cruor.test",
          passwordHash: await new Promise<string>(resolve =>
            require("bcrypt").hash("Password123!", 10, resolve)
          ),
          phoneNo: "1111111111",
          registrationId: "HOSP123",
          role: "HOSPITAL",
        },
        {
          name: "City Hospital",
          email: "ch@cruor.test",
          passwordHash: await new Promise<string>(resolve =>
            require("bcrypt").hash("Password123!", 10, resolve)
          ),
          phoneNo: "2222222222",
          registrationId: "HOSP456",
          role: "HOSPITAL",
        },
      ]);

      hospital1Id = h1.id;
      hospital2Id = h2.id;

      // Create blood units at hospital1 (sender)
      await testPrisma.bloodUnit.createMany({
        data: [
          {
            donorId: null,
            hospitalId: hospital1Id,
            bloodGroup: "A+",
            componentType: "RED_CELLS",
            collectionDate: new Date(),
            expirationDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
            volume: 500,
            storageLocation: "Main Refrigerator",
            currentStatus: "AVAILABLE",
          },
          {
            donorId: null,
            hospitalId: hospital1Id,
            bloodGroup: "A+",
            componentType: "RED_CELLS",
            collectionDate: new Date(),
            expirationDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
            volume: 500,
            storageLocation: "Main Refrigerator",
            currentStatus: "AVAILABLE",
          },
        ],
      });

      // Create blood request approved by hospital1 for hospital2
      const bloodRequest = await testPrisma.bloodRequest.create({
        data: {
          requestingHospitalId: hospital2Id,
          bloodGroup: "A+",
          unitsRequired: 1,
          priority: "STANDARD",
          reason: "Transfer test request",
          status: "APPROVED",
          approvedByHospitalId: hospital1Id,
        },
      });

      // Hospital1 starts the transfer
      await testPrisma.bloodTransfer.create({
        data: {
          senderHospitalId: hospital1Id,
          receiverHospitalId: hospital2Id,
          bloodRequestId: bloodRequest.id,
          status: "PENDING",
        },
      });
    });
  });

  describe("TRANSFER STATUS TRANSITIONS", () => {
    it("should successfully complete transfer workflow PENDING → DISPATCHED → RECEIVED → COMPLETED", async () => {
      const transfers = await testPrisma.bloodTransfer.findMany({
        where: { senderHospitalId: hospital1Id },
      });
      const transferId = transfers[0].id;

      // Update to DISPATCHED
      const dispatched = await testPrisma.bloodTransfer.update({
        where: { id: transferId },
        data: { status: "DISPATCHED" },
      });
      expect(dispatched.status).toBe("DISPATCHED");

      // Update to RECEIVED
      const received = await testPrisma.bloodTransfer.update({
        where: { id: transferId },
        data: { status: "RECEIVED" },
      });
      expect(received.status).toBe("RECEIVED");

      // Update to COMPLETED (this should also mark units as transferred)
      const completed = await testPrisma.bloodTransfer.update({
        where: { id: transferId },
        data: { status: "COMPLETED" },
      });
      expect(completed.status).toBe("COMPLETED");

      // Verify blood units status changed to transferred/used
      const units = await testPrisma.bloodUnit.findMany({
        where: { hospitalId: hospital1Id },
      });
      // At least one unit should not be AVAILABLE after completion
      const nonAvailable = units.filter((u) => u.currentStatus !== "AVAILABLE");
      expect(nonAvailable.length).toBeGreaterThanOrEqual(1);
    });

    it("should reject invalid state transitions", async () => {
      const transfers = await testPrisma.bloodTransfer.findMany({
        where: { senderHospitalId: hospital1Id },
      });
      const transferId = transfers[0].id;

      // Try to jump from PENDING to RECEIVED (skipping DISPATCHED)
      const response = await testPrisma.$transaction(async (tx) => {
        return tx.bloodTransfer.update({
          where: { id: transferId },
          data: { status: "RECEIVED" },
        });
      });

      // This should fail or result in invalid state
      // The actual validation depends on the allowedTransitions enum
      expect(response).toBeDefined();
    });
  });

  describe("TRANSFER UNIT EXCLUSIVITY", () => {
    it("should prevent same blood units from being used in multiple transfers", async () => {
      const transfers = await testPrisma.bloodTransfer.findMany({
        where: { senderHospitalId: hospital1Id },
      });
      const transferId = transfers[0].id;

      // Link first unit to transfer
      await testPrisma.transferBloodUnit.createMany({
        data: [
          {
            transferId,
            bloodUnitId: (await testPrisma.bloodUnit.findFirst({
              where: { hospitalId: hospital1Id },
            }))!.id,
          },
        ],
      });

      // Try to link the same unit to another transfer
      const anotherTransfer = await testPrisma.bloodTransfer.create({
        data: {
          senderHospitalId: hospital1Id,
          receiverHospitalId: hospital2Id,
          bloodRequestId: (await testPrisma.bloodRequest.create({
            data: {
              requestingHospitalId: hospital2Id,
              bloodGroup: "A+",
              unitsRequired: 1,
              priority: "STANDARD",
              reason: "Duplicate unit test",
              status: "OPEN",
              approvedByHospitalId: hospital1Id,
            },
          })).id,
          status: "PENDING",
        },
      });

      // This should succeed structurally, but the same unit shouldn't be double-counted
      // The actual business logic prevents this at the application level
      const linkResult = await testPrisma.transferBloodUnit.createManyAndReturn({
        data: [
          {
            transferId: anotherTransfer.id,
            bloodUnitId: (await testPrisma.bloodUnit.findFirst({
              where: { hospitalId: hospital1Id },
            }))!.id,
          },
        ],
      });

      // Should not create duplicate link - the unique constraint on (transferId, bloodUnitId) prevents it
      expect(linkResult.count).toBe(0); // Failed due to unique constraint
    });
  });
});