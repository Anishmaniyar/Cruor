import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from "vitest";
import { vi } from "vitest";
import request from "supertest";
import { testDb, connectTestDb, disconnectTestDb, cleanDb } from "../helpers/testDb.js";
import { createDonor, createHospital, authHeader } from "../helpers/auth.js";

// Redirect the app's prisma connection to the direct test database client.
vi.mock("@/db.js", () => ({ default: testDb }));

import app from "@/app.js";

process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";

describe("Authentication (integration)", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await cleanDb();
  });

  afterEach(async () => {
    await cleanDb();
  });

  describe("Donor register → login → profile", () => {
    it("registers a donor, logs in, and fetches the profile", async () => {
      // 1. Register
      const regRes = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Arya Stark",
          email: "arya@example.com",
          password: "Str0ng!Pass",
          gender: "female",
          dateOfBirth: "2000-01-01",
          bloodGroup: "O+",
          phoneNo: "9876543210",
        })
        .expect(201);

      expect(regRes.body.status).toBe("success");
      expect(regRes.body.data.user.email).toBe("arya@example.com");
      expect(regRes.body.data.accessToken).toBeDefined();
      expect(regRes.headers["set-cookie"]).toBeDefined();

      const accessToken = regRes.body.data.accessToken;

      // 2. Login
      const loginRes = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "arya@example.com", password: "Str0ng!Pass" })
        .expect(200);

      expect(loginRes.body.status).toBe("success");
      expect(loginRes.body.data.accessToken).toBeDefined();

      // 3. Fetch profile with Bearer token
      const profileRes = await request(app)
        .get("/api/v1/auth/me")
        .set(authHeader(loginRes.body.data.accessToken))
        .expect(200);

      expect(profileRes.body.status).toBe("success");
      expect(profileRes.body.data.email).toBe("arya@example.com");
      expect(profileRes.body.data.name).toBe("Arya Stark");
    });

    it("rejects registration with a duplicate email", async () => {
      await createDonor({ email: "dup@example.com" });

      const res = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Dup",
          email: "dup@example.com",
          password: "Str0ng!Pass",
          dateOfBirth: "2000-01-01",
          bloodGroup: "O+",
        })
        .expect(409);

      expect(res.body.status).toBe("fail");
    });

    it("rejects login with wrong password", async () => {
      await createDonor({ email: "wrong@example.com", password: "CorrectPass1" });

      await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "wrong@example.com", password: "WrongPass1" })
        .expect(401);
    });

    it("rejects login for unknown email", async () => {
      await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "nonexistent@example.com", password: "Str0ng!Pass" })
        .expect(401);
    });

    it("rejects access to a protected route without a token", async () => {
      await request(app)
        .get("/api/v1/auth/me")
        .expect(401);
    });

    it("rejects access to a protected route with an invalid token", async () => {
      await request(app)
        .get("/api/v1/auth/me")
        .set({ Authorization: "Bearer not-a-real-token" })
        .expect(401);
    });
  });

  describe("Hospital register → login → protected hospital APIs", () => {
    it("registers a hospital and fetches its profile", async () => {
      const regRes = await request(app)
        .post("/api/v1/auth/hospital-register")
        .send({
          name: "City Care Hospital",
          email: "admin@citycare.test",
          password: "Hospital@1234",
          phoneNo: "912040001200",
          registrationId: "HOSP-TEST-001",
        })
        .expect(201);

      expect(regRes.body.status).toBe("success");
      expect(regRes.body.data.hospital.email).toBe("admin@citycare.test");

      const loginRes = await request(app)
        .post("/api/v1/auth/hospital-login")
        .send({ email: "admin@citycare.test", password: "Hospital@1234" })
        .expect(200);

      const profileRes = await request(app)
        .get("/api/v1/auth/hospital-me")
        .set(authHeader(loginRes.body.data.accessToken))
        .expect(200);

      expect(profileRes.body.data.name).toBe("City Care Hospital");
    });

    it("rejects hospital registration with a duplicate registrationId", async () => {
      await createHospital({ registrationId: "HOSP-DUP-001", email: "a@b.test" });

      await request(app)
        .post("/api/v1/auth/hospital-register")
        .send({
          name: "Dup Hospital",
          email: "c@d.test",
          password: "Hospital@1234",
          phoneNo: "912040001200",
          registrationId: "HOSP-DUP-001",
        })
        .expect(400);
    });
  });

  describe("Change password", () => {
    it("changes the password when current password is correct", async () => {
      const { user, token } = await createDonor({
        email: "cp@example.com",
        password: "OldPass1!",
      });

      await request(app)
        .patch("/api/v1/auth/change-password")
        .set(authHeader(token))
        .send({ currentPassword: "OldPass1!", newPassword: "NewPass2!" })
        .expect(200);

      // Old password no longer works; new password does
      await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "cp@example.com", password: "OldPass1!" })
        .expect(401);

      const res = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "cp@example.com", password: "NewPass2!" })
        .expect(200);
      expect(res.body.status).toBe("success");
    });

    it("rejects change password with wrong current password", async () => {
      const { token } = await createDonor({
        email: "cpw@example.com",
        password: "OldPass1!",
      });

      await request(app)
        .patch("/api/v1/auth/change-password")
        .set(authHeader(token))
        .send({ currentPassword: "WrongOld", newPassword: "NewPass2!" })
        .expect(403);
    });
  });

  describe("Logout", () => {
    it("clears cookies and returns success", async () => {
      const { token } = await createDonor({ email: "lg@example.com" });

      await request(app)
        .post("/api/v1/auth/logout")
        .set(authHeader(token))
        .expect(200);
    });
  });
});
