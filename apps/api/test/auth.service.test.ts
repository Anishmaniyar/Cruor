import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { PrismaClient } from "../node_modules/@prisma/client/index.js";
import { hash } from "bcrypt";
import request from "supertest";
import app from "../src/app.js";

// Override PrismaClient for test isolation
const testPrisma = new PrismaClient({
  log: ["error"],
});

beforeAll(async () => {
  await testPrisma.$connect();
});

afterAll(async () => {
  await testPrisma.$disconnect();
});

afterEach(async () => {
  // Clean up database after each test
  await testPrisma.user.deleteMany({});
  await testPrisma.hospital.deleteMany({});
});

describe("Authentication Service", () => {
  beforeEach(async () => {
    await testPrisma.user.deleteMany({});
    await testPrisma.hospital.deleteMany({});
  });

  describe("POST /api/v1/auth/signup", () => {
    it("should successfully create a new user account", async () => {
      const response = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Test User",
          email: "test@example.com",
          password: "Password123!",
          phoneNo: "1234567890",
          bloodGroup: "A+",
        });

      expect(response.status).toBe(201);
      expect(response.body.status).toBe("success");
      expect(response.body.data.user).toHaveProperty("email", "test@example.com");
      expect(response.body.data.user).toHaveProperty("role", "USER");
    });

    it("should reject signup with existing email", async () => {
      // Create first user
      await testPrisma.user.create({
        data: {
          name: "Existing User",
          email: "test@example.com",
          passwordHash: await hash("Password123!", 10),
          phoneNo: "1234567890",
          bloodGroup: "A+",
          role: "USER",
        },
      });

      const response = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          name: "Test User",
          email: "test@example.com",
          password: "Password123!",
          phoneNo: "1234567890",
          bloodGroup: "A+",
        });

      expect(response.status).toBe(409);
      expect(response.body.status).toBe("fail");
    });

    it("should reject signup with missing required fields", async () => {
      const response = await request(app)
        .post("/api/v1/auth/signup")
        .send({
          // Missing email and password
          name: "Incomplete User",
        });

      expect(response.status).toBe(400);
    });
  });

  describe("POST /api/v1/auth/login", () => {
    beforeEach(async () => {
      await testPrisma.user.create({
        data: {
          name: "Test User",
          email: "login@example.com",
          passwordHash: await hash("Password123!", 10),
          phoneNo: "1234567890",
          bloodGroup: "A+",
          role: "USER",
        },
      });
    });

    it("should successfully login with correct credentials", async () => {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "login@example.com",
          password: "Password123!",
        });

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.data.tokens).toHaveProperty("accessToken");
      expect(response.body.data.tokens).toHaveProperty("refreshToken");
      expect(response.headers["set-cookie"]).toBeDefined();
    });

    it("should reject login with wrong password", async () => {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "login@example.com",
          password: "WrongPassword!",
        });

      expect(response.status).toBe(401);
      expect(response.body.status).toBe("fail");
    });

    it("should reject login with non-existent email", async () => {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "nonexistent@example.com",
          password: "Password123!",
        });

      expect(response.status).toBe(401);
    });
  });

  describe("POST /api/v1/auth/refresh", () => {
    it("should refresh access token using refresh token cookie", async () => {
      // Login first to get refresh token
      await testPrisma.user.create({
        data: {
          name: "Test User",
          email: "refresh@example.com",
          passwordHash: await hash("Password123!", 10),
          phoneNo: "1234567890",
          bloodGroup: "A+",
          role: "USER",
        },
      });

      const loginRes = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "refresh@example.com",
          password: "Password123!",
        });

      const refreshToken = loginRes.headers["set-cookie"]?.[0]?.match(/refreshToken=([^;]+)/)?.[1];
      expect(refreshToken).toBeDefined();

      const response = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", `refreshToken=${refreshToken}`);

      expect(response.status).toBe(200);
      expect(response.body.status).toBe("success");
      expect(response.body.data).toHaveProperty("accessToken");
    });

    it("should reject refresh with invalid refresh token", async () => {
      const response = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", "refreshToken=invalidtoken");

      expect(response.status).toBe(401);
    });
  });
});