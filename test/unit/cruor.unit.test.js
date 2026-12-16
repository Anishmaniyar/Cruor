import { describe, it, expect } from "vitest";
import { hashRefreshToken, REFRESH_TOKEN_TTL_MS, ACCESS_TOKEN_TTL_MS } from "../../apps/api/src/modules/auth/auth.utils.js";
import { allowedTransitions } from "../../apps/api/src/modules/blood-units/bloodUnit.transitions.js";
import { registerUserSchema, loginUserSchema } from "../../apps/api/src/modules/auth/auth.validator.js";

describe("auth utils", () => {
  it("hashes refresh tokens deterministically", () => {
    const token = "sample-refresh-token";
    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).toHaveLength(64);
  });

  it("exposes token ttl constants", () => {
    expect(ACCESS_TOKEN_TTL_MS).toBe(15 * 60 * 1000);
    expect(REFRESH_TOKEN_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });
});

describe("blood unit transitions", () => {
  it("allows reserved units to be transferred", () => {
    expect(allowedTransitions.RESERVED).toContain("TRANSFERRED");
  });

  it("does not allow transitions from terminal states", () => {
    expect(allowedTransitions.USED).toHaveLength(0);
    expect(allowedTransitions.EXPIRED).toHaveLength(0);
  });
});

describe("auth validators", () => {
  it("accepts a valid donor registration payload", () => {
    const result = registerUserSchema.safeParse({
      body: {
        name: "Test Donor",
        email: "donor@example.com",
        password: "password123",
        bloodGroup: "O+",
        dateOfBirth: "2000-01-01",
      },
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid login payloads", () => {
    const result = loginUserSchema.safeParse({
      body: {
        email: "not-an-email",
        password: "123",
      },
    });

    expect(result.success).toBe(false);
  });
});