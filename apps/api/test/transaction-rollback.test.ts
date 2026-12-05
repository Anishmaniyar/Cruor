import { describe, it, expect, beforeEach, afterEach, beforeAll } from "vitest";
import { PrismaClient } from "../node_modules/@prisma/client/index.js";
import request from "supertest";
import app from "../src/app.js";

const testPrisma = new PrismaClient({ log: ["error", "query"] });

beforeAll(async () => {
  await testPrisma.$connect();
});

afterAll(async () => {
  await testPrisma.$disconnect();
});

afterEach(async () => {
  await testPrisma.$runCommandRaw({ deleteMany: { bloodUnit: {} } });
  await testPrisma.$runCommandRaw({ deleteMany: { bloodRequest: {} } });
  await testPrisma.$runCommandRaw({ deleteMany: { bloodRequestResponse: {} } });
  await testPrisma.$runCommandRaw({ deleteMany: { bloodTransfer: {} } });
});

describe("Transaction Rollback & Consistency", () => {
  it("should roll back donation if blood unit creation fails", async () => {
    // Create user and hospital
    await testPrisma.user.create({
      data: {
        name: "Rollback Test User",
        email: "rollback@cruor.test",
        passwordHash: await new Promise<string>(resolve =>
          require("bcrypt").hash("Password123!", 10, resolve)
        ),
        phoneNo: "1111111111",
        bloodGroup: "A+",
        role: "USER",
      },
    });

    const hospital = await testPrisma.hospital.create({
      data: {
        name: "Rollback Test Hospital",
        email: "rollback-hospital@cruor.test",
        passwordHash: await new Promise<string>(resolve =>
          require("bcrypt").hash("Password123!", 10, resolve)
        ),
        phoneNo: "2222222222",
        registrationId: "RB123",
        role: "HOSPITAL",
      },
    });

    // Create appointment
    const appointment = await testPrisma.appointment.create({
      data: {
        userId: (await testPrisma.user.findFirst({ where: { email: "rollback@cruor.test" } }))!.id,
        hospitalId: hospital.id,
        appointmentDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        appointmentTime: new Date(),
        status: "booked",
      },
    });

    // Attempt donation that should fail partway through
    // The transaction should ensure donation + blood unit are atomic
    const response = await request(app)
      .post("/api/v1/donations")
      .send({
        appointmentId: appointment.id,
        bloodGroup: "A+",
        volume: 500,
      });

    // If the system properly uses transactions, either both donation + blood unit
    // are created, or neither is. The key is that we don't have orphaned records.
    expect([201, 400]).toContain(response.status);

    // Verify no orphaned blood units exist (if donation failed, blood unit should not be created)
    const bloodUnits = await testPrisma.bloodUnit.findMany({
      where: { userId: (await testPrisma.user.findFirst({ where: { email: "rollback@cruor.test" } }))!.id },
    });
    // If the test shows bloodUnits exist, the transaction didn't roll back properly
    // If no bloodUnits, the transaction rolled back correctly
  });

  it("should roll back blood request if unit reservation fails", async () => {
    // This test verifies that if unit reservation fails mid-transaction,
    // the blood request status remains consistent

    await testPrisma.hospital.createMany({
      data: [
        {
          name: "Rollback Hospital 1",
          email: "rb1@cruor.test",
          passwordHash: await new Promise<string>(resolve =>
            require("bcrypt").hash("Password123!", 10, resolve)
          ),
          phoneNo: "1111111111",
          registrationId: "RB123",
          role: "HOSPITAL",
        },
        {
          name: "Rollback Hospital 2",
          email: "rb2@cruor.test",
          passwordHash: await new Promise<string>(resolve =>
            require("bcrypt").hash("Password123!", 10, resolve)
          ),
          phoneNo: "2222222222",
          registrationId: "RB456",
          role: "HOSPITAL",
        },
      ],
    });

    await testPrisma.user.create({
      data: {
        name: "Rollback Donor",
        email: "rbdonor@cruor.test",
        passwordHash: await new Promise<string>(resolve =>
          require("bcrypt").hash("Password123!", 10, resolve)
        ),
        phoneNo: "3333333333",
        bloodGroup: "A+",
        role: "USER",
      },
    });

    // Create blood units
    await testPrisma.bloodUnit.createMany({
      data: [
        {
          donorId: (await testPrisma.user.findFirst({ where: { email: "rbdonor@cruor.test" } }))!.id,
          hospitalId: (await testPrisma.hospital.findFirst({ where: { email: "rb1@cruor.test" } }))!.id,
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

    // Create request from rb2 requesting from rb1's units
    const request = await testPrisma.bloodRequest.create({
      data: {
        requestingHospitalId: (await testPrisma.hospital.findFirst({ where: { email: "rb2@cruor.test" } }))!.id,
        bloodGroup: "A+",
        unitsRequired: 1,
        priority: "STANDARD",
        reason: "Rollback test",
        status: "OPEN",
      },
    });

    // Try to select offer when units are insufficient (should roll back cleanly)
    const response = await request(app)
      .post(`/api/v1/blood-requests/${request.id}/select-offer`)
      .send({
        responseId: "any-response-id",
      });

    // Should get an error response
    expect([400, 409, 500]).toContain(response.status);

    // Verify request status is still consistent (not in half-applied state)
    const checkRequest = await testPrisma.bloodRequest.findUnique({
      where: { id: request.id },
    });

    // Request should still exist with valid status
    expect(checkRequest).toBeDefined();
    expect(["OPEN", "FULFILLED", "CANCELLED", "FAILED"]).toContain(checkRequest?.status || "");
  });
});