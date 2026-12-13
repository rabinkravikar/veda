const moduleId = (module) => {
  const id = typeof module?.id === 'string' ? module.id.trim() : '';
  if (id) return id;
  const route = String(module?.to || '');
  return route.startsWith('/') ? route.slice(1) : '';
};

export const applyHomepageModuleVisibility = (modules, visibleModuleIds, configuredModuleIds) => {
  const available = Array.isArray(modules) ? modules : [];
  if (!Array.isArray(visibleModuleIds)) return [...available];
  const visible = new Set(visibleModuleIds.filter((id) => typeof id === 'string'));
  const configured = new Set(Array.isArray(configuredModuleIds)
    ? configuredModuleIds.filter((id) => typeof id === 'string')
    : available.map(moduleId));
  return available.filter((module) => {
    const id = moduleId(module);
    return !configured.has(id) || visible.has(id);
  });
};

export const applyHomepageModuleOrder = (modules, order) => {
  const available = Array.isArray(modules) ? modules : [];
  const byId = new Map();
  available.forEach((module, index) => {
    const id = moduleId(module);
    if (id && !byId.has(id)) byId.set(id, index);
  });
  const usedIndexes = new Set();
  const ordered = [];

  for (const id of Array.isArray(order) ? order : []) {
    const index = typeof id === 'string' ? byId.get(id) : undefined;
    if (index !== undefined && !usedIndexes.has(index)) {
      ordered.push(available[index]);
      usedIndexes.add(index);
    }
  }
  available.forEach((module, index) => { if (!usedIndexes.has(index)) ordered.push(module); });
  return ordered;
};
