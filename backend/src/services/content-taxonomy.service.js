import { isMongoConnected } from '../config/db.js';
import { ContentTaxonomyNode } from '../models/ContentTaxonomyNode.model.js';
import { memoryStore } from '../utils/seedData.js';
import { MANTRA_CATEGORIES } from '../models/Mantra.model.js';
import { PUJA_CATEGORIES } from '../models/PujaProcedure.model.js';
import { ApiError } from '../utils/ApiError.js';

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
export const ASTROLOGY_ROOT_SLUGS = new Set(['astrology', 'astrology-jyotisha', 'astrology-knowledge', 'vedic-astrology', 'jyotish', 'jyotish-knowledge', 'jyotish-shastra', 'jyotisha', 'jyotisha-knowledge', 'jyotisha-shastra']);

export const isAstrologyTaxonomyNode = (node, nodes = []) => {
  if (!node) return false;
  const byId = new Map(nodes.map((candidate) => [taxonomyId(candidate), candidate]));
  const visited = new Set();
  let current = node;
  while (current) {
    const id = taxonomyId(current);
    if (visited.has(id)) return false;
    visited.add(id);
    if (current.level === 'section') return ASTROLOGY_ROOT_SLUGS.has(String(current.slug || '').toLowerCase());
    current = byId.get(taxonomyParentId(current));
  }
  return false;
};

export const isAstrologyTaxonomyPath = (path = []) => path?.[0]?.level === 'section'
  && ASTROLOGY_ROOT_SLUGS.has(String(path[0].slug || '').toLowerCase());

export const isAstrologyTaxonomyArticle = (article = {}) => article.moduleType === 'astrology_knowledge' || article.newsLane === 'astrology_news';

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

export const buildBhajanCategoryOptions = (nodes = []) => {
  const byId = new Map((nodes || []).map((node) => [taxonomyId(node), node]));
  const options = (nodes || []).filter((node) => {
    if (node.level !== 'category' || node.isActive === false) return false;
    const subsection = byId.get(taxonomyParentId(node));
    const section = subsection && byId.get(taxonomyParentId(subsection));
    return subsection?.level === 'subsection'
      && subsection.slug === 'language-category'
      && subsection.isActive !== false
      && section?.level === 'section'
      && section.slug === 'bhajans'
      && section.isActive !== false;
  }).map((node) => ({
    value: String(node.name?.en || '').trim(),
    label: String(node.name?.en || '').trim(),
    taxonomyNodeId: taxonomyId(node),
    source: 'taxonomy',
    order: Number(node.order) || 0,
  })).filter((option) => option.value && option.value.length <= 120)
    .sort((a, b) => a.order - b.order || a.value.localeCompare(b.value));
  const seen = new Set();
  return options.filter((option) => {
    const key = option.value.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(({ order, ...option }) => option);
};

export const DEFAULT_BHAJAN_CATEGORIES = Object.freeze([
  'Nepali Bhajan',
  'Hindi Bhajan',
  'Other Bhajan',
]);

export const buildBhajanCategoryOptionList = (nodes = []) => {
  const options = DEFAULT_BHAJAN_CATEGORIES.map((value) => ({ value, label: value, source: 'standard' }));
  const seen = new Set(options.map((option) => option.value.toLocaleLowerCase()));
  for (const option of buildBhajanCategoryOptions(nodes)) {
    const key = option.value.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    options.push(option);
  }
  return options;
};

const SACRED_CATEGORY_BRANCHES = Object.freeze({
  mantras: { sectionSlugs: ['mantras'], legacy: MANTRA_CATEGORIES },
  'puja-procedures': { sectionSlugs: ['puja-procedures', 'pujas', 'puja'], legacy: PUJA_CATEGORIES },
});
export const buildSacredCategoryOptions = (nodes = [], workspaceId) => {
  const branch = SACRED_CATEGORY_BRANCHES[String(workspaceId || '')];
  if (!branch) return [];
  const byId = new Map((nodes || []).map((node) => [taxonomyId(node), node]));
  return (nodes || []).filter((node) => {
    if (node.level !== 'category' || node.isActive === false) return false;
    const subsection = byId.get(taxonomyParentId(node));
    const section = subsection && byId.get(taxonomyParentId(subsection));
    return subsection?.level === 'subsection'
      && subsection.isActive !== false
      && section?.level === 'section'
      && section.isActive !== false
      && branch.sectionSlugs.includes(String(section.slug || '').toLowerCase());
  }).map((node) => ({
    value: String(node.name?.en || '').trim(),
    label: String(node.name?.en || '').trim(),
    taxonomyNodeId: taxonomyId(node),
    source: 'taxonomy',
    order: Number(node.order) || 0,
  })).filter((option) => option.value && option.value.length <= 120)
    .sort((a, b) => a.order - b.order || a.value.localeCompare(b.value))
    .filter((option, index, options) => options.findIndex((candidate) => candidate.value.toLocaleLowerCase() === option.value.toLocaleLowerCase()) === index)
    .map(({ order, ...option }) => option);
};
export const sacredCategoryChoices = (nodes = [], workspaceId) => {
  const branch = SACRED_CATEGORY_BRANCHES[String(workspaceId || '')];
  if (!branch) return [];
  const choices = branch.legacy.map((value) => ({ value, label: value, source: 'standard' }));
  const seen = new Set(choices.map((option) => option.value.toLocaleLowerCase()));
  return [...choices, ...buildSacredCategoryOptions(nodes, workspaceId).filter((option) => {
    const key = option.value.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  })];
};

export const getActiveTaxonomyTopic = async (topicId) => {
  const nodes = await listContentTaxonomyNodes();
  const path = buildTaxonomyPath(topicId, nodes, { requireActive: true });
  return path ? { path, contentPath: contentPathFromTaxonomy(path) } : null;
};

export const getActiveArticleTaxonomyTopic = async (topicId, article = {}) => {
  const taxonomy = await getActiveTaxonomyTopic(topicId);
  if (taxonomy && isAstrologyTaxonomyArticle(article) && !isAstrologyTaxonomyPath(taxonomy.path)) {
    throw new ApiError(403, 'Astrology content can only use topics within an Astrology taxonomy branch.');
  }
  return taxonomy;
};

export const getActiveSacredTaxonomyTopic = async (topicId, currentItem = {}) => {
  const taxonomy = await getActiveTaxonomyTopic(topicId);
  if (taxonomy && isAstrologyTaxonomyPath(taxonomy.path)
    && String(currentItem?.taxonomyTopicId || '') !== String(topicId)) {
    throw new ApiError(403, 'Sacred content cannot be assigned to topics within an Astrology taxonomy branch.');
  }
  return taxonomy;
};
