import { describe, it, expect } from "vitest";
import {
  registerUserSchema,
  loginUserSchema,
} from "@/modules/auth/auth.validator.js";
import {
  createAppointmentSchema,
  appointmentIdParamSchema,
} from "@/modules/appointments/appointment.validator.js";
import { createBloodRequestSchema } from "@/modules/blood-request/bloodRequest.validator.js";
import { updateHospitalSchema } from "@/modules/hospital/hospital.validator.js";
import { updateBloodUnitStatusSchema } from "@/modules/blood-units/bloodUnit.validator.js";

describe("registerUserSchema", () => {
  const valid = {
    name: "Arya Stark",
    email: "Arya@Example.COM",
    password: "Str0ng!Pass",
    gender: "female",
    dateOfBirth: "2000-01-01",
    bloodGroup: "O+",
    phoneNo: "9876543210",
  };

  it("accepts a valid registration and normalizes email to lowercase", async () => {
    const parsed = await registerUserSchema.parseAsync({ body: valid });
    expect(parsed.body.email).toBe("arya@example.com");
  });

  it("rejects a short name", async () => {
    await expect(
      registerUserSchema.parseAsync({ body: { ...valid, name: "Al" } }),
    ).rejects.toThrow();
  });

  it("rejects a weak password", async () => {
    await expect(
      registerUserSchema.parseAsync({ body: { ...valid, password: "short" } }),
    ).rejects.toThrow();
  });

  it("rejects a future date of birth", async () => {
    await expect(
      registerUserSchema.parseAsync({
        body: { ...valid, dateOfBirth: "2099-01-01" },
      }),
    ).rejects.toThrow();
  });

  it("rejects an invalid blood group", async () => {
    await expect(
      registerUserSchema.parseAsync({ body: { ...valid, bloodGroup: "XX" } }),
    ).rejects.toThrow();
  });

  it("rejects a phone number shorter than 10 digits", async () => {
    await expect(
      registerUserSchema.parseAsync({
        body: { ...valid, phoneNo: "123456789" },
      }),
    ).rejects.toThrow();
  });

  it("requires phoneNo", async () => {
    const { phoneNo, ...rest } = valid;
    await expect(
      registerUserSchema.parseAsync({ body: rest }),
    ).rejects.toThrow();
  });
});

describe("loginUserSchema", () => {
  it("accepts valid credentials and lowercases email", async () => {
    const parsed = await loginUserSchema.parseAsync({
      body: { email: "USER@Example.COM", password: "Str0ng!Pass" },
    });
    expect(parsed.body.email).toBe("user@example.com");
  });

  it("rejects a short password", async () => {
    await expect(
      loginUserSchema.parseAsync({
        body: { email: "a@b.com", password: "short" },
      }),
    ).rejects.toThrow();
  });
});

describe("createAppointmentSchema", () => {
  it("accepts a valid appointment and transforms date/time to Date objects", async () => {
    const parsed = await createAppointmentSchema.parseAsync({
      body: {
        hospitalId: "hospital-123",
        appointmentDate: "2026-01-15",
        appointmentTime: "14:30",
      },
    });
    expect(parsed.body.appointmentDate).toBeInstanceOf(Date);
    expect(parsed.body.appointmentTime).toBeInstanceOf(Date);
  });

  it("rejects a bad date format", async () => {
    await expect(
      createAppointmentSchema.parseAsync({
        body: {
          hospitalId: "hospital-123",
          appointmentDate: "15-01-2026",
          appointmentTime: "14:30",
        },
      }),
    ).rejects.toThrow();
  });

  it("rejects a bad time format", async () => {
    await expect(
      createAppointmentSchema.parseAsync({
        body: {
          hospitalId: "hospital-123",
          appointmentDate: "2026-01-15",
          appointmentTime: "14:3",
        },
      }),
    ).rejects.toThrow();
  });
});

describe("appointmentIdParamSchema", () => {
  it("accepts a UUID", async () => {
    const parsed = await appointmentIdParamSchema.parseAsync({
      params: { id: "550e8400-e29b-41d4-a716-446655440000" },
    });
    expect(parsed.params.id).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("accepts a non-UUID string ID", async () => {
    const parsed = await appointmentIdParamSchema.parseAsync({
      params: { id: "seed-appt-001" },
    });
    expect(parsed.params.id).toBe("seed-appt-001");
  });
});

describe("createBloodRequestSchema", () => {
  it("accepts a valid blood request", async () => {
    const parsed = await createBloodRequestSchema.parseAsync({
      body: {
        bloodGroup: "O-",
        unitsRequired: 3,
        priority: "HIGH",
        reason: "Emergency surgery — trauma patient",
      },
    });
    expect(parsed.body.bloodGroup).toBe("O-");
    expect(parsed.body.unitsRequired).toBe(3);
  });

  it("rejects zero units", async () => {
    await expect(
      createBloodRequestSchema.parseAsync({
        body: {
          bloodGroup: "O-",
          unitsRequired: 0,
          priority: "LOW",
          reason: "some reason here",
        },
      }),
    ).rejects.toThrow();
  });

  it("rejects a reason that is too short", async () => {
    await expect(
      createBloodRequestSchema.parseAsync({
        body: {
          bloodGroup: "O-",
          unitsRequired: 1,
          priority: "LOW",
          reason: "ab",
        },
      }),
    ).rejects.toThrow();
  });
});

describe("updateHospitalSchema", () => {
  it("accepts an address update", async () => {
    const parsed = await updateHospitalSchema.parseAsync({
      body: { address: "123 Main St" },
    });
    expect(parsed.body.address).toBe("123 Main St");
  });

  it("rejects a name shorter than 3 characters", async () => {
    await expect(
      updateHospitalSchema.parseAsync({ body: { name: "AB" } }),
    ).rejects.toThrow();
  });

  it("rejects an invalid email", async () => {
    await expect(
      updateHospitalSchema.parseAsync({ body: { email: "not-an-email" } }),
    ).rejects.toThrow();
  });
});

describe("updateBloodUnitStatusSchema", () => {
  it("accepts valid statuses", async () => {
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

  it("rejects invalid statuses", async () => {
    await expect(
      updateBloodUnitStatusSchema.parseAsync({
        body: { newStatus: "INVALID" },
      }),
    ).rejects.toThrow();
  });
});
