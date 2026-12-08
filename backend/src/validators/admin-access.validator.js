import { z } from 'zod';

const uniqueStringList = z.array(z.string().min(1).max(80)).max(100).refine((items) => new Set(items).size === items.length, 'Values must be unique.');

export const adminAccessAssignmentSchema = z.object({
  workspaceIds: uniqueStringList,
  permissionIds: uniqueStringList,
}).strict();
