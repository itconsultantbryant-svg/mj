import { z } from "zod";
import {
  TICKET_CATEGORY_VALUES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from "@/lib/support-tickets";

export const createSupportTicketSchema = z.object({
  category: z.enum(TICKET_CATEGORY_VALUES),
  subject: z.string().trim().min(4, "Add a short subject").max(140),
  description: z
    .string()
    .trim()
    .min(10, "Describe what happened in at least 10 characters")
    .max(4000),
  orderId: z.string().trim().min(1).max(80).nullable().optional(),
  attachments: z.array(z.string()).max(10).optional(),
});

export const supportMessageSchema = z.object({
  body: z.string().trim().min(1, "Write a message").max(4000),
  attachments: z.array(z.string()).max(10).optional(),
  isInternal: z.boolean().optional(),
});

export const adminSupportTicketPatchSchema = z
  .object({
    status: z.enum(TICKET_STATUSES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    assignedTo: z.string().trim().max(160).nullable().optional(),
    resolution: z.string().trim().max(2000).nullable().optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.priority !== undefined ||
      data.assignedTo !== undefined ||
      data.resolution !== undefined,
    { message: "Nothing to update" },
  );

export const ticketRatingSchema = z.object({
  satisfactionRating: z.coerce.number().int().min(1).max(5),
});
