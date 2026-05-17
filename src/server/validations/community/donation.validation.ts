import { z } from "zod";

export const createDonationSchema = z.object({
  body: z
    .object({
      fullName: z.string().trim().min(1, "Full name is required"),
      email: z.email("Valid email is required"),
      phone: z.string().trim().min(1, "Phone number is required"),
      currency: z.string().trim().min(1, "Currency is required"),
      amount: z.number().nonnegative("Donation amount cannot be negative"),
      paymentMethod: z.enum(["mobile_money", "bank_transfer", "cash", "card"]),
      provider: z.enum([
        "airtel_money",
        "mpamba",
        "bank",
        "visa",
        "mastercard",
        "other",
      ]),
      transactionRef: z.string().trim().optional().nullable(),
      purpose: z.string().trim().optional().nullable(),
      notes: z.string().trim().optional().nullable(),
    })
    .superRefine((data, ctx) => {
      if (data.amount === 0) {
        ctx.addIssue({
          code: "custom",
          message: "Donation amount must be greater than 0",
          path: ["amount"],
        });
      }
    }),
});

export const updateDonationSchema = z.object({
  body: z.object({
    status: z
      .enum(["pending", "confirmed", "failed", "rejected", "refunded"])
      .optional(),
    notes: z.string().trim().optional().nullable(),
  }),
  params: z.object({
    id: z.string().trim().min(1, "Donation id is required"),
  }),
});

export const txRefSchema = z.object({
  params: z.object({
    txRef: z.string().trim().min(1, "Transaction reference is required"),
  }),
});

export type CreateDonationDTO = z.infer<typeof createDonationSchema>["body"];
export type UpdateDonationDTO = z.infer<typeof updateDonationSchema>["body"];
