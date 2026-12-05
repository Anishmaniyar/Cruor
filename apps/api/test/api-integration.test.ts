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

describe("API Integration Tests", () => {
  describe("HEALTH ENDPOINT", () => {
    it("should return health status", async () => {
      const response = await request(app).get("/api/v1/health");

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.message).toBe("Backend is reachable");
    });
  });

  describe("AUTHENTICATION FLOW", () => {
    beforeEach(async () => {
      await testPrisma.user.create({
        data: {
          name: "Test User",
          email: "inttest@example.com",
          passwordHash: await new Promise<string>(resolve =>
            require("bcrypt").hash("Password123!", 10, resolve)
          ),
          phoneNo: "1234567890",
          bloodGroup: "A+",
          role: "USER",
        },
      });
    });

    it("signup and login flow", async () => {
      // Signup
      const signupRes = await request(app).post("/api/v1/auth/signup").send({
        name: "Integration Test",
        email: "inttest@example.com",
        password: "Password123!",
        phoneNo: "1234567890",
        bloodGroup: "A+",
      });

      expect(signupRes.status).toBe(201);

      // Login
      const loginRes = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "inttest@example.com",
          password: "Password123!",
        });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.status).toBe("success");
      expect(loginRes.body.data.tokens).toHaveProperty("accessToken");
      expect(loginRes.body.data.tokens).toHaveProperty("refreshToken");
    });

    it("refresh token flow", async () => {
      // First login
      const loginRes = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "inttest@example.com",
          password: "Password123!",
        });

      expect(loginRes.status).toBe(200);
      const refreshToken = loginRes.headers["set-cookie"]?.[0]?.match(/refreshToken=([^;]+)/)?.[1];
      expect(refreshToken).toBeDefined();

      // Refresh
      const refreshRes = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", `refreshToken=${refreshToken}`);

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.status).toBe("success");
    });
  });

  describe("BLOOD REQUEST WORKFLOW", () => {
    beforeEach(async () => {
      // Create hospitals
      await testPrisma.hospital.createMany({
        data: [
          {
            name: "Requesting Hospital",
            email: "request@cruor.test",
            passwordHash: await new Promise<string>(resolve =>
              require("bcrypt").hash("Password123!", 10, resolve)
            ),
            phoneNo: "1111111111",
            registrationId: "HR123",
            role: "HOSPITAL",
          },
          {
            name: "Responding Hospital",
            email: "respond@cruor.test",
            passwordHash: await new Promise<string>(resolve =>
              require("bcrypt").hash("Password123!", 10, resolve)
            ),
            phoneNo: "2222222222",
            registrationId: "HR456",
            role: "HOSPITAL",
          },
        ],
      });

      // Create donor and blood units
      await testPrisma.user.create({
        data: {
          name: "Donor",
          email: "donor@cruor.test",
          passwordHash: await new Promise<string>(resolve =>
            require("bcrypt").hash("Password123!", 10, resolve)
          ),
          phoneNo: "3333333333",
          bloodGroup: "A+",
          role: "USER",
        },
      });

      // Create blood units at responding hospital
      await testPrisma.bloodUnit.createMany({
        data: [
          {
            donorId: (await testPrisma.user.findFirst({ where: { email: "donor@cruor.test" } }))!.id,
            hospitalId: (await testPrisma.hospital.findFirst({ where: { email: "respond@cruor.test" } }))!.id,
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
    });

    it("should create blood request and receive offers", async () => {
      const requestRes = await request(app)
        .post("/api/v1/blood-requests")
        .send({
          bloodGroup: "A+",
          unitsRequired: 1,
          priority: "STANDARD",
          reason: "Integration test request",
        });

      expect(requestRes.status).toBe(201);
      expect(requestRes.body.status).toBe("success");

      // Respond to request
      const requestId = requestRes.body.data.id;
      const responseRes = await request(app)
        .post(`/api/v1/blood-requests/${requestId}/respond`)
        .send({
          status: "ACCEPTED",
        });

      expect(responseRes.status).toBe(201);
      expect(responseRes.body.status).toBe("success");
    });

    it("should prevent duplicate responses to same request", async () => {
      const requestRes = await request(app)
        .post("/api/v1/blood-requests")
        .send({
          bloodGroup: "A+",
          unitsRequired: 1,
          priority: "STANDARD",
          reason: "Duplicate response test",
        });

      const requestId = requestRes.body.data.id;

      // First response
      await request(app)
        .post(`/api/v1/blood-requests/${requestId}/respond`)
        .send({ status: "ACCEPTED" });

      // Second response should be rejected
      const secondResponse = await request(app)
        .post(`/api/v1/blood-requests/${requestId}/respond`)
        .send({ status: "ACCEPTED" });

      expect(secondResponse.status).toBe(409);
    });
  });
});