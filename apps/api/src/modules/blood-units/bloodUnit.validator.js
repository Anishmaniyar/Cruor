import { z } from "zod";

export const updateBloodUnitStatusSchema = z.object({
  body: z.object({
    // Checks that the status is a string AND matches one of the supported states
    newStatus: z.enum(
      [
        "AVAILABLE",
        "RESERVED",
        "TRANSFERRED",
        "USED",
        "EXPIRED",
        "REJECTED",
      ],
      {
        errorMap: () => ({ message: "Invalid status value provided." }),
      },
    ),
  }),
});

// 3. Pagination and filtering schema for listing blood units
export const listBloodUnitsSchema = z.object({
  query: z.object({
    page: z.string().default("1").transform((val) => parseInt(val)),
    limit: z
      .string()
      .default("10")
      .transform((val) => Math.min(parseInt(val), 50)),
    bloodGroup: z.string().optional(),
    status: z.string().optional(),
  }),
});
