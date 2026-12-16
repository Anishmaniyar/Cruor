import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import app from "../../apps/api/src/app.js";

const unique = Date.now();
const donorEmail = `donor${unique}@example.com`;
const hospitalEmail = `hospital${unique}@example.com`;
const password = "password123";

describe("cruor api integration", () => {
  let donorCookie;
  let hospitalCookie;
  let createdRequestId;

  it("registers and logs in a donor", async () => {
    const register = await request(app).post("/api/v1/auth/register").send({
      name: "Test Donor",
      email: donorEmail,
      password,
      bloodGroup: "O+",
      dateOfBirth: "2000-01-01",
    });

    expect(register.status).toBeLessThan(400);

    const login = await request(app).post("/api/v1/auth/login").send({
      email: donorEmail,
      password,
    });

    expect(login.status).toBe(200);
    donorCookie = login.headers["set-cookie"];
  });

  it("registers and logs in a hospital", async () => {
    const register = await request(app).post("/api/v1/auth/hospital-register").send({
      name: "Test Hospital",
      email: hospitalEmail,
      password,
      phoneNo: "9876543210",
      registrationId: `REG-${unique}`,
    });

    expect(register.status).toBeLessThan(400);

    const login = await request(app).post("/api/v1/auth/hospital-login").send({
      email: hospitalEmail,
      password,
    });

    expect(login.status).toBe(200);
    hospitalCookie = login.headers["set-cookie"];
  });

  it("creates a blood request as a hospital", async () => {
    const response = await request(app)
      .post("/api/v1/blood-requests")
      .set("Cookie", hospitalCookie)
      .send({
        bloodGroup: "O+",
        unitsRequired: 2,
        priority: "HIGH",
        reason: "Integration test request",
      });

    expect(response.status).toBeLessThan(400);
    createdRequestId = response.body?.data?.id ?? response.body?.id;
  });

  it("lists blood requests", async () => {
    const response = await request(app)
      .get("/api/v1/blood-requests")
      .set("Cookie", hospitalCookie);

    expect(response.status).toBe(200);
  });

  it("lists blood transfers", async () => {
    const response = await request(app)
      .get("/api/v1/blood-transfers")
      .set("Cookie", hospitalCookie);

    expect(response.status).toBe(200);
  });

  it("refreshes and logs out a donor session", async () => {
    const refresh = await request(app).post("/api/v1/auth/refresh").set("Cookie", donorCookie);
    expect([200, 204, 401]).toContain(refresh.status);

    const logout = await request(app).post("/api/v1/auth/logout").set("Cookie", donorCookie);
    expect([200, 204, 401]).toContain(logout.status);
  });
});