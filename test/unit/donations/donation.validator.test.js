import { describe, it, expect } from "vitest";
import {
  createAppointmentDonationSchema,
  createCampaignDonationSchema,
} from "@/modules/donations/donation.validator.js";

const appointmentId = "550e8400-e29b-41d4-a716-446655440000";
const registrationId = "660e8400-e29b-41d4-a716-446655440000";

const validBody = {
  donationDate: "2026-12-01",
  bloodGroup: "O+",
  volume: 450,
};

describe("createAppointmentDonationSchema", () => {
  it("accepts a valid donation and defaults status to COMPLETED", async () => {
    const parsed = await createAppointmentDonationSchema.parseAsync({
      params: { appointmentId },
      body: validBody,
    });

    expect(parsed.body.donationDate).toBeInstanceOf(Date);
    expect(parsed.body.bloodGroup).toBe("O+");
    expect(parsed.body.status).toBe("COMPLETED");
  });

  it("accepts an explicit REJECTED status", async () => {
    const parsed = await createAppointmentDonationSchema.parseAsync({
      params: { appointmentId },
      body: { ...validBody, status: "REJECTED" },
    });

    expect(parsed.body.status).toBe("REJECTED");
  });

  it("accepts a non-UUID appointment id", async () => {
    const parsed = await createAppointmentDonationSchema.parseAsync({
      params: { appointmentId: "seed-appt-001" },
      body: validBody,
    });
    expect(parsed.params.appointmentId).toBe("seed-appt-001");
  });

  it("rejects a bad date format", async () => {
    await expect(
      createAppointmentDonationSchema.parseAsync({
        params: { appointmentId },
        body: { ...validBody, donationDate: "01-12-2026" },
      }),
    ).rejects.toThrow();
  });

  it("rejects an invalid blood group", async () => {
    await expect(
      createAppointmentDonationSchema.parseAsync({
        params: { appointmentId },
        body: { ...validBody, bloodGroup: "Z+" },
      }),
    ).rejects.toThrow();
  });

  it("rejects zero or negative volume", async () => {
    await expect(
      createAppointmentDonationSchema.parseAsync({
        params: { appointmentId },
        body: { ...validBody, volume: 0 },
      }),
    ).rejects.toThrow();
  });
});

describe("createCampaignDonationSchema", () => {
  it("accepts a valid campaign donation", async () => {
    const parsed = await createCampaignDonationSchema.parseAsync({
      params: { registrationId },
      body: validBody,
    });

    expect(parsed.body.status).toBe("COMPLETED");
  });

  it("accepts a non-UUID registration id", async () => {
    const parsed = await createCampaignDonationSchema.parseAsync({
      params: { registrationId: "seed-reg-001" },
      body: validBody,
    });
    expect(parsed.params.registrationId).toBe("seed-reg-001");
  });

  it("rejects an unsupported status", async () => {
    await expect(
      createCampaignDonationSchema.parseAsync({
        params: { registrationId },
        body: { ...validBody, status: "PENDING" },
      }),
    ).rejects.toThrow();
  });
});
