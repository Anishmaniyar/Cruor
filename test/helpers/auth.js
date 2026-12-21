import bcrypt from "bcrypt";
import { generateAccessToken } from "@/utils/jwt.js";
import { testDb } from "./testDb.js";

// Creates a donor user directly in the test database and returns it together
// with a valid JWT access token that can be sent as `Authorization: Bearer <token>`.
// This avoids the secure/httpOnly cookie problem when calling protected routes
// through Supertest over plain HTTP.
export async function createDonor(overrides = {}) {
  const password = overrides.password || "Donor@1234";
  const passwordHash = await bcrypt.hash(password, 10);

  const user = await testDb.user.create({
    data: {
      name: overrides.name || "Donor User",
      email: overrides.email || `donor_${Date.now()}@cruor.test`,
      passwordHash,
      phoneNo: overrides.phoneNo || `+91${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
      gender: overrides.gender || "male",
      bloodGroup: overrides.bloodGroup || "O+",
      dateOfBirth: overrides.dateOfBirth || new Date("1995-01-01T00:00:00.000Z"),
      address: overrides.address || "Test Address",
      role: "USER",
    },
  });

  const token = generateAccessToken(user);
  return { user, token, password };
}

// Creates a hospital directly in the test database and returns it together
// with a valid JWT access token.
export async function createHospital(overrides = {}) {
  const password = overrides.password || "Hospital@1234";
  const passwordHash = await bcrypt.hash(password, 10);

  const hospital = await testDb.hospital.create({
    data: {
      name: overrides.name || "Test Hospital",
      email: overrides.email || `hospital_${Date.now()}@cruor.test`,
      passwordHash,
      phoneNo: overrides.phoneNo || `+91${Math.floor(Math.random() * 9000000000 + 1000000000)}`,
      address: overrides.address || "Test Hospital Address",
      registrationId: overrides.registrationId || `HOSP-TEST-${Date.now()}`,
      role: "HOSPITAL",
    },
  });

  const token = generateAccessToken(hospital);
  return { hospital, token, password };
}

// Helper to build the Authorization header for a protected request.
export function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}
