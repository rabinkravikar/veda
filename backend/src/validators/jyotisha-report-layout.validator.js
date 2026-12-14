import { z } from 'zod';

export const jyotishaReportLayoutUpdateSchema = z.object({
  chartLayout: z.enum(['north_indian', 'south_indian']),
}).strict();
