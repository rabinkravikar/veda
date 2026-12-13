import { z } from 'zod';
import { FOOTER_NAVIGATION_IDS, NAVIGATION_ORDER_IDS, isFooterNavigationId, isValidNavigationStructure } from '../config/navigation-structure.js';

const orderSchema = (ids) => z.array(z.enum(ids))
  .length(ids.length)
  .refine((order) => new Set(order).size === ids.length && ids.every((id) => order.includes(id)), 'Every allowed menu item must appear exactly once.');

const footerSectionSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9-]{1,39}$/),
  title: z.object({
    en: z.string().trim().min(1).max(80), ne: z.string().trim().min(1).max(80),
    hi: z.string().trim().min(1).max(80), sa: z.string().trim().min(1).max(80),
  }).strict(),
  itemIds: z.array(z.string().max(174).refine(isFooterNavigationId, 'Footer link must be a built-in page or a safe Website Page ID.')).min(1).max(200),
}).strict();
const footerSectionsSchema = z.array(footerSectionSchema).min(1).max(8)
  .refine((sections) => new Set(sections.map((section) => section.id)).size === sections.length, 'Footer section IDs must be unique.')
  .refine((sections) => {
    const ids = sections.flatMap((section) => section.itemIds);
    return new Set(ids).size === ids.length;
  }, 'Each footer link can appear only once.');

const structureSchema = z.object({
  headerOrder: orderSchema(NAVIGATION_ORDER_IDS.headerOrder),
  knowledgeOrder: orderSchema(NAVIGATION_ORDER_IDS.knowledgeOrder),
  servicesOrder: orderSchema(NAVIGATION_ORDER_IDS.servicesOrder),
  sidebarOrder: orderSchema(NAVIGATION_ORDER_IDS.sidebarOrder),
  footerSections: footerSectionsSchema,
}).strict().refine(isValidNavigationStructure, 'Navigation structure contains an invalid order, footer section, or unapproved internal link.');

export const updateNavigationConfigSchema = z.object({
  structure: structureSchema,
}).strict();
