import { z } from "zod";

export const feedbackTopicSchema = z.enum(["cleanliness", "scent", "punctuality", "service"]);
export type FeedbackTopic = z.infer<typeof feedbackTopicSchema>;

export const submitFeedbackInput = z.object({
  /** The tracking code from the customer's own link. */
  code: z.string().max(64),
  rating: z.int("Pilih jumlah bintang.").min(1, "Pilih jumlah bintang.").max(5),
  topics: z.array(feedbackTopicSchema).max(4),
  comment: z
    .string()
    .trim()
    .max(1000, "Ceritanya terlalu panjang. Paling banyak 1.000 huruf.")
    .transform((value) => value || null)
    .nullable(),
});
export type SubmitFeedbackInput = z.output<typeof submitFeedbackInput>;

/** One or two stars means someone should call this customer. */
export const FOLLOW_UP_RATING = 2;

export const feedbackItemSchema = z.object({
  id: z.uuid(),
  orderId: z.uuid(),
  orderNumber: z.string(),
  customer: z.object({ name: z.string(), whatsapp: z.string() }),
  rating: z.int(),
  topics: z.array(feedbackTopicSchema),
  comment: z.string().nullable(),
  submittedAt: z.iso.datetime(),
  needsFollowUp: z.boolean(),
  resolvedBy: z.string().nullable(),
});
export type FeedbackItem = z.infer<typeof feedbackItemSchema>;

export const feedbackInboxSchema = z.object({
  timeZone: z.string(),
  items: z.array(feedbackItemSchema),
});
