import { z } from 'zod';

export const ContactBodySchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(200),
  company: z.string().trim().max(120).optional(),
  message: z.string().trim().min(20).max(2000),
  website: z.string().optional(),
  startedAt: z.number().int().positive(),
  turnstileToken: z.string().optional(),
});

export type ContactBody = z.infer<typeof ContactBodySchema>;

export function sanitizeText(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
}
