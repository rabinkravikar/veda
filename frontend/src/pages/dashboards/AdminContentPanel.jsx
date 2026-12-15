import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { contentService } from '../../services/contentService.js';
import { apiClient } from '../../services/api.js';
import { formatPublicationDate } from '../../utils/publicationDate.js';
import { createAndPublishArticle } from '../../utils/articlePublishing.js';
import { canReadAstrologyNewsWorkspace, canReadAstrologyWorkspace, hasAdminArticleAction, hasAdminContentPermission } from './adminDashboardNavigation.js';
import AdminContentListControls from '../../components/admin/AdminContentListControls.jsx';
import LocalMediaUpload from '../../components/common/LocalMediaUpload.jsx';
import RichTextEditor from '../../components/common/RichTextEditor.jsx';

const LANGUAGES = [['en', 'English'], ['ne', 'Nepali'], ['hi', 'Hindi'], ['sa', 'Sanskrit']];
const PATH_LEVELS = [['section', 'Section'], ['subsection', 'Subsection'], ['category', 'Taxonomy category'], ['subcategory', 'Subcategory'], ['topic', 'Topic']];
const NEWS_LANES = [['religious_news', 'Dharmik News'], ['astrology_news', 'Astrology News']];
const NEWS_LANE_LABELS = Object.fromEntries(NEWS_LANES);
const JYOTISHA_TYPE_OPTIONS = [
  ['general', 'General'], ['system', 'Astrology system'], ['methodology', 'Methodology'], ['planet', 'Planet'],
  ['rashi', 'Rashi / sign'], ['house', 'House'], ['nakshatra', 'Nakshatra'], ['pada', 'Nakshatra pada'], ['divisional_chart', 'Divisional chart'],
  ['yoga', 'Yoga'], ['dosha', 'Dosha'], ['other', 'Other'],
];
const blankLocalized = () => Object.fromEntries(LANGUAGES.map(([code]) => [code, '']));
const blankPath = () => Object.fromEntries(PATH_LEVELS.map(([key]) => [key, '']));
const blankJyotishaDetails = () => ({ systemName: '', methodologyName: '', subjectName: '', houseNumber: '', padaNumber: '', vargaNumber: '' });
const blankJivanLifeEvent = () => ({ date: '', place: blankLocalized(), sourceReferencesText: '' });
const blankJivanDarshanProfile = () => ({ displayName: blankLocalized(), alternateNames: blankLocalized(), biography: blankLocalized(), tradition: blankLocalized(), lineage: blankLocalized(), birth: blankJivanLifeEvent(), death: blankJivanLifeEvent() });
const blankRights = () => ({ basis: 'unknown', translator: '', rightsHolder: '', sourceReference: '', publicDomainBasis: '', licenseName: '', licenseUrl: '', permissionReference: '' });
const localDateTimeInput = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const suggestedScheduleTime = () => localDateTimeInput(new Date(Date.now() + 5 * 60_000));
const blankKnowledgeDetails = () => ({
  media: { imageUrl: '', imageRights: blankRights(), videoUrl: '', videoRights: blankRights(), audioUrl: '', audioRights: blankRights(), pdfUrl: '', pdfRights: blankRights() },
  course: { title: '', format: 'none', lessons: [] },
});
const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const emptyDraft = () => ({
  title: blankLocalized(), subtitle: blankLocalized(), description: blankLocalized(), summary: blankLocalized(), body: blankLocalized(), notes: '',
  bodyFormat: 'markdown',
  slug: '', moduleType: 'blog', jyotishaType: 'general', jyotishaDetails: blankJyotishaDetails(), jivanDarshanProfile: blankJivanDarshanProfile(), newsLane: '', categoryLabel: '', taxonomyTopicId: '', contentPath: blankPath(), tags: '',
  readingTimeMinutes: '6', publicationDate: '', coverImage: '', coverImageRights: blankRights(), knowledgeDetailsText: JSON.stringify(blankKnowledgeDetails(), null, 2), sourceReferencesText: '', contentRights: blankRights(), anyOf: ['public'], allowedUserIds: '', price: '', currency: 'USD',
  seoTitle: '', seoDescription: '', seoKeywords: '', seoCanonicalPath: '', seoIndexable: true,
});
const ACCESS_OPTIONS = [
  ['public', 'Free / public'], ['sangha', 'Sangha membership'], ['premium', 'Paid membership'],
  ['individual_purchase', 'Individual purchase (manual admin attestation only)'], ['restricted', 'Special restricted access'],
];
const localized = (value) => {
  const result = blankLocalized();
  if (typeof value === 'string') result.en = value;
  else if (value && typeof value === 'object') LANGUAGES.forEach(([code]) => { result[code] = value[code] || ''; });
  return result;
};
const taxonomyLabel = (node, nodes) => {
  const path = [];
  let current = node;
  for (let depth = 0; current && depth < 5; depth += 1) {
    path.unshift(current.name?.en || current.slug);
    current = nodes.find((candidate) => String(candidate._id) === String(current.parentId));
  }
  return path.join(' / ');
};

