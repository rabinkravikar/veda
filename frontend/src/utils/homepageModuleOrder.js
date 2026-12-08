const moduleId = (module) => {
  const id = typeof module?.id === 'string' ? module.id.trim() : '';
  if (id) return id;
  const route = String(module?.to || '');
  return route.startsWith('/') ? route.slice(1) : '';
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
