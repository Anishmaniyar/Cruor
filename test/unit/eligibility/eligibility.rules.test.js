import { describe, it, expect } from "vitest";
import { evaluateScreeningRules } from "@/modules/eligibility/eligibility.rules.js";

describe("evaluateScreeningRules (eligibility)", () => {
  const base = {
    hasFever: false,
    takingMedication: false,
    recentTattoo: false,
    recentSurgery: false,
    pregnant: false,
    weight: 70,
    travelHistory: false,
  };

  it("returns eligible when all screening criteria pass", () => {
    const result = evaluateScreeningRules(base);
    expect(result.eligible).toBe(true);
    expect(result.reasons).toEqual([]);
  });

  it("defers donors with a fever", () => {
    const result = evaluateScreeningRules({ ...base, hasFever: true });
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain("You currently have a fever.");
  });

  it("defers donors taking medication", () => {
    const result = evaluateScreeningRules({ ...base, takingMedication: true });
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain(
      "You are currently taking medication and require medical clearance.",
    );
  });

  it("defers donors below minimum weight (50 kg)", () => {
    const result = evaluateScreeningRules({ ...base, weight: 49 });
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain("Minimum donor weight is 50 kg.");
  });

  it("is eligible at exactly 50 kg", () => {
    const result = evaluateScreeningRules({ ...base, weight: 50 });
    expect(result.eligible).toBe(true);
  });

  it("defers pregnant donors", () => {
    const result = evaluateScreeningRules({ ...base, pregnant: true });
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain(
      "Pregnant donors are temporarily deferred.",
    );
  });

  it("defers donors with recent travel", () => {
    const result = evaluateScreeningRules({ ...base, travelHistory: true });
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain(
      "Recent travel requires additional medical screening before donation.",
    );
  });

  it("defers donors with a tattoo within the last 6 months", () => {
    const recent = new Date();
    recent.setMonth(recent.getMonth() - 3);
    const result = evaluateScreeningRules({
      ...base,
      recentTattoo: true,
      tattooDate: recent.toISOString(),
    });
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain(
      "You must wait at least 6 months after getting a tattoo or piercing.",
    );
  });

  it("is eligible with a tattoo older than 6 months", () => {
    const old = new Date();
    old.setFullYear(old.getFullYear() - 1);
    const result = evaluateScreeningRules({
      ...base,
      recentTattoo: true,
      tattooDate: old.toISOString(),
    });
    expect(result.eligible).toBe(true);
  });

  it("defers donors with recent surgery within 6 months", () => {
    const recent = new Date();
    recent.setMonth(recent.getMonth() - 2);
    const result = evaluateScreeningRules({
      ...base,
      recentSurgery: true,
      surgeryDate: recent.toISOString(),
    });
    expect(result.eligible).toBe(false);
    expect(result.reasons).toContain(
      "You must wait until you have fully recovered from your recent surgery.",
    );
  });

  it("is eligible with surgery older than 6 months", () => {
    const old = new Date();
    old.setFullYear(old.getFullYear() - 1);
    const result = evaluateScreeningRules({
      ...base,
      recentSurgery: true,
      surgeryDate: old.toISOString(),
    });
    expect(result.eligible).toBe(true);
  });

  it("accumulates multiple deferral reasons", () => {
    const result = evaluateScreeningRules({
      ...base,
      hasFever: true,
      pregnant: true,
      weight: 40,
    });
    expect(result.eligible).toBe(false);
    expect(result.reasons.length).toBeGreaterThan(1);
  });
});
