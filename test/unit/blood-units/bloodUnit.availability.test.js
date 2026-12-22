import { describe, it, expect } from "vitest";
import {
  listBloodUnitsSchema,
  updateBloodUnitStatusSchema,
} from "@/modules/blood-units/bloodUnit.validator.js";

describe("listBloodUnitsSchema", () => {
  it("defaults to page 1 and 10 units", async () => {
    const parsed = await listBloodUnitsSchema.parseAsync({ query: {} });

    expect(parsed.query.page).toBe(1);
    expect(parsed.query.limit).toBe(10);
  });

  it("accepts blood group and status filters", async () => {
    const parsed = await listBloodUnitsSchema.parseAsync({
      query: { page: "2", limit: "25", bloodGroup: "O+", status: "AVAILABLE" },
    });

    expect(parsed.query.page).toBe(2);
    expect(parsed.query.limit).toBe(25);
    expect(parsed.query.bloodGroup).toBe("O+");
    expect(parsed.query.status).toBe("AVAILABLE");
  });

  it("caps the page size at 50", async () => {
    const parsed = await listBloodUnitsSchema.parseAsync({
      query: { limit: "500" },
    });

    expect(parsed.query.limit).toBe(50);
  });
});

describe("updateBloodUnitStatusSchema", () => {
  it("accepts every documented status", async () => {
    for (const status of [
      "AVAILABLE",
      "RESERVED",
      "TRANSFERRED",
      "USED",
      "EXPIRED",
      "REJECTED",
    ]) {
      const parsed = await updateBloodUnitStatusSchema.parseAsync({
        body: { newStatus: status },
      });
      expect(parsed.body.newStatus).toBe(status);
    }
  });

  it("rejects an unknown status", async () => {
    await expect(
      updateBloodUnitStatusSchema.parseAsync({
        body: { newStatus: "LOST" },
      }),
    ).rejects.toThrow();
  });
});
