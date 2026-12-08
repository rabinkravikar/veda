import { z } from 'zod';
import { CONTENT_TAXONOMY_LEVELS } from '../models/ContentTaxonomyNode.model.js';

const localizedSchema = z.object({
  en: z.string().trim().min(1).max(240),
  ne: z.string().max(240).optional().default(''),
  hi: z.string().max(240).optional().default(''),
  sa: z.string().max(240).optional().default(''),
}).strict();

const localizedDescriptionSchema = z.object({
  en: z.string().max(2000).optional().default(''),
  ne: z.string().max(2000).optional().default(''),
  hi: z.string().max(2000).optional().default(''),
  sa: z.string().max(2000).optional().default(''),
}).strict();

const slugSchema = z.string().trim().toLowerCase().min(2).max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may contain lowercase letters, numbers, and single hyphens only');

export const createContentTaxonomyNodeSchema = z.object({
  slug: slugSchema,
  level: z.enum(CONTENT_TAXONOMY_LEVELS),
  name: localizedSchema,
  description: localizedDescriptionSchema.optional().default({}),
  parentId: z.string().trim().min(1).max(120).nullable().optional().default(null),
  order: z.number().int().min(0).max(1000000000).optional(),
  isActive: z.boolean().optional().default(true),
}).strict();

export const updateContentTaxonomyNodeSchema = z.object({
  slug: slugSchema.optional(),
  name: localizedSchema.optional(),
  description: localizedDescriptionSchema.optional(),
  parentId: z.string().trim().min(1).max(120).nullable().optional(),
  order: z.number().int().min(0).max(1000000000).optional(),
  isActive: z.boolean().optional(),
}).strict();

export const reorderContentTaxonomySchema = z.object({
  level: z.enum(CONTENT_TAXONOMY_LEVELS),
  parentId: z.string().trim().min(1).max(120).nullable(),
  orderedIds: z.array(z.string().trim().min(1).max(120)).min(1),
}).strict();
