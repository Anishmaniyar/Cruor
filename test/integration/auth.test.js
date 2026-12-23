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

function cookieValue(res, name) {
  const cookies = res.headers["set-cookie"] ?? [];
  const match = cookies.find((cookie) => cookie.startsWith(`${name}=`));
  if (!match) return undefined;
  return match.split(";")[0];
}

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
          phoneNo: "9876543219",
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

    it("revokes all active refresh tokens for the donor", async () => {
      const first = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Logout Donor",
          email: "logout@example.com",
          password: "Str0ng!Pass",
          phoneNo: "9876543210",
          dateOfBirth: "1995-01-01",
          bloodGroup: "O+",
        })
        .expect(201);

      const second = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "logout@example.com", password: "Str0ng!Pass" })
        .expect(200);

      const firstRefresh = cookieValue(first, "refreshToken");
      const secondRefresh = cookieValue(second, "refreshToken");
      expect(firstRefresh).toBeDefined();
      expect(secondRefresh).toBeDefined();
      expect(firstRefresh).not.toBe(secondRefresh);

      const logoutRes = await request(app)
        .post("/api/v1/auth/logout")
        .set("Cookie", [firstRefresh])
        .set("Origin", "http://localhost:3000")
        .expect(200);

      expect(logoutRes.headers["set-cookie"]).toBeDefined();

      await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [firstRefresh])
        .set("Origin", "http://localhost:3000")
        .expect(401);

      await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [secondRefresh])
        .set("Origin", "http://localhost:3000")
        .expect(401);
    });

    it("revokes all active refresh tokens for the hospital", async () => {
      const reg = await request(app)
        .post("/api/v1/auth/hospital-register")
        .send({
          name: "Logout Hospital",
          email: "logout@hospital.test",
          password: "Hospital@1234",
          phoneNo: "912040001200",
          registrationId: "HOSP-LOGOUT-001",
        })
        .expect(201);

      const refreshCookie = cookieValue(reg, "refreshToken");
      expect(refreshCookie).toBeDefined();

      await request(app)
        .post("/api/v1/auth/hospital-logout")
        .set("Cookie", [refreshCookie])
        .set("Origin", "http://localhost:3000")
        .expect(200);

      await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [refreshCookie])
        .set("Origin", "http://localhost:3000")
        .expect(401);
    });
  });

  describe("Refresh token rotation", () => {
    it("rotates the refresh token, returns a usable access token, and rejects reuse of the old token", async () => {
      const reg = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Refresh Donor",
          email: "refresh@example.com",
          password: "Str0ng!Pass",
          phoneNo: "9876543211",
          dateOfBirth: "1995-01-01",
          bloodGroup: "A+",
        })
        .expect(201);

      const originalRefresh = cookieValue(reg, "refreshToken");
      expect(originalRefresh).toBeDefined();

      const res = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [originalRefresh])
        .set("Origin", "http://localhost:3000")
        .expect(200);

      expect(res.body.status).toBe("success");
      expect(res.body.data.accessToken).toBeDefined();

      const rotatedRefresh = cookieValue(res, "refreshToken");
      expect(rotatedRefresh).toBeDefined();
      expect(rotatedRefresh).not.toBe(originalRefresh);

      const profile = await request(app)
        .get("/api/v1/auth/me")
        .set(authHeader(res.body.data.accessToken))
        .expect(200);
      expect(profile.body.data.email).toBe("refresh@example.com");

      await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [originalRefresh])
        .set("Origin", "http://localhost:3000")
        .expect(401);

      await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [rotatedRefresh])
        .set("Origin", "http://localhost:3000")
        .expect(401);
    });

    it("supports consecutive refresh rotations", async () => {
      const reg = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Chain Donor",
          email: "chain@example.com",
          password: "Str0ng!Pass",
          phoneNo: "9876543215",
          dateOfBirth: "1995-01-01",
          bloodGroup: "AB+",
        })
        .expect(201);

      let refreshCookie = cookieValue(reg, "refreshToken");
      for (let i = 0; i < 2; i += 1) {
        const res = await request(app)
          .post("/api/v1/auth/refresh")
          .set("Cookie", [refreshCookie])
          .set("Origin", "http://localhost:3000")
          .expect(200);

        expect(res.body.data.accessToken).toBeDefined();
        const next = cookieValue(res, "refreshToken");
        expect(next).toBeDefined();
        expect(next).not.toBe(refreshCookie);
        refreshCookie = next;
      }
    });

    it("rejects refresh without a cookie", async () => {
      await request(app).post("/api/v1/auth/refresh").expect(401);
    });

    it("rejects and revokes an expired refresh token", async () => {
      const reg = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Expired Donor",
          email: "expired@example.com",
          password: "Str0ng!Pass",
          phoneNo: "9876543212",
          dateOfBirth: "1995-01-01",
          bloodGroup: "B+",
        })
        .expect(201);

      const refreshCookie = cookieValue(reg, "refreshToken");
      await testDb.refreshToken.updateMany({
        where: { userId: reg.body.data.user.id },
        data: { expiresAt: new Date(Date.now() - 60_000) },
      });

      await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [refreshCookie])
        .set("Origin", "http://localhost:3000")
        .expect(401);
    });

    it("rotates refresh tokens for hospitals", async () => {
      const reg = await request(app)
        .post("/api/v1/auth/hospital-register")
        .send({
          name: "Refresh Hospital",
          email: "refresh@hospital.test",
          password: "Hospital@1234",
          phoneNo: "912040001201",
          registrationId: "HOSP-REFRESH-001",
        })
        .expect(201);

      const originalRefresh = cookieValue(reg, "refreshToken");
      expect(originalRefresh).toBeDefined();

      const res = await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [originalRefresh])
        .set("Origin", "http://localhost:3000")
        .expect(200);

      const profile = await request(app)
        .get("/api/v1/auth/hospital-me")
        .set(authHeader(res.body.data.accessToken))
        .expect(200);
      expect(profile.body.data.email).toBe("refresh@hospital.test");
    });

    it("revokes all refresh sessions when the donor changes password", async () => {
      const reg = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Password Donor",
          email: "pwrevoke@example.com",
          password: "OldPass1!",
          phoneNo: "9876543213",
          dateOfBirth: "1995-01-01",
          bloodGroup: "O+",
        })
        .expect(201);

      const refreshCookie = cookieValue(reg, "refreshToken");

      await request(app)
        .patch("/api/v1/auth/change-password")
        .set(authHeader(reg.body.data.accessToken))
        .send({ currentPassword: "OldPass1!", newPassword: "NewPass2!" })
        .expect(200);

      await request(app)
        .post("/api/v1/auth/refresh")
        .set("Cookie", [refreshCookie])
        .set("Origin", "http://localhost:3000")
        .expect(401);
    });
  });

  describe("Cross-role access and validation", () => {
    it("rejects a donor token on hospital-protected routes and vice versa", async () => {
      const { token: donorToken } = await createDonor();
      const { token: hospitalToken } = await createHospital();

      await request(app)
        .get("/api/v1/auth/hospital-me")
        .set(authHeader(donorToken))
        .expect(401);

      await request(app)
        .post("/api/v1/auth/hospital/change-password")
        .set(authHeader(donorToken))
        .send({ currentPassword: "Hospital@1234", newPassword: "NewPass2!" })
        .expect(401);

      await request(app)
        .get("/api/v1/auth/me")
        .set(authHeader(hospitalToken))
        .expect(401);

      await request(app)
        .patch("/api/v1/auth/change-password")
        .set(authHeader(hospitalToken))
        .send({ currentPassword: "Donor@1234", newPassword: "NewPass2!" })
        .expect(401);
    });

    it("accepts the httpOnly accessToken cookie on protected routes", async () => {
      await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "Cookie Donor",
          email: "cookie@example.com",
          password: "Str0ng!Pass",
          phoneNo: "9876543214",
          dateOfBirth: "1995-01-01",
          bloodGroup: "O+",
        })
        .expect(201);

      const login = await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "cookie@example.com", password: "Str0ng!Pass" })
        .expect(200);

      const accessCookie = cookieValue(login, "accessToken");
      expect(accessCookie).toBeDefined();

      const profile = await request(app)
        .get("/api/v1/auth/me")
        .set("Cookie", [accessCookie])
        .expect(200);
      expect(profile.body.data.email).toBe("cookie@example.com");
    });

    it("rejects invalid registration and login payloads", async () => {
      await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "X",
          email: "not-an-email",
          password: "123",
          dateOfBirth: "2020-01-01",
          bloodGroup: "Z+",
        })
        .expect(400);

      await request(app)
        .post("/api/v1/auth/login")
        .send({ email: "bad@example.com", password: "123" })
        .expect(400);
    });
  });
});
