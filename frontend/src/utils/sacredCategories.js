export const buildSacredCategoryChoices = (legacyCategories = [], managedCategories = [], existingValue = '') => {
  const choices = new Map();
  for (const category of [...legacyCategories, ...(Array.isArray(managedCategories) ? managedCategories : [])]) {
    const value = String(typeof category === 'string' ? category : (category?.value ?? category?.label ?? '')).trim();
    if (!value) continue;
    const key = value.toLocaleLowerCase();
    if (!choices.has(key)) choices.set(key, {
      value,
      label: typeof category === 'string' ? value : String(category?.label || value),
      source: typeof category === 'string' ? 'standard' : category?.source || 'taxonomy',
    });
  }
  const existing = String(existingValue || '').trim();
  if (existing && !choices.has(existing.toLocaleLowerCase())) {
    choices.set(existing.toLocaleLowerCase(), { value: existing, label: existing, source: 'legacy', legacy: true });
  }
  return [...choices.values()];
};

export const buildWorkspaceScopedSacredCategoryChoices = ({
  legacyCategories = [],
  managedCategories = [],
  managedWorkspaceId = '',
  workspaceId = '',
  existingValue = '',
  existingWorkspaceId = '',
} = {}) => {
  const hasWorkspace = Boolean(workspaceId);
  return buildSacredCategoryChoices(
    legacyCategories,
    hasWorkspace && managedWorkspaceId === workspaceId ? managedCategories : [],
    hasWorkspace && existingWorkspaceId === workspaceId ? existingValue : '',
  );
};
