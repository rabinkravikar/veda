import { z } from 'zod';
import { HOMEPAGE_MODULE_IDS, isValidHomepageModuleOrder } from '../config/homepage-modules.js';

const moduleOrder = z.array(z.enum(HOMEPAGE_MODULE_IDS))
  .length(HOMEPAGE_MODULE_IDS.length)
  .refine(isValidHomepageModuleOrder, 'Every homepage module must appear exactly once.');

export const updateHomepageModuleOrderSchema = z.object({
  moduleOrder,
}).strict();
