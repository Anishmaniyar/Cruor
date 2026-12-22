import { describe, it, expect } from "vitest";
import allowedTransitions from "@/modules/blood-transfer/bloodTransfer.transitions.js";

describe("allowedTransitions (blood transfer status)", () => {
  it("defines every transfer status", () => {
    expect(Object.keys(allowedTransitions).sort()).toEqual(
      ["PENDING", "DISPATCHED", "RECEIVED", "COMPLETED", "CANCELLED"].sort(),
    );
  });

  it("follows the PENDING → DISPATCHED → RECEIVED → COMPLETED lifecycle", () => {
    expect(allowedTransitions.PENDING).toEqual(["DISPATCHED"]);
    expect(allowedTransitions.DISPATCHED).toEqual(["RECEIVED"]);
    expect(allowedTransitions.RECEIVED).toEqual(["COMPLETED"]);
  });

  it("does not allow skipping steps", () => {
    expect(allowedTransitions.PENDING).not.toContain("COMPLETED");
    expect(allowedTransitions.DISPATCHED).not.toContain("COMPLETED");
  });

  it("treats COMPLETED and CANCELLED as terminal", () => {
    expect(allowedTransitions.COMPLETED).toEqual([]);
    expect(allowedTransitions.CANCELLED).toEqual([]);
  });
});
