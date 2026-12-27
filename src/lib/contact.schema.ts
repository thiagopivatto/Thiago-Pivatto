import { z } from 'zod';

export const CONTACT_MIN_SUBMIT_MS = 3000;

export const contactValidationKeys = ['name', 'email', 'company', 'message', 'form'] as const;
export type ContactValidationKey = (typeof contactValidationKeys)[number];

export const ContactFieldsSchema = z.object({
  name: z
    .string({ required_error: 'name', invalid_type_error: 'name' })
    .trim()
    .min(2, 'name')
    .max(80, 'name'),
  email: z
    .string({ required_error: 'email', invalid_type_error: 'email' })
    .trim()
    .email('email')
    .max(200, 'email'),
  company: z.string({ invalid_type_error: 'company' }).trim().max(120, 'company').optional(),
  message: z
    .string({ required_error: 'message', invalid_type_error: 'message' })
    .trim()
    .min(20, 'message')
    .max(2000, 'message'),
});

export const ContactBodySchema = ContactFieldsSchema.extend({
  website: z.string().optional(),
  startedAt: z.number().int().positive(),
  elapsedMs: z.number().int().nonnegative().optional(),
  submissionId: z.string().uuid().optional(),
  turnstileToken: z.string().optional(),
});

export type ContactBody = z.infer<typeof ContactBodySchema>;

export function getContactValidationErrors(issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey> }>): Partial<Record<ContactValidationKey, ContactValidationKey>> {
  const errors: Partial<Record<ContactValidationKey, ContactValidationKey>> = {};
  for (const issue of issues) {
    const field = issue.path[0];
    const key: ContactValidationKey =
      field === 'name' || field === 'email' || field === 'company' || field === 'message'
        ? field
        : 'form';
    errors[key] = key;
  }
  return errors;
}

export function sanitizeText(value: string): string {
  return value
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
}
