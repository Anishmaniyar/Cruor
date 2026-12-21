import { describe, it, expect, beforeEach, afterEach } from "vitest";
import jwt from "jsonwebtoken";
import {
  generateAccessToken,
  generateRefreshToken,
} from "@/utils/jwt.js";

const ORIGINAL_ACCESS_SECRET = process.env.ACCESS_TOKEN_SECRET;
const ORIGINAL_REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET;
const ORIGINAL_ACCESS_EXPIRES = process.env.ACCESS_TOKEN_EXPIRES_IN;
const ORIGINAL_REFRESH_EXPIRES = process.env.REFRESH_TOKEN_EXPIRES_IN;

beforeEach(() => {
  process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
  process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
  process.env.ACCESS_TOKEN_EXPIRES_IN = "15m";
  process.env.REFRESH_TOKEN_EXPIRES_IN = "7d";
});

afterEach(() => {
  process.env.ACCESS_TOKEN_SECRET = ORIGINAL_ACCESS_SECRET;
  process.env.REFRESH_TOKEN_SECRET = ORIGINAL_REFRESH_SECRET;
  process.env.ACCESS_TOKEN_EXPIRES_IN = ORIGINAL_ACCESS_EXPIRES;
  process.env.REFRESH_TOKEN_EXPIRES_IN = ORIGINAL_REFRESH_EXPIRES;
});

describe("generateAccessToken", () => {
  it("signs a token containing id and name", () => {
    const user = { id: "user-123", name: "Donor One" };
    const token = generateAccessToken(user);
    expect(typeof token).toBe("string");

    const decoded = jwt.verify(token, "test-access-secret");
    expect(decoded.id).toBe("user-123");
    expect(decoded.name).toBe("Donor One");
  });
});

describe("generateRefreshToken", () => {
  it("signs a token containing id and name", () => {
    const user = { id: "user-123", name: "Donor One" };
    const token = generateRefreshToken(user);
    expect(typeof token).toBe("string");

    const decoded = jwt.verify(token, "test-refresh-secret");
    expect(decoded.id).toBe("user-123");
    expect(decoded.name).toBe("Donor One");
  });
});
