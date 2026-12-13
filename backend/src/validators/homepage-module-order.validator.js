import { z } from 'zod';
import { HOMEPAGE_MODULE_IDS, isValidHomepageModuleOrder, isValidHomepageModuleVisibility } from '../config/homepage-modules.js';

const moduleOrder = z.array(z.enum(HOMEPAGE_MODULE_IDS))
  .length(HOMEPAGE_MODULE_IDS.length)
  .refine(isValidHomepageModuleOrder, 'Every homepage module must appear exactly once.');

const visibleModuleIds = z.array(z.enum(HOMEPAGE_MODULE_IDS))
  .max(HOMEPAGE_MODULE_IDS.length)
  .refine(isValidHomepageModuleVisibility, 'Visible modules must be unique allowlisted homepage module IDs.')
  .optional();

export const updateHomepageModuleOrderSchema = z.object({
  moduleOrder,
  visibleModuleIds,
}).strict();