export default function AdminContentPanel({ adminAccess, isMasterAdmin = false }) {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const role = isMasterAdmin ? 'super_admin' : user?.role;
  const effectiveAccess = adminAccess === undefined ? user?.adminAccess : adminAccess;
  const hasArticleAction = (action, article = {}) => hasAdminArticleAction(role, effectiveAccess, article, action);
  const hasContentPermission = (scope, action) => hasAdminContentPermission(role, effectiveAccess, scope, action);
  const canReadAstrology = canReadAstrologyWorkspace(role, effectiveAccess);
  const canReadAstrologyNews = canReadAstrologyNewsWorkspace(role, effectiveAccess);
  const canReadAstrologyKnowledge = role === 'super_admin' || hasContentPermission('astrology-knowledge', 'read');
  const canCreateWebsitePages = role === 'super_admin';
  const canCreateAstrologyNews = hasContentPermission('astrology-news', 'create');
  const canCreateReligiousNews = hasContentPermission('religious-news', 'create');
  const canCreateJivanDarshan = hasContentPermission('articles', 'create');
  const canCreate = ['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'].some((scope) => {
    return hasContentPermission(scope, 'create');
  });
  const canEdit = ['articles', 'astrology-knowledge', 'astrology-news', 'religious-news'].some((scope) => hasContentPermission(scope, 'edit'));
  const [articles, setArticles] = useState([]);
  const [taxonomyNodes, setTaxonomyNodes] = useState([]);
  const [laneFilter, setLaneFilter] = useState('all');
  const [moduleTypeFilter, setModuleTypeFilter] = useState('all');
  const [articleSearch, setArticleSearch] = useState('');
  const [articleStatus, setArticleStatus] = useState('all');
  const [articleSort, setArticleSort] = useState('updated_desc');
  const [articlePageNumber, setArticlePageNumber] = useState(1);
  const [articlePageSize, setArticlePageSize] = useState(10);
  const [articleSearchQuery, setArticleSearchQuery] = useState('');
  const [articleRefreshKey, setArticleRefreshKey] = useState(0);
  const [articlePage, setArticlePage] = useState({ items: [], page: 1, pageSize: 10, totalItems: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [draft, setDraft] = useState(emptyDraft);
  const [error, setError] = useState('');
  const [historyFor, setHistoryFor] = useState('');
  const [revisionHistory, setRevisionHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [scheduleFor, setScheduleFor] = useState('');
  const [scheduleDateTime, setScheduleDateTime] = useState('');
  const canEditCurrentDraft = Boolean(editingId) && hasArticleAction('edit', { moduleType: draft.moduleType, newsLane: draft.newsLane });
  const canPublishNewNow = !editingId && role === 'super_admin' && (draft.newsLane === 'religious_news' || draft.moduleType === 'jivan_darshan') &&
    hasArticleAction('approve', { moduleType: draft.moduleType, newsLane: draft.newsLane }) && hasArticleAction('publish', { moduleType: draft.moduleType, newsLane: draft.newsLane });
  const showLaneFilter = (value) => {
    setLaneFilter(value);
    setModuleTypeFilter('all');
    setArticlePageNumber(1);
  };
  const showJivanDarshanFilter = () => {
    setLaneFilter('all');
    setModuleTypeFilter('jivan_darshan');
    setArticlePageNumber(1);
  };
  const showWebsitePageFilter = () => {
    setLaneFilter('all');
    setModuleTypeFilter('website_page');
    setArticlePageNumber(1);
  };

  useEffect(() => {
    const focusNewsLane = () => {
      if (window.location.hash === '#admin-astrology-news') {
        showLaneFilter('astrology_news');
      }
      if (window.location.hash === '#admin-religious-news') {
        showLaneFilter('religious_news');
      }
      if (window.location.hash === '#admin-jivan-darshan') {
        showJivanDarshanFilter();
      }
    };
    focusNewsLane();
    window.addEventListener('hashchange', focusNewsLane);
    return () => window.removeEventListener('hashchange', focusNewsLane);
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => setArticleSearchQuery(articleSearch.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [articleSearch]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      search: articleSearchQuery,
      status: articleStatus,
      sortBy: articleSort,
      page: String(articlePageNumber),
      pageSize: String(articlePageSize),
    });
    if (laneFilter === 'astrology') params.set('scope', 'astrology');
    else if (laneFilter !== 'all') params.set('newsLane', laneFilter);
    if (moduleTypeFilter !== 'all') params.set('moduleType', moduleTypeFilter);
    apiClient.get(`/admin/articles?${params.toString()}`)
      .then((response) => {
        if (!active) return;
        const records = Array.isArray(response.data) ? response.data : [];
        const pagination = response.meta?.pagination || {
          page: articlePageNumber, pageSize: articlePageSize, totalItems: records.length, totalPages: Math.max(1, Math.ceil(records.length / articlePageSize)),
        };
        setArticles(records);
        setArticlePage({ ...pagination, items: records });
        if (pagination.page !== articlePageNumber) setArticlePageNumber(pagination.page);
      })
      .catch((requestError) => {
        if (active) dispatch(showToast({ type: 'error', message: requestError.message || 'Could not load editorial drafts.' }));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.role, effectiveAccess, laneFilter, moduleTypeFilter, articleSearchQuery, articleStatus, articleSort, articlePageNumber, articlePageSize, articleRefreshKey, dispatch]);
  useEffect(() => {
    if (user?.role === 'super_admin') {
      apiClient.get('/admin/taxonomy').then((response) => setTaxonomyNodes(response.data || [])).catch(() => setTaxonomyNodes([]));
    }
  }, [user?.role]);
  const refreshArticles = () => setArticleRefreshKey((current) => current + 1);
  const setField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const setNewsLane = (value) => setDraft((current) => ({ ...current, newsLane: value, ...(value ? { moduleType: 'blog' } : {}) }));
  const creatableNewsLanes = NEWS_LANES.filter(([value]) => hasContentPermission(value === 'astrology_news' ? 'astrology-news' : 'religious-news', 'create'));
  const setKnowledgeMediaReference = (key, url) => {
    try {
      const details = JSON.parse(draft.knowledgeDetailsText || '{}');
      const media = details.media && typeof details.media === 'object' && !Array.isArray(details.media) ? details.media : {};
      setField('knowledgeDetailsText', JSON.stringify({ ...details, media: { ...media, [key]: url } }, null, 2));
    } catch { setError('Save valid structured knowledge JSON before adding a media reference.'); }
  };
  const canCreateAllArticles = hasContentPermission('articles', 'create');
  const hasGeneralArticleScope = ['read', 'create', 'edit', 'review', 'approve', 'delete', 'manage'].some((action) => hasContentPermission('articles', action));
  const visibleNewsLanes = NEWS_LANES.filter(([value]) => {
    const scope = value === 'astrology_news' ? 'astrology-news' : 'religious-news';
    return ['read', 'create', 'edit', 'review', 'approve', 'delete', 'manage'].some((action) => hasContentPermission(scope, action));
  });
  const canCreateAstrologyKnowledge = hasContentPermission('astrology-knowledge', 'create');
  const canManageGeneralArticles = ['create', 'edit'].some((action) => hasContentPermission('articles', action));
  const canManageAstrologyKnowledge = ['create', 'edit'].some((action) => hasContentPermission('astrology-knowledge', action));
  const manageableNewsLanes = NEWS_LANES.filter(([value]) => {
    const scope = value === 'astrology_news' ? 'astrology-news' : 'religious-news';
    return ['create', 'edit'].some((action) => hasContentPermission(scope, action));
  });
  const moduleOptions = canManageGeneralArticles
    ? ['blog', 'vedic_knowledge', 'astrology_knowledge', 'tantra_agama', 'yoga_meditation', 'jivan_darshan', ...(canCreateWebsitePages ? ['website_page'] : [])]
    : [...(manageableNewsLanes.length ? ['blog'] : []), ...(canManageAstrologyKnowledge ? ['astrology_knowledge'] : [])];
  const setModuleType = (value) => setDraft((current) => ({
    ...current,
    moduleType: value,
    newsLane: value === 'blog' ? (current.newsLane || (!canManageGeneralArticles ? manageableNewsLanes[0]?.[0] || '' : '')) : '',
  }));
  useEffect(() => {
    if (editingId || canCreateAllArticles) return;
    if (draft.moduleType === 'blog' && !draft.newsLane && creatableNewsLanes.length) setDraft((current) => ({ ...current, newsLane: creatableNewsLanes[0][0], moduleType: 'blog' }));
    else if (canCreateAstrologyKnowledge && !creatableNewsLanes.length && draft.moduleType !== 'astrology_knowledge') setDraft((current) => ({ ...current, moduleType: 'astrology_knowledge' }));
  }, [effectiveAccess, editingId]);
  const setLocalizedField = (key, language, value) => setDraft((current) => ({ ...current, [key]: { ...current[key], [language]: value } }));
  const setJivanLocalizedField = (key, language, value) => setDraft((current) => ({ ...current, jivanDarshanProfile: { ...current.jivanDarshanProfile, [key]: { ...current.jivanDarshanProfile[key], [language]: value } } }));
  const setJivanEventField = (eventKey, key, value) => setDraft((current) => ({ ...current, jivanDarshanProfile: { ...current.jivanDarshanProfile, [eventKey]: { ...current.jivanDarshanProfile[eventKey], [key]: value } } }));
  const setJivanEventPlace = (eventKey, language, value) => setDraft((current) => ({ ...current, jivanDarshanProfile: { ...current.jivanDarshanProfile, [eventKey]: { ...current.jivanDarshanProfile[eventKey], place: { ...current.jivanDarshanProfile[eventKey].place, [language]: value } } } }));
  const setPathField = (key, value) => setDraft((current) => ({ ...current, contentPath: { ...current.contentPath, [key]: value } }));
  const resetEditor = () => { setEditingId(''); setDraft(emptyDraft()); setError(''); };
  const toggleAccess = (value) => setDraft((current) => {
    if (value === 'public') return { ...current, anyOf: current.anyOf.includes('public') ? [] : ['public'] };
    const remaining = current.anyOf.filter((item) => item !== 'public');
    return { ...current, anyOf: remaining.includes(value) ? remaining.filter((item) => item !== value) : [...remaining, value] };
  });
  const editArticle = (article) => {
    const policy = article.accessPolicy || { anyOf: ['public'] };
    setEditingId(article._id);
    setDraft({
      ...emptyDraft(),
      title: localized(article.title), subtitle: localized(article.subtitle), description: localized(article.description), summary: localized(article.summary), body: localized(article.body), bodyFormat: article.bodyFormat === 'markdown' ? 'markdown' : 'plain_text', notes: article.notes || '',
      slug: article.slug || '', moduleType: article.moduleType || 'blog', jyotishaType: article.jyotishaType || 'general',
      jyotishaDetails: { ...blankJyotishaDetails(), ...(article.jyotishaDetails || {}) }, newsLane: article.newsLane || '', categoryLabel: article.categoryLabel || '',
      taxonomyTopicId: article.taxonomyTopicId || '',
      contentPath: { ...blankPath(), ...(article.contentPath || {}) }, tags: (article.tags || []).join(', '),
      jivanDarshanProfile: (() => {
        const profile = article.jivanDarshanProfile || {};
        const event = (key) => ({
          ...blankJivanLifeEvent(), ...(profile[key] || {}), date: profile[key]?.date || '',
          place: localized(profile[key]?.place), sourceReferencesText: (profile[key]?.sourceReferences || []).join('\n'),
        });
        return {
          ...blankJivanDarshanProfile(), ...profile,
          displayName: localized(profile.displayName), alternateNames: localized(profile.alternateNames),
          biography: localized(profile.biography), tradition: localized(profile.tradition), lineage: localized(profile.lineage),
          birth: event('birth'), death: event('death'),
        };
      })(),
      readingTimeMinutes: String(article.readingTimeMinutes || 6), coverImage: article.coverImage || '', coverImageRights: { ...blankRights(), ...(article.coverImageRights || {}) },
      publicationDate: article.publicationDate || '',
      sourceReferencesText: (article.sourceReferences || []).join('\n'), contentRights: { ...blankRights(), ...(article.contentRights || {}) },
      knowledgeDetailsText: JSON.stringify(article.knowledgeDetails || {}, null, 2),
      anyOf: policy.anyOf?.length ? [...policy.anyOf] : ['public'], allowedUserIds: (policy.allowedUserIds || []).join(', '),
      price: policy.price ?? '', currency: policy.currency || 'USD', seoTitle: article.seo?.title || '',
      seoDescription: article.seo?.description || '', seoKeywords: (article.seo?.keywords || []).join(', '),
      seoCanonicalPath: article.seo?.canonicalPath || '', seoIndexable: article.seo?.indexable !== false,
    });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const buildPayload = () => {
    const knowledgeDetails = JSON.parse(draft.knowledgeDetailsText || '{}');
    if (!knowledgeDetails || typeof knowledgeDetails !== 'object' || Array.isArray(knowledgeDetails)) throw new Error('Structured knowledge must be a JSON object.');
    const profileEventPayload = (event) => ({
      date: event.date.trim(), place: event.place,
      sourceReferences: event.sourceReferencesText.split('\n').map((value) => value.trim()).filter(Boolean),
    });
    const jivanDarshanProfile = {
      ...draft.jivanDarshanProfile,
      birth: profileEventPayload(draft.jivanDarshanProfile.birth),
      death: profileEventPayload(draft.jivanDarshanProfile.death),
    };
    const contentPath = Object.fromEntries(Object.entries(draft.contentPath).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));
    const accessPolicy = {
      anyOf: draft.anyOf,
      ...(draft.anyOf.includes('restricted') ? { allowedUserIds: draft.allowedUserIds.split(',').map((value) => value.trim()).filter(Boolean) } : {}),
      ...(draft.price !== '' ? { price: Number(draft.price), currency: draft.currency } : {}),
    };
    const seo = {
      title: draft.seoTitle.trim(),
      description: draft.seoDescription.trim(),
      keywords: draft.seoKeywords.split(',').map((value) => value.trim()).filter(Boolean),
      canonicalPath: draft.seoCanonicalPath.trim(),
      indexable: Boolean(draft.seoIndexable),
    };
    const jyotishaDetails = Object.fromEntries([
      ...['systemName', 'methodologyName', 'subjectName'].map((key) => [key, draft.jyotishaDetails[key].trim()]).filter(([, value]) => value),
      ...['houseNumber', 'padaNumber', 'vargaNumber'].map((key) => [key, draft.jyotishaDetails[key] === '' ? null : Number(draft.jyotishaDetails[key])]).filter(([, value]) => value !== null),
    ]);
    return {
      title: draft.title, slug: (draft.slug || slugify(draft.title.en)).trim(),
      ...(draft.subtitle.en.trim() ? { subtitle: draft.subtitle } : {}), description: draft.description, summary: draft.summary, body: draft.body, bodyFormat: draft.bodyFormat, notes: draft.notes,
      moduleType: draft.moduleType, ...(!editingId ? { newsLane: draft.newsLane || null } : {}), categoryLabel: draft.categoryLabel.trim() || 'Veda Dharma',
      ...(draft.moduleType === 'astrology_knowledge' ? { jyotishaType: draft.jyotishaType, jyotishaDetails } : {}),
      taxonomyTopicId: draft.taxonomyTopicId || null, contentPath,
      knowledgeDetails,
      ...(draft.moduleType === 'jivan_darshan' ? { jivanDarshanProfile } : {}),
      publicationDate: draft.publicationDate,
      sourceReferences: draft.sourceReferencesText.split('\n').map((value) => value.trim()).filter(Boolean),
      contentRights: draft.contentRights,
      tags: draft.tags.split(',').map((value) => value.trim()).filter(Boolean),
      readingTimeMinutes: Number(draft.readingTimeMinutes), coverImage: draft.coverImage.trim(), coverImageRights: draft.coverImageRights, accessPolicy,
      seo,
    };
  };
  const saveArticle = async (event) => {
    event.preventDefault();
    const submitter = event.nativeEvent?.submitter;
    const publishImmediately = submitter?.name === 'publishMode' && submitter.value === 'publish';
    if (publishImmediately && !canPublishNewNow) { setError('Save & publish now is available only to a Master Admin creating new Dharmik News or Jivan Darshan content.'); return; }
    const publicSectionLabel = draft.newsLane === 'religious_news' ? 'Dharmik News' : 'Jivan Darshan';
    if (publishImmediately && !window.confirm(`Save and publish this ${publicSectionLabel} item now? Author, approval, source, and rights checks still apply.`)) return;
    if (!draft.anyOf.length) { setError('Select at least one access rule.'); return; }
    if (!draft.slug.trim() && !slugify(draft.title.en)) { setError('Provide a slug using English letters/numbers or enter an English title.'); return; }
    setSaving(true); setError('');
    try {
      const payload = buildPayload();
      if (editingId) {
        await apiClient.patch(`/admin/articles/${editingId}`, payload);
        dispatch(showToast({ type: 'success', message: draft.moduleType === 'website_page' ? 'Website page saved. Changes remain private until reviewed and published.' : 'Article saved. Changes remain private until reviewed and published.' }));
      } else if (publishImmediately) {
        await createAndPublishArticle({
          payload,
          create: contentService.createArticle,
          approve: (id) => apiClient.patch(`/admin/articles/${encodeURIComponent(id)}/approve`, {}),
          publish: (id) => apiClient.patch(`/admin/articles/${encodeURIComponent(id)}/publish`, {}),
        });
        resetEditor();
        dispatch(showToast({ type: 'success', message: `Published in ${publicSectionLabel}; it is now publicly available.` }));
      } else {
        const response = await contentService.createArticle(payload);
        const created = response?.data;
        if (created?._id && hasArticleAction('edit', created)) {
          setEditingId(String(created._id));
          dispatch(showToast({ type: 'success', message: draft.moduleType === 'website_page' ? 'Website page draft saved; it remains private until reviewed and published.' : 'Draft saved. You can now attach local media; it remains private until reviewed and published.' }));
        } else {
          resetEditor();
          dispatch(showToast({ type: 'success', message: draft.moduleType === 'website_page' ? 'Website page draft saved. It remains private until reviewed and published.' : 'Draft saved. It remains private until reviewed and published.' }));
        }
      }
      if (editingId) resetEditor();
      setArticlePageNumber(1); refreshArticles();
    } catch (requestError) {
      if (requestError.createdArticle?._id) {
        setEditingId(String(requestError.createdArticle._id));
        setArticlePageNumber(1);
        refreshArticles();
        setError(`Saved privately, but not published: ${requestError.message || 'a publication check was not met.'} Fix the required fields and use the review queue to continue.`);
        dispatch(showToast({ type: 'error', message: 'The item was saved and remains private; publication was blocked by a review or publication check.' }));
      } else {
        setError(requestError.message || 'Check the structured knowledge JSON and try again.');
        dispatch(showToast({ type: 'error', message: requestError.message || 'Article could not be saved.' }));
      }
    } finally { setSaving(false); }
  };
  const review = async (article, status) => {
    if (status === 'archived' && !window.confirm(`Archive “${article.title?.en || article.slug}”? It will be removed from public sections.`)) return;
    try {
      await apiClient.patch(`/admin/articles/${article._id}/review`, { status });
      dispatch(showToast({ type: 'success', message: status === 'archived' ? 'Article archived.' : `Article returned to ${status}.` }));
      refreshArticles();
    } catch (requestError) { dispatch(showToast({ type: 'error', message: requestError.message || 'Review action failed.' })); }
  };
  const runWorkflowAction = async (article, action) => {
    const actionLabel = action === 'approve' ? 'approve' : action === 'publish' ? 'publish' : 'unpublish';
    if (!window.confirm(`${actionLabel[0].toUpperCase()}${actionLabel.slice(1)} “${article.title?.en || article.slug}”?`)) return;
    try {
      await apiClient.patch(`/admin/articles/${encodeURIComponent(article._id)}/${action}`, {});
      const successMessage = action === 'approve' ? 'Article approved; it remains private until separately published.' : action === 'publish' ? 'Approved article published.' : 'Article unpublished and returned to the approved private queue.';
      dispatch(showToast({ type: 'success', message: successMessage }));
      refreshArticles();
    } catch (requestError) { dispatch(showToast({ type: 'error', message: requestError.message || 'Editorial workflow action failed.' })); }
  };
  const schedulePublication = async (event, article) => {
    event.preventDefault();
    const scheduledPublishAt = new Date(scheduleDateTime);
    if (!Number.isFinite(scheduledPublishAt.getTime()) || scheduledPublishAt.getTime() <= Date.now()) {
      dispatch(showToast({ type: 'error', message: 'Choose a future publication time.' }));
      return;
    }
    try {
      await apiClient.patch(`/admin/articles/${encodeURIComponent(article._id)}/schedule`, { scheduledPublishAt: scheduledPublishAt.toISOString() });
      setScheduleFor('');
      setScheduleDateTime('');
      dispatch(showToast({ type: 'success', message: 'Article scheduled. It remains private until the due-time checks pass.' }));
      refreshArticles();
    } catch (requestError) { dispatch(showToast({ type: 'error', message: requestError.message || 'Article could not be scheduled.' })); }
  };
  const cancelArticleSchedule = async (article) => {
    if (!window.confirm(`Cancel the publication schedule for “${article.title?.en || article.slug}”? It will remain approved and private.`)) return;
    try {
      await apiClient.patch(`/admin/articles/${encodeURIComponent(article._id)}/unschedule`, {});
      dispatch(showToast({ type: 'success', message: 'Schedule cancelled; article remains approved and private.' }));
      refreshArticles();
    } catch (requestError) { dispatch(showToast({ type: 'error', message: requestError.message || 'Schedule could not be cancelled.' })); }
  };
  const remove = async (article) => {
    if (article.status === 'published') { dispatch(showToast({ type: 'info', message: 'Archive the published article before deletion.' })); return; }
    if (!window.confirm(`Delete the ${article.status || 'draft'} article “${article.title?.en || article.slug}”? This cannot be undone.`)) return;
    try {
      await apiClient.delete(`/admin/articles/${article._id}`);
      dispatch(showToast({ type: 'success', message: 'Article deleted.' }));
      if (editingId === article._id) resetEditor();
      refreshArticles();
    } catch (requestError) { dispatch(showToast({ type: 'error', message: requestError.message || 'Article could not be deleted.' })); }
  };
  const toggleRevisionHistory = async (article) => {
    const articleId = String(article._id || '');
    if (!articleId) return;
    if (historyFor === articleId) {
      setHistoryFor(''); setRevisionHistory([]); setHistoryError('');
      return;
    }
    setHistoryFor(articleId); setRevisionHistory([]); setHistoryError(''); setHistoryLoading(true);
    try {
      const response = await apiClient.get(`/admin/articles/${encodeURIComponent(articleId)}/revisions`);
      setRevisionHistory(Array.isArray(response.data) ? response.data : []);
    } catch (requestError) {
      setHistoryError(requestError.message || 'Revision history could not be loaded.');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <section className="sacred-manuscript-card space-y-6 rounded-2xl p-6">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">Administrator · Editorial CMS</h2>
        <p className="mt-1 text-sm text-earth-700">Create and edit localized article records, organize the content hierarchy, configure backend access rules, and review publication. Save private draft stays private; Master Admin can use Save &amp; publish now for new Dharmik News or Jivan Darshan items, with the same author, approval, source, and rights checks. Editing a published item returns it to private draft status. Master Admin can inspect read-only revision snapshots; restoring a revision is not available. Paid checkout remains disabled.</p>
      </div>
      {canReadAstrologyKnowledge && <section id="admin-astrology-management" className="scroll-mt-6 rounded-xl border border-saffron-500/35 bg-amber-50/60 p-4">
        <h2 className="font-sacred text-xl font-bold text-maroon-900">Astrology Knowledge management</h2>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">Manage Astrology Knowledge here through the existing Article records, category taxonomy, and review workflow. Access is still checked for each record and action; drafts remain private until separately approved and published.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => showLaneFilter('astrology')} className="rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white">Show Astrology content</button>
          {canCreateAstrologyKnowledge && <button type="button" disabled={Boolean(editingId)} onClick={() => { showLaneFilter('astrology'); setModuleType('astrology_knowledge'); document.getElementById('admin-article-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="rounded-lg border border-gold-500/50 bg-white px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">New Astrology Knowledge draft</button>}
          {user?.role === 'super_admin' && <a href="#admin-taxonomy" className="rounded-lg border border-gold-500/50 bg-white px-3 py-2 text-xs font-semibold text-maroon-900">Manage categories & subcategories</a>}
        </div>
      </section>}
      {canReadAstrologyNews && <section id="admin-astrology-news" className="scroll-mt-6 rounded-xl border border-saffron-500/35 bg-amber-50/60 p-4">
        <h2 className="font-sacred text-xl font-bold text-maroon-900">Astrology News management</h2>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">Manage Astrology News in the existing Article CMS lane. Record-level permissions still govern each action; drafts remain private until separately approved and published.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => showLaneFilter('astrology_news')} className="rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white">Show Astrology News</button>
          {canCreateAstrologyNews && <button type="button" disabled={Boolean(editingId)} onClick={() => { showLaneFilter('astrology_news'); setNewsLane('astrology_news'); document.getElementById('admin-article-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="rounded-lg border border-gold-500/50 bg-white px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">New Astrology News draft</button>}
        </div>
      </section>}
      {visibleNewsLanes.some(([value]) => value === 'religious_news') && <section id="admin-religious-news" className="scroll-mt-6 rounded-xl border border-saffron-500/35 bg-amber-50/60 p-4">
        <h2 className="font-sacred text-xl font-bold text-maroon-900">Dharmik News management</h2>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">Manage Dharmik News, festival updates, temple news, events, announcements, and community updates in its own permission-scoped lane. Drafts remain private until approved and published.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => showLaneFilter('religious_news')} className="rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white">Show Dharmik News</button>
          {canCreateReligiousNews && <button type="button" disabled={Boolean(editingId)} onClick={() => { showLaneFilter('religious_news'); setNewsLane('religious_news'); document.getElementById('admin-article-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="rounded-lg border border-gold-500/50 bg-white px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">New Dharmik News draft</button>}
        </div>
      </section>}
      {hasGeneralArticleScope && <section id="admin-jivan-darshan" className="scroll-mt-6 rounded-xl border border-saffron-500/35 bg-amber-50/60 p-4">
        <h2 className="font-sacred text-xl font-bold text-maroon-900">Jivan Darshan management</h2>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">Create and manage saint biographies, teachings, and life stories as Jivan Darshan Article records. Existing author attribution, access, review, approval, and separate publication checks still apply.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={showJivanDarshanFilter} className="rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white">Show Jivan Darshan</button>
          {canCreateJivanDarshan && <button type="button" disabled={Boolean(editingId)} onClick={() => { showJivanDarshanFilter(); setModuleType('jivan_darshan'); document.getElementById('admin-article-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="rounded-lg border border-gold-500/50 bg-white px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">New Jivan Darshan draft</button>}
        </div>
      </section>}
      {canCreateWebsitePages && <section id="admin-website-pages" className="scroll-mt-6 rounded-xl border border-saffron-500/35 bg-amber-50/60 p-4">
        <h2 className="font-sacred text-xl font-bold text-maroon-900">Dynamic Website Pages</h2>
        <p className="mt-1 text-xs leading-relaxed text-earth-700">Create localized pages in the existing revisioned Article CMS. Published pages use `/pages/&lt;slug&gt;`; drafts stay private until reviewed, approved, and published. Rich Markdown, embedded image/audio/video/PDF media, access rules, SEO, and scheduled publication use the existing controls.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={showWebsitePageFilter} className="rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white">Show website pages</button>
          <button type="button" disabled={Boolean(editingId)} onClick={() => { showWebsitePageFilter(); setDraft({ ...emptyDraft(), moduleType: 'website_page', newsLane: '' }); setError(''); document.getElementById('admin-article-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="rounded-lg border border-gold-500/50 bg-white px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">New website page</button>
        </div>
      </section>}
      {(canCreate || (canEdit && Boolean(editingId))) && <form id="admin-article-editor" onSubmit={saveArticle} className="grid gap-3 md:grid-cols-2">
        {LANGUAGES.map(([language, label]) => <label key={`title-${language}`} className="text-xs font-semibold text-earth-800">Title ({label}){language === 'en' && <span aria-hidden="true"> *</span>}
          <input required={language === 'en'} value={draft.title[language]} onChange={(event) => setLocalizedField('title', language, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>)}
        <label className="text-xs font-semibold text-earth-800 md:col-span-2">Slug
          <input value={draft.slug} onChange={(event) => setField('slug', event.target.value)} placeholder={slugify(draft.title.en) || 'generated-from-title'} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <details className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><summary className="cursor-pointer text-sm font-semibold text-maroon-900">Optional localized subtitles</summary><div className="mt-3 grid gap-3 md:grid-cols-2">{LANGUAGES.map(([language, label]) => <label key={`subtitle-${language}`} className="text-xs font-semibold text-earth-800">Subtitle ({label})
          <input value={draft.subtitle[language]} onChange={(event) => setLocalizedField('subtitle', language, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>)}</div></details>
        <div className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><h3 className="text-sm font-semibold text-maroon-900">Summary by language</h3><div className="mt-3 grid gap-3 md:grid-cols-2">{LANGUAGES.map(([language, label]) => <label key={`summary-${language}`} className="text-xs font-semibold text-earth-800">Summary ({label}){language === 'en' && <span aria-hidden="true"> *</span>}
          <textarea required={language === 'en'} rows="2" value={draft.summary[language]} onChange={(event) => setLocalizedField('summary', language, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>)}</div></div>
        <div className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><h3 className="text-sm font-semibold text-maroon-900">Public description by language</h3><p className="mt-1 text-xs font-normal text-earth-600">Shown publicly; keep it distinct from the article summary.</p><div className="mt-3 grid gap-3 md:grid-cols-2">{LANGUAGES.map(([language, label]) => <label key={`description-${language}`} className="text-xs font-semibold text-earth-800">Description ({label})
          <textarea rows="2" value={draft.description[language]} onChange={(event) => setLocalizedField('description', language, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>)}</div></div>
        {draft.moduleType === 'jivan_darshan' && <fieldset className="rounded-xl border border-saffron-500/40 bg-amber-50/40 p-4 md:col-span-2"><legend className="px-1 text-sm font-bold text-maroon-900">Structured saint profile</legend><p className="mb-3 text-xs leading-relaxed text-earth-700">Optional profile fields are published only after the existing article review, source, rights, author, and access checks pass. Enter only sourced claims. General name, biography, tradition, and lineage sources go in Publication sources below; any birth/death date or place entered here requires its own citation. Localized fields support English, Nepali, Hindi, and Sanskrit.</p>
          {[
            ['displayName', 'Saint name', false], ['alternateNames', 'Alternate names / titles', false],
            ['biography', 'Profile biography / short account', true], ['tradition', 'Tradition / sampradaya', true], ['lineage', 'Lineage / guru–shishya context', true],
          ].map(([key, label, multiline]) => <div key={key} className="mt-3 rounded-lg border border-gold-500/25 bg-white p-3"><h3 className="text-xs font-bold text-maroon-900">{label}</h3><div className="mt-2 grid gap-2 md:grid-cols-2">{LANGUAGES.map(([language, languageLabel]) => <label key={`${key}-${language}`} className="text-xs font-semibold text-earth-800">{languageLabel}{multiline ? <textarea rows={key === 'biography' ? 3 : 2} value={draft.jivanDarshanProfile[key][language]} onChange={(event) => setJivanLocalizedField(key, language, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /> : <input value={draft.jivanDarshanProfile[key][language]} onChange={(event) => setJivanLocalizedField(key, language, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />}</label>)}</div></div>)}
          {['birth', 'death'].map((eventKey) => <div key={eventKey} className="mt-3 rounded-lg border border-gold-500/25 bg-white p-3"><h3 className="text-xs font-bold text-maroon-900">{eventKey === 'birth' ? 'Birth (optional)' : 'Death (optional)'}</h3><label className="mt-2 block text-xs font-semibold text-earth-800">Date or period as cited<input maxLength="120" value={draft.jivanDarshanProfile[eventKey].date} onChange={(event) => setJivanEventField(eventKey, 'date', event.target.value)} placeholder="Enter only the sourced wording, e.g. an approximate year or range" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label><div className="mt-2 grid gap-2 md:grid-cols-2">{LANGUAGES.map(([language, languageLabel]) => <label key={`${eventKey}-place-${language}`} className="text-xs font-semibold text-earth-800">Place ({languageLabel})<input value={draft.jivanDarshanProfile[eventKey].place[language]} onChange={(event) => setJivanEventPlace(eventKey, language, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>)}</div><label className="mt-2 block text-xs font-semibold text-earth-800">Citation(s) for this date/place · one per line<textarea rows="2" value={draft.jivanDarshanProfile[eventKey].sourceReferencesText} onChange={(event) => setJivanEventField(eventKey, 'sourceReferencesText', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label></div>)}
        </fieldset>}
        <label className="rounded-xl border border-amber-500/30 bg-amber-50/60 p-3 text-xs font-semibold text-earth-800 md:col-span-2">Private editorial notes
          <span className="mt-1 block font-normal text-earth-600">Private: visible to editors/admins only and never included in public article or search responses.</span>
          <textarea maxLength="4000" rows="3" value={draft.notes} onChange={(event) => setField('notes', event.target.value)} className="mt-2 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <div className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><h3 className="text-sm font-semibold text-maroon-900">{draft.moduleType === 'website_page' ? 'Website page body by language' : 'Article body by language'}</h3><label className="mt-3 block text-xs font-semibold text-earth-800">Body format<select value={draft.bodyFormat} onChange={(event) => setField('bodyFormat', event.target.value)} className="mt-1 w-full max-w-sm rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm"><option value="markdown">Markdown · safe formatted text</option><option value="plain_text">Plain text · preserve as entered</option></select><span className="mt-1 block font-normal text-earth-600">Existing plain-text content remains plain text unless you explicitly change this setting.</span></label><div className="mt-3 grid gap-3 md:grid-cols-2">{LANGUAGES.map(([language, label]) => <RichTextEditor key={`body-${language}`} id={`admin-article-body-${language}`} label={`Body (${label})`} value={draft.body[language]} onChange={(value) => setLocalizedField('body', language, value)} format={draft.bodyFormat} rows={5} required={language === 'en'} />)}</div></div>
        <details className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><summary className="cursor-pointer text-sm font-semibold text-maroon-900">Structured library entry · references, practice classification, media & courses</summary><p className="mt-2 text-xs leading-relaxed text-earth-700">Enter reviewed facts only. This structured data supports historical and philosophical background; source references; deity systems, mantra/yantra/ritual topics; upasana, sampradaya and guru–shishya context; Yoga explanations, instructions, benefits, limits, precautions and Sanskrit terms; image/video/audio references; and course or guided-session lessons. Tantra entries should describe restricted practices as such, not disclose initiation-only instructions. Use a saved draft to upload supported media into private local storage. Media is delivered only after the saved field reference, rights, publication, and viewer access pass current checks.</p><label className="mt-3 block text-xs font-semibold text-earth-800">Structured knowledgeDetails JSON<textarea aria-label="Structured knowledge details JSON" rows="16" value={draft.knowledgeDetailsText} onChange={(event) => setField('knowledgeDetailsText', event.target.value)} placeholder={'{\n  "historicalBackground": {"en": ""},\n  "philosophicalFoundations": {"en": ""},\n  "scripturalSources": [],\n  "introduction": {"en": ""},\n  "detailedExplanation": {"en": ""},\n  "instructions": {"en": ""},\n  "sanskritTerms": [{"term": "", "transliterationIAST": "", "meaning": {"en": ""}}],\n  "benefits": {"en": ""},\n  "limitations": {"en": ""},\n  "precautions": {"en": ""},\n  "references": [],\n  "media": {"imageUrl": "", "videoUrl": "", "audioUrl": "", "pdfUrl": "", "pdfRights": {"basis": "unknown"}},\n  "practiceClassification": "scholarly",\n  "initiationNotice": {"en": ""},\n  "course": {"title": "", "format": "none", "lessons": []}\n}'} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 font-mono text-xs" /></label></details>
        <fieldset className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><legend className="px-1 text-xs font-bold text-maroon-900">Publication sources and rights</legend><label className="block text-xs font-semibold text-earth-800">Source references (one per line)<textarea rows="3" value={draft.sourceReferencesText} onChange={(event) => setField('sourceReferencesText', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-earth-800">Rights basis<select value={draft.contentRights.basis} onChange={(event) => setDraft((current) => ({ ...current, contentRights: { ...current.contentRights, basis: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm"><option value="unknown">Not established — publication blocked</option><option value="original">Original/editorial work</option><option value="public_domain">Public domain — document basis</option><option value="licensed">Licensed / permission granted</option></select></label>{[['translator', 'Author/editor attribution'], ['rightsHolder', 'Rights holder'], ['sourceReference', 'Rights source / edition'], ['publicDomainBasis', 'Public-domain determination'], ['licenseName', 'License name'], ['licenseUrl', 'License URL (HTTPS)'], ['permissionReference', 'Permission record reference']].map(([key, label]) => <label key={key} className="text-xs font-semibold text-earth-800">{label}<input value={draft.contentRights[key]} onChange={(event) => setDraft((current) => ({ ...current, contentRights: { ...current.contentRights, [key]: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>)}</div><p className="mt-2 text-[11px] leading-relaxed text-earth-600">Publication is blocked until sources and a rights basis are recorded. These fields document an editor assertion; they do not independently verify copyright, licensing, or public-domain status.</p></fieldset>
        <label className="text-xs font-semibold text-earth-800">Module
          <select value={draft.moduleType} disabled={Boolean(editingId && draft.newsLane)} onChange={(event) => setModuleType(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{moduleOptions.map((type) => <option key={type} value={type}>{type === 'website_page' ? 'Website Page' : type.replaceAll('_', ' ')}</option>)}</select>
        </label>
        {draft.moduleType === 'astrology_knowledge' && <fieldset className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3 md:col-span-2"><legend className="px-1 text-xs font-bold text-maroon-900">Jyotisha catalogue record</legend><p className="mb-3 text-xs text-earth-600">Choose a typed educational record. These fields classify the existing Article and do not perform personal chart calculations or predictions.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-xs font-semibold text-earth-800">Record type<select required value={draft.jyotishaType} onChange={(event) => setDraft((current) => ({ ...current, jyotishaType: event.target.value, jyotishaDetails: blankJyotishaDetails() }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{JYOTISHA_TYPE_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {['system', 'methodology'].includes(draft.jyotishaType) && <label className="text-xs font-semibold text-earth-800">Jyotisha system{draft.jyotishaType === 'methodology' ? ' (required)' : ''}<input required={draft.jyotishaType === 'methodology' || draft.jyotishaType === 'system'} maxLength="120" value={draft.jyotishaDetails.systemName} onChange={(event) => setDraft((current) => ({ ...current, jyotishaDetails: { ...current.jyotishaDetails, systemName: event.target.value } }))} placeholder="e.g. Parashari" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>}
          {draft.jyotishaType === 'methodology' && <label className="text-xs font-semibold text-earth-800">Methodology<input required maxLength="120" value={draft.jyotishaDetails.methodologyName} onChange={(event) => setDraft((current) => ({ ...current, jyotishaDetails: { ...current.jyotishaDetails, methodologyName: event.target.value } }))} placeholder="e.g. Drik calculation" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>}
          {['planet', 'rashi', 'nakshatra', 'pada', 'yoga', 'dosha', 'other'].includes(draft.jyotishaType) && <label className="text-xs font-semibold text-earth-800">{draft.jyotishaType === 'planet' ? 'Planet' : draft.jyotishaType === 'rashi' ? 'Rashi / sign' : draft.jyotishaType === 'nakshatra' ? 'Nakshatra' : draft.jyotishaType === 'pada' ? 'Nakshatra' : draft.jyotishaType === 'yoga' ? 'Yoga' : draft.jyotishaType === 'dosha' ? 'Dosha' : 'Subject'} name<input required maxLength="180" value={draft.jyotishaDetails.subjectName} onChange={(event) => setDraft((current) => ({ ...current, jyotishaDetails: { ...current.jyotishaDetails, subjectName: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>}
          {draft.jyotishaType === 'house' && <label className="text-xs font-semibold text-earth-800">House number (1–12)<input required type="number" min="1" max="12" step="1" value={draft.jyotishaDetails.houseNumber} onChange={(event) => setDraft((current) => ({ ...current, jyotishaDetails: { ...current.jyotishaDetails, houseNumber: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>}
          {draft.jyotishaType === 'pada' && <label className="text-xs font-semibold text-earth-800">Pada number (1–4)<input required type="number" min="1" max="4" step="1" value={draft.jyotishaDetails.padaNumber} onChange={(event) => setDraft((current) => ({ ...current, jyotishaDetails: { ...current.jyotishaDetails, padaNumber: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>}
          {draft.jyotishaType === 'divisional_chart' && <label className="text-xs font-semibold text-earth-800">Varga number (1–60)<input required type="number" min="1" max="60" step="1" value={draft.jyotishaDetails.vargaNumber} onChange={(event) => setDraft((current) => ({ ...current, jyotishaDetails: { ...current.jyotishaDetails, vargaNumber: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>}
        </div></fieldset>}
        <label className="text-xs font-semibold text-earth-800">News lane · set when created
          <select value={draft.newsLane} disabled={draft.moduleType === 'website_page' || Boolean(editingId) || (!canCreateAllArticles && !manageableNewsLanes.length)} onChange={(event) => setNewsLane(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{(draft.moduleType === 'astrology_knowledge' || canManageGeneralArticles) && <option value="">No news lane</option>}{(canCreateAllArticles || (editingId && canManageGeneralArticles) ? NEWS_LANES : manageableNewsLanes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <span className="mt-1 block font-normal text-earth-600">News lane is fixed at draft creation so news cannot be reclassified as Jyotisha Knowledge.</span>
        </label>
        {draft.newsLane && <label className="text-xs font-semibold text-earth-800">Publication date
          <input type="date" value={draft.publicationDate} onChange={(event) => setField('publicationDate', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
          <span className="mt-1 block font-normal text-earth-600">Shown publicly for this News item. If left blank, the date is set when it is first published.</span>
        </label>}
        <label className="text-xs font-semibold text-earth-800">Display category
          <input value={draft.categoryLabel} onChange={(event) => setField('categoryLabel', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <fieldset className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><legend className="px-1 text-xs font-bold text-maroon-900">Content hierarchy · taxonomy topic or legacy labels</legend><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{PATH_LEVELS.map(([key, label]) => <label key={key} className="text-xs font-semibold text-earth-800">{label}<input value={draft.contentPath[key]} onChange={(event) => setPathField(key, event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>)}</div>{user?.role === 'super_admin' && <label className="mt-3 block text-xs font-semibold text-earth-800">Managed taxonomy topic<select value={draft.taxonomyTopicId} onChange={(event) => setField('taxonomyTopicId', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm"><option value="">Use labels above (no managed topic)</option>{taxonomyNodes.filter((node) => node.level === 'topic' && node.isActive !== false).map((node) => <option key={node._id} value={node._id}>{taxonomyLabel(node, taxonomyNodes)}</option>)}</select><span className="mt-1 block font-normal text-earth-600">When selected, the server derives the section-to-topic path from the managed taxonomy.</span></label>}</fieldset>
        <label className="text-xs font-semibold text-earth-800">Tags (comma-separated)
          <input value={draft.tags} onChange={(event) => setField('tags', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800">Reading time (minutes)
          <input required type="number" min="1" max="120" value={draft.readingTimeMinutes} onChange={(event) => setField('readingTimeMinutes', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs font-semibold text-earth-800 md:col-span-2">Cover image reference (external HTTPS URL or private local reference)
          <input value={draft.coverImage} onChange={(event) => setField('coverImage', event.target.value)} placeholder="https://… or /images/…" className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
        </label>
        {canEditCurrentDraft && <div className="md:col-span-2"><LocalMediaUpload recordType="article" recordId={editingId} field="coverImage" label="Upload a private cover image" accept="image/jpeg,image/png" onUploaded={(url) => setField('coverImage', url)} /></div>}
        <fieldset className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><legend className="px-1 text-xs font-bold text-maroon-900">Cover-image rights</legend><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-earth-800">Rights basis<select value={draft.coverImageRights.basis} onChange={(event) => setDraft((current) => ({ ...current, coverImageRights: { ...current.coverImageRights, basis: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm"><option value="unknown">Not established — publication blocked when image is set</option><option value="original">Original/editorial work</option><option value="public_domain">Public domain — document basis</option><option value="licensed">Licensed / permission granted</option></select></label>{[['translator', 'Creator / editor attribution'], ['rightsHolder', 'Rights holder'], ['sourceReference', 'Source / edition reference'], ['publicDomainBasis', 'Public-domain determination basis'], ['licenseName', 'License name'], ['licenseUrl', 'License URL (HTTPS)'], ['permissionReference', 'Permission record reference']].map(([key, label]) => <label key={`cover-${key}`} className="text-xs font-semibold text-earth-800">{label}<input value={draft.coverImageRights[key]} onChange={(event) => setDraft((current) => ({ ...current, coverImageRights: { ...current.coverImageRights, [key]: event.target.value } }))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>)}</div><p className="mt-2 text-[11px] text-earth-600">Rights declarations are editor-provided records, not independent legal verification.</p></fieldset>
        <fieldset className="rounded-xl border border-gold-500/30 p-3 md:col-span-2"><legend className="px-1 text-xs font-bold text-maroon-900">Content access · any selected rule grants access</legend>
          <div className="grid gap-2 sm:grid-cols-2">{ACCESS_OPTIONS.map(([value, label]) => <label key={value} className="flex items-center gap-2 text-xs text-earth-800"><input type="checkbox" checked={draft.anyOf.includes(value)} onChange={() => toggleAccess(value)} />{label}</label>)}</div>
          {draft.anyOf.includes('restricted') && <label className="mt-3 block text-xs font-semibold text-earth-800">Allowed user IDs (comma-separated)<input value={draft.allowedUserIds} onChange={(event) => setField('allowedUserIds', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>}
          {draft.anyOf.includes('individual_purchase') && <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">No checkout is enabled. A Master Admin can record a one-user, one-item entitlement only with a human-supplied external reference and verification note. The app does not process or independently verify payment, settlement, or refunds; the record is an admin attestation, not a platform-verified transaction.</p>}
          <div className="mt-3 grid grid-cols-2 gap-3"><label className="text-xs font-semibold text-earth-800">Price (optional)<input type="number" min="0" step="0.01" value={draft.price} onChange={(event) => setField('price', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label><label className="text-xs font-semibold text-earth-800">Currency<select value={draft.currency} onChange={(event) => setField('currency', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm">{['AED', 'USD', 'INR', 'NPR'].map((currency) => <option key={currency}>{currency}</option>)}</select></label></div>
        </fieldset>
        <details className="rounded-xl border border-gold-500/30 p-3 md:col-span-2">
          <summary className="cursor-pointer text-sm font-semibold text-maroon-900">Search metadata (SEO)</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="text-xs font-semibold text-earth-800">SEO title<input maxLength="160" value={draft.seoTitle} onChange={(event) => setField('seoTitle', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
            <label className="text-xs font-semibold text-earth-800">SEO keywords (comma-separated)<input value={draft.seoKeywords} onChange={(event) => setField('seoKeywords', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
            <label className="text-xs font-semibold text-earth-800 md:col-span-2">SEO description<textarea maxLength="320" rows="2" value={draft.seoDescription} onChange={(event) => setField('seoDescription', event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>
            <label className="text-xs font-semibold text-earth-800 md:col-span-2">Canonical path on this site (optional; defaults to the article URL)
              <input maxLength="512" value={draft.seoCanonicalPath} onChange={(event) => setField('seoCanonicalPath', event.target.value)} placeholder={draft.moduleType === 'website_page' ? '/pages/example-slug' : '/articles/example-slug'} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" />
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-earth-800 md:col-span-2">
              <input type="checkbox" checked={draft.seoIndexable} onChange={(event) => setField('seoIndexable', event.target.checked)} />
              Allow indexing when this item is publicly accessible
            </label>
            <p className="text-[11px] leading-relaxed text-earth-600 md:col-span-2">Member-only or initiation-restricted items remain noindex and are excluded from the sitemap even if this box is checked. Canonical paths are limited to this site; SEO settings do not change access permissions.</p>
          </div>
        </details>
        {canEditCurrentDraft && <details className="rounded-xl border border-gold-500/30 bg-ivory-50 p-3 md:col-span-2"><summary className="cursor-pointer text-sm font-semibold text-maroon-900">Private local library media</summary><p className="mt-2 text-xs leading-relaxed text-earth-700">Uploads are linked to this saved article draft. For structured media, the reference is added to the corresponding JSON field; save the draft after uploading. Existing HTTPS links remain supported.</p><div className="mt-3 grid gap-3 md:grid-cols-3">
          <LocalMediaUpload recordType="article" recordId={editingId} field="knowledgeDetails.media.imageUrl" label="Knowledge image" accept="image/jpeg,image/png" onUploaded={(url) => setKnowledgeMediaReference('imageUrl', url)} />
          <LocalMediaUpload recordType="article" recordId={editingId} field="knowledgeDetails.media.audioUrl" label="Knowledge audio" accept="audio/mpeg,audio/wav,audio/ogg" onUploaded={(url) => setKnowledgeMediaReference('audioUrl', url)} />
          <LocalMediaUpload recordType="article" recordId={editingId} field="knowledgeDetails.media.videoUrl" label="Knowledge video" accept="video/mp4" onUploaded={(url) => setKnowledgeMediaReference('videoUrl', url)} />
          <LocalMediaUpload recordType="article" recordId={editingId} field="knowledgeDetails.media.pdfUrl" label="Supporting PDF" accept="application/pdf" onUploaded={(url) => setKnowledgeMediaReference('pdfUrl', url)} />
        </div></details>}
        {error && <p role="alert" className="text-sm text-red-800 md:col-span-2">{error}</p>}
        <div className="flex flex-wrap gap-2 md:col-span-2"><button type="submit" name="publishMode" value="draft" disabled={saving || (editingId ? !canEdit : !canCreate)} className="flex-1 rounded-xl bg-maroon-800 px-4 py-3 text-sm font-semibold text-white hover:bg-saffron-600 disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save edit as private draft' : 'Save private draft'}</button>{canPublishNewNow && <button type="submit" name="publishMode" value="publish" disabled={saving || !canCreate} className="flex-1 rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{saving ? 'Publishing…' : 'Save & publish now'}</button>}{editingId && <button type="button" onClick={resetEditor} className="rounded-xl border border-gold-500/40 px-4 py-3 text-sm">Cancel edit</button>}</div>
      </form>}
      <div>
        <label className="mb-3 block max-w-sm text-xs font-semibold text-earth-800">Review queue
          <select value={moduleTypeFilter !== 'all' ? moduleTypeFilter : laneFilter} onChange={(event) => { const value = event.target.value; if (value === 'jivan_darshan') showJivanDarshanFilter(); else if (value === 'website_page') showWebsitePageFilter(); else showLaneFilter(value); }} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm"><option value="all">All articles and news</option>{canReadAstrology && <option value="astrology">Astrology Knowledge & News</option>}{(hasGeneralArticleScope ? NEWS_LANES : visibleNewsLanes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}{hasGeneralArticleScope && <option value="jivan_darshan">Jivan Darshan</option>}{canCreateWebsitePages && <option value="website_page">Website Pages</option>}</select>
        </label>
        <h3 className="mb-3 font-sacred text-xl font-bold text-maroon-900">Content records and review status</h3>
        <AdminContentListControls label="Articles" search={articleSearch} onSearchChange={(value) => { setArticleSearch(value); setArticlePageNumber(1); }} status={articleStatus} onStatusChange={(value) => { setArticleStatus(value); setArticlePageNumber(1); }} sortBy={articleSort} onSortChange={(value) => { setArticleSort(value); setArticlePageNumber(1); }} pageSize={articlePageSize} onPageSizeChange={(value) => { setArticlePageSize(value); setArticlePageNumber(1); }} pageResult={articlePage} onPageChange={setArticlePageNumber} />
        {loading ? <p className="text-sm text-earth-600">Loading editorial records…</p> : articlePage.totalItems === 0 && (articleSearch.trim() || articleStatus !== 'all') ? <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-700">No articles match these search and status filters.</p> : articles.length === 0 ? <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-700">{canCreate ? 'No article records. Create a draft above.' : 'No article records are currently available.'}</p> : <div className="space-y-3">{articlePage.items.map((article) => {
          const hasRealAuthor = Boolean(article.author);
          const createdByLabel = article.createdBy?.fullName || article.createdBy?.email || 'Not recorded';
          const editedByLabel = article.editedBy?.fullName || article.editedBy?.email || 'Not recorded';
          return <article key={article._id || article.slug} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
            <p className="mb-2 text-[11px] text-earth-600">Record creator: {createdByLabel} · Last content edit: {editedByLabel}</p>
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="font-semibold text-maroon-900">{article.title?.en || article.slug}</h4><p className="mt-1 text-xs text-earth-600">{article.author?.fullName || article.authorName || 'No linked author'} · {article.newsLane ? NEWS_LANE_LABELS[article.newsLane] || article.newsLane : article.moduleType === 'website_page' ? 'Website Page' : article.moduleType || 'article'} · {article.status || 'draft'}{article.reviewedBy ? ` · approved${article.approvedBy?.fullName ? ` by ${article.approvedBy.fullName}` : ''}` : ' · not reviewed'}{article.publishedBy ? ` · published${article.publishedBy?.fullName ? ` by ${article.publishedBy.fullName}` : ''}` : ''}</p>{article.publicationDate && <p className="mt-1 text-[11px] text-earth-600">Publication date · {formatPublicationDate(article.publicationDate, user?.preferredLanguage || 'en')}</p>}<p className="mt-1 text-[11px] text-earth-600">Access: {(article.accessPolicy?.anyOf || ['public']).join(' OR ')}</p></div>
              <div className="flex flex-wrap gap-2">{hasArticleAction('edit', article) && <button type="button" onClick={() => editArticle(article)} className="rounded-lg border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-maroon-900">Edit</button>}{user?.role === 'super_admin' && <button type="button" onClick={() => toggleRevisionHistory(article)} className="rounded-lg border border-saffron-600/50 px-3 py-1.5 text-xs font-semibold text-saffron-800">{historyFor === String(article._id) ? 'Hide history' : 'Revision history'}</button>}{hasArticleAction('approve', article) && article.status === 'draft' && <button type="button" onClick={() => runWorkflowAction(article, 'approve')} className="rounded-lg border border-blue-700 px-3 py-1.5 text-xs font-semibold text-blue-900">Approve</button>}{hasArticleAction('publish', article) && article.status === 'approved' && <button type="button" disabled={!hasRealAuthor} title={!hasRealAuthor ? 'A real author account must be linked before publishing.' : 'Publish this approved article'} onClick={() => runWorkflowAction(article, 'publish')} className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Publish</button>}{hasArticleAction('publish', article) && article.status === 'published' && <button type="button" onClick={() => runWorkflowAction(article, 'unpublish')} className="rounded-lg border border-amber-700 px-3 py-1.5 text-xs font-semibold text-amber-900">Unpublish</button>}{hasArticleAction('approve', article) && article.status === 'archived' && <button type="button" onClick={() => review(article, 'draft')} className="rounded-lg border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-maroon-900">Return to draft</button>}{hasArticleAction('approve', article) && article.status !== 'archived' && (article.status !== 'published' || hasArticleAction('publish', article)) && <button type="button" onClick={() => review(article, 'archived')} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800">Archive</button>}{hasArticleAction('delete', article) && article.status !== 'published' && <button type="button" onClick={() => remove(article)} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800">Delete</button>}</div>
            </div>
            {article.status === 'scheduled' && <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950"><p>Scheduled for {article.scheduledPublishAt ? new Date(article.scheduledPublishAt).toLocaleString() : 'an unavailable time'}.</p>{article.scheduleBlockedReason && <p role="status" className="mt-1 font-semibold text-amber-900">{article.scheduleBlockedReason}</p>}{hasArticleAction('publish', article) && <button type="button" onClick={() => cancelArticleSchedule(article)} className="mt-2 rounded-lg border border-blue-700 px-3 py-1.5 font-semibold text-blue-900">Cancel schedule</button>}</div>}
            {hasArticleAction('publish', article) && article.status === 'approved' && <div className="mt-3">{scheduleFor === String(article._id) ? <form onSubmit={(event) => schedulePublication(event, article)} className="grid gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 sm:grid-cols-[1fr_auto_auto]"><label className="text-xs font-semibold text-blue-950">Publish at your local time<input type="datetime-local" required min={localDateTimeInput(new Date(Date.now() + 60_000))} value={scheduleDateTime} onChange={(event) => setScheduleDateTime(event.target.value)} className="mt-1 w-full rounded-lg border border-blue-300 bg-white px-3 py-2 text-sm" /></label><button type="submit" disabled={!hasRealAuthor} className="self-end rounded-lg bg-blue-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Schedule publication</button><button type="button" onClick={() => { setScheduleFor(''); setScheduleDateTime(''); }} className="self-end rounded-lg border border-blue-700 px-3 py-2 text-xs font-semibold text-blue-900">Close</button><p className="text-[11px] leading-relaxed text-blue-900 sm:col-span-3">The backend checks due articles about every 30 seconds while running and catches up after a restart. Due content stays private if approval, author, or rights checks fail.</p></form> : <button type="button" disabled={!hasRealAuthor} title={!hasRealAuthor ? 'A linked author account is required before scheduling.' : 'Choose a future publication time'} onClick={() => { setScheduleFor(String(article._id)); setScheduleDateTime(suggestedScheduleTime()); }} className="rounded-lg border border-blue-700 px-3 py-1.5 text-xs font-semibold text-blue-900 disabled:opacity-50">Schedule publication</button>}</div>}
            {user?.role === 'super_admin' && historyFor === String(article._id) && <div className="mt-4 rounded-xl border border-saffron-600/30 bg-white p-3"><h5 className="font-semibold text-maroon-900">Read-only revision history</h5><p className="mt-1 text-xs leading-relaxed text-earth-600">Snapshots preserve the article state and authenticated editor role at each recorded change. This panel does not restore or publish versions.</p>{historyLoading ? <p className="mt-3 text-sm text-earth-600">Loading revisions…</p> : historyError ? <p role="alert" className="mt-3 text-sm text-red-800">{historyError}</p> : revisionHistory.length === 0 ? <p className="mt-3 text-sm text-earth-600">No saved revisions are available for this article yet.</p> : <div className="mt-3 space-y-2">{[...revisionHistory].reverse().map((revision) => <details key={`${revision.articleId}-${revision.revisionNumber}`} className="rounded-lg border border-gold-500/25 bg-ivory-50 p-3"><summary className="cursor-pointer text-sm font-semibold text-maroon-900">Revision {revision.revisionNumber} · {revision.action} · {new Date(revision.createdAt).toLocaleString()}</summary><p className="mt-2 text-[11px] text-earth-600">Recorded by role: {revision.actorRole} · account ID: {revision.actorId}</p><pre className="mt-2 max-h-96 overflow-auto rounded-lg bg-white p-3 text-[11px] leading-relaxed text-earth-800">{JSON.stringify(revision.snapshot, null, 2)}</pre></details>)}</div>}</div>}
          </article>;
        })}</div>}
      </div>
    </section>
  );
}
