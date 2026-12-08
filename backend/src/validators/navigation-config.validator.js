import { z } from 'zod';
import { NAVIGATION_ORDER_IDS, isValidNavigationStructure } from '../config/navigation-structure.js';

const orderSchema = (ids) => z.array(z.enum(ids))
  .length(ids.length)
  .refine((order) => new Set(order).size === ids.length && ids.every((id) => order.includes(id)), 'Every allowed menu item must appear exactly once.');

const structureSchema = z.object({
  headerOrder: orderSchema(NAVIGATION_ORDER_IDS.headerOrder),
  knowledgeOrder: orderSchema(NAVIGATION_ORDER_IDS.knowledgeOrder),
  servicesOrder: orderSchema(NAVIGATION_ORDER_IDS.servicesOrder),
  sidebarOrder: orderSchema(NAVIGATION_ORDER_IDS.sidebarOrder),
}).strict().refine(isValidNavigationStructure, 'Navigation structure must contain every code-defined menu item exactly once.');

export const updateNavigationConfigSchema = z.object({
  structure: structureSchema,
}).strict();
