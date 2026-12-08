import { z } from 'zod';

export const scriptureImportConfirmationSchema = z.object({
  confirm: z.literal(true),
}).strict();
