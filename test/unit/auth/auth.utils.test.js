import { describe, it, expect } from "vitest";
import {
  hashRefreshToken,
  REFRESH_TOKEN_TTL_MS,
  ACCESS_TOKEN_TTL_MS,
} from "@/modules/auth/auth.utils.js";

describe("hashRefreshToken", () => {
  it("produces a deterministic sha256 hex digest", () => {
    const token = "refresh-token-abc";
    const hash = hashRefreshToken(token);
    expect(typeof hash).toBe("string");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashRefreshToken(token)).toBe(hash);
  });

  it("produces different hashes for different tokens", () => {
    expect(hashRefreshToken("token-a")).not.toBe(hashRefreshToken("token-b"));
  });
});

describe("token TTL constants", () => {
  it("refresh token TTL is 7 days", () => {
    expect(REFRESH_TOKEN_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("access token TTL is 15 minutes", () => {
    expect(ACCESS_TOKEN_TTL_MS).toBe(15 * 60 * 1000);
  });
});
