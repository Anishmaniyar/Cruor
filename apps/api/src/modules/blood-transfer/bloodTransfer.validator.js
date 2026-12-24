import { z } from "zod";

export const cancelTransferSchema = z.object({
  params: z.object({
    id: z.string("Invalid transfer ID"),
  }),
});

export const createBloodTransferSchema = z.object({
  body: z.object({
    requestId: z.string("Invalid blood request ID"),
  }),
});

export const updateTransferStatusSchema = z.object({
  params: z.object({
    id: z.string("Invalid transfer ID"),
  }),
  body: z.object({
    status: z.enum(["PENDING", "DISPATCHED", "RECEIVED", "COMPLETED", "CANCELLED"]),
  }),
});