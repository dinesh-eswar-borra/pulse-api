import { isAllowedHostname } from "../utils/networkPolicy.js";
import { z } from "zod";

const urlSchema = z.string().trim().max(2048).url().refine(
  (value) => {
    try {
      const url = new URL(value);
      return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password &&
        isAllowedHostname(url.hostname) &&
        (
          !url.port ||
          (url.protocol === "http:" && url.port === "80") ||
          (url.protocol === "https:" && url.port === "443")
        )
      );
    } catch {
      return false;
    }
  },
  "Only public HTTP and HTTPS URLs on standard ports without credentials are allowed"
);

export const createEndpointSchema = z.object({
  name: z.string().trim().min(2).max(100),
  url: urlSchema,
  description: z.string().trim().max(500).default(""),
  intervalMinutes: z.union([
    z.literal(1),
    z.literal(5),
    z.literal(15),
  ]).default(5),
}).strict();

export const updateEndpointSchema =
  createEndpointSchema.partial().extend({
    confirmUrlChange: z.boolean().optional(),
  }).strict();

export type CreateEndpointInput =
  z.infer<typeof createEndpointSchema>;

export type UpdateEndpointInput =
  z.infer<typeof updateEndpointSchema>;
