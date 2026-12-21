import { describe, it, expect } from "vitest";
import { allowedTransitions } from "@/modules/blood-units/bloodUnit.transitions.js";

describe("allowedTransitions (blood unit status)", () => {
  it("defines every expected status", () => {
    expect(Object.keys(allowedTransitions).sort()).toEqual([
      "AVAILABLE",
      "EXPIRED",
      "REJECTED",
      "RESERVED",
      "TRANSFERRED",
      "USED",
    ].sort());
  });

  it("AVAILABLE can move to RESERVED, EXPIRED or REJECTED", () => {
    expect(allowedTransitions.AVAILABLE).toEqual(
      expect.arrayContaining(["RESERVED", "EXPIRED", "REJECTED"]),
    );
  });

  it("RESERVED can return to AVAILABLE or move to TRANSFERRED", () => {
    expect(allowedTransitions.RESERVED).toEqual(
      expect.arrayContaining(["AVAILABLE", "TRANSFERRED"]),
    );
  });

  it("TRANSFERRED can only move to USED", () => {
    expect(allowedTransitions.TRANSFERRED).toEqual(["USED"]);
  });

  it("USED, EXPIRED and REJECTED are terminal (no allowed next states)", () => {
    expect(allowedTransitions.USED).toEqual([]);
    expect(allowedTransitions.EXPIRED).toEqual([]);
    expect(allowedTransitions.REJECTED).toEqual([]);
  });
});
