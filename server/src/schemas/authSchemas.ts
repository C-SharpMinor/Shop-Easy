import { z } from 'zod';

export const PIN_REGEX = /^\d{6}$/;

export const adminLoginBodySchema = z.object({
  pin: z.string().trim().regex(PIN_REGEX, 'PIN must be exactly 6 digits'),
});

export type AdminLoginBody = z.infer<typeof adminLoginBodySchema>;
