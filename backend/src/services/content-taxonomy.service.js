import { isMongoConnected } from '../config/db.js';
import { ContentTaxonomyNode } from '../models/ContentTaxonomyNode.model.js';
import { memoryStore } from '../utils/seedData.js';

export const TAXONOMY_LEVELS = ['section', 'subsection', 'category', 'subcategory', 'topic'];
export const TAXONOMY_PARENT_LEVEL = Object.freeze({
  section: null,
  subsection: 'section',
  category: 'subsection',
  subcategory: 'category',
  topic: 'subcategory',
});

export const taxonomyId = (value) => String(value?._id ?? value?.id ?? value ?? '');
export const taxonomyParentId = (node) => node?.parentId == null || node.parentId === '' ? null : String(node.parentId);

export const listContentTaxonomyNodes = async () => {
  if (isMongoConnected()) return ContentTaxonomyNode.find({}).lean();
  return memoryStore.contentTaxonomyNodes;
};

export const findContentTaxonomyNode = async (id) => {
  if (isMongoConnected()) {
    if (!/^[0-9a-fA-F]{24}$/.test(String(id))) return null;
    return ContentTaxonomyNode.findById(id);
  }
  return memoryStore.contentTaxonomyNodes.find((node) => taxonomyId(node) === String(id)) || null;
};

export const buildTaxonomyPath = (topicId, nodes, { requireActive = false } = {}) => {
  if (!topicId) return null;
  const byId = new Map((nodes || []).map((node) => [taxonomyId(node), node]));
  let current = byId.get(String(topicId));
  if (!current || current.level !== 'topic') return null;
  const reversePath = [];
  for (let index = TAXONOMY_LEVELS.length - 1; index >= 0; index -= 1) {
    const expectedLevel = TAXONOMY_LEVELS[index];
    if (!current || current.level !== expectedLevel || (requireActive && current.isActive === false)) return null;
    reversePath.push(current);
    if (index === 0) {
      if (taxonomyParentId(current) !== null) return null;
    } else {
      const parentId = taxonomyParentId(current);
      if (!parentId) return null;
      current = byId.get(parentId);
    }
  }
  return reversePath.reverse();
};

export const contentPathFromTaxonomy = (path) => {
  const fieldByLevel = {
    section: 'section',
    subsection: 'subsection',
    category: 'category',
    subcategory: 'subcategory',
    topic: 'topic',
  };
  return Object.fromEntries((path || []).map((node) => [fieldByLevel[node.level], String(node.name?.en || '')]));
};

export const localizedTaxonomyPath = (path) => (path || []).map((node) => ({
  level: node.level,
  name: {
    en: String(node.name?.en || ''),
    ne: String(node.name?.ne || ''),
    hi: String(node.name?.hi || ''),
    sa: String(node.name?.sa || ''),
  },
}));

export const getActiveTaxonomyTopic = async (topicId) => {
  const nodes = await listContentTaxonomyNodes();
  const path = buildTaxonomyPath(topicId, nodes, { requireActive: true });
  return path ? { path, contentPath: contentPathFromTaxonomy(path) } : null;
};
