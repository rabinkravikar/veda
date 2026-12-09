import React, { useEffect, useMemo, useRef, useState } from 'react';
import { apiClient } from '../../services/api.js';
import { hasAdminSacredContentAction } from './adminDashboardNavigation.js';
import AdminContentListControls from '../../components/admin/AdminContentListControls.jsx';
import { appendSamagriListItem, MAX_SAMAGRI_ITEMS, moveSamagriListItem, parseSamagriListText, patchSamagriListItem, removeSamagriListItem, serializeSamagriList } from '../../utils/samagriListEditor.js';
import { buildBhajanCategoryChoices } from '../../utils/bhajanCategories.js';
import { buildWorkspaceScopedSacredCategoryChoices } from '../../utils/sacredCategories.js';
import LocalMediaUpload from '../../components/common/LocalMediaUpload.jsx';

const FIELD_CLASS = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm text-earth-900';
const MANTRA_CATEGORIES = ['Vedic Mantras', 'Shaiva Mantras', 'Shakta Mantras', 'Vaishnava Mantras', 'Ganapatya Mantras', 'Surya Mantras', 'Navagraha Mantras', 'Stotras', 'Kavachas', 'Suktas', 'Beej Mantras'];
const MANTRA_TRADITIONS = ['Vedic', 'Puranic', 'Stotra', 'Agamic', 'Bija', 'Shanti', 'Shaiva', 'Shakta', 'Vaishnava', 'Ganapatya', 'Surya', 'Navagraha', 'Kavacha', 'Sukta'];
const PUJA_CATEGORIES = ['Panchopachara', 'Shodashopachara', 'Vedic Puja', 'Daily Puja', 'Devata Puja', 'Festival Puja', 'Griha Puja', 'Sanskara', 'Vrata', 'Special rituals'];
const SCRIPTURE_TRADITIONS = ['Shruti', 'Smriti', 'Itihasa', 'Purana', 'Agama', 'Darshana'];
const SCRIPTURE_CLASSIFICATIONS = ['Rigveda', 'Yajurveda', 'Samaveda', 'Atharvaveda', 'Upanishad', 'BhagavadGita', 'Ramayana', 'Mahabharata', 'Purana', 'DharmaShastra', 'Itihasa', 'Smriti', 'Agama', 'Darshana', 'Other'];
const KINDS = [
  { id: 'scripture', workspaceId: 'scriptures', label: 'Scriptures' },
  { id: 'mantra', workspaceId: 'mantras', label: 'Mantras & Stotras' },
  { id: 'bhajan', workspaceId: 'bhajans', label: 'Bhajans' },
  { id: 'shloka', workspaceId: 'shlokas', label: 'Shlokas' },
  { id: 'puja', workspaceId: 'puja-procedures', label: 'Puja procedures' },
];
const LANGUAGES = [['en', 'English'], ['ne', 'Nepali'], ['hi', 'Hindi'], ['sa', 'Sanskrit']];
const ARRAY_FIELDS = {
  scripture: ['chapters', 'sourceReferences'],
  mantra: ['traditionalReferences', 'relatedPractices'],
  bhajan: ['sourceReferences', 'tags'],
  shloka: ['wordByWordMeaning', 'traditionalCommentaries', 'sourceReferences', 'relatedVerses', 'tags'],
  puja: ['samagriList', 'mantras', 'steps', 'relevantShlokas', 'scripturalReferences'],
};
const ENDPOINTS = {
  scripture: '/admin/sacred/scriptures',
  mantra: '/admin/sacred/mantras',
  bhajan: '/admin/sacred/bhajans',
  shloka: '/admin/sacred/shlokas',
  puja: '/admin/sacred/puja-procedures',
};
const ARRAY_GUIDANCE = {
  chapters: '[{"number":1,"title":{"en":"Verified chapter title"},"summary":{"en":"Source-based summary"},"versesCount":0}]',
  wordByWordMeaning: '[{"word":"verified source token","transliterationIAST":"","meaning":{"en":"Editorial gloss"},"rights":{"basis":"original","translator":"Editor name"}}]',
  traditionalCommentaries: '[{"tradition":"","commentator":"","workTitle":"","text":{"en":""},"sourceReference":"" ,"rights":{"basis":"public_domain","sourceReference":"Edition/source","publicDomainBasis":"Documented basis"}}]',
  samagriList: '[{"item":{"en":"Verified item"},"quantity":"As recorded","isOptional":false}]',
  mantras: '[{"title":"","sanskritText":"","transliterationIAST":"","reference":"","rights":{"basis":"unknown"}}]',
  steps: '[{"stepNumber":1,"title":{"en":""},"sanskritMantra":"","mantraRights":{"basis":"unknown"},"instruction":{"en":""}}]',
  relevantShlokas: '[{"title":"","sanskritDevanagari":"","transliterationIAST":"","meaning":{"en":""},"reference":"","rights":{"basis":"unknown"}}]',
};
const blankLocalized = () => ({ en: '', ne: '', hi: '', sa: '' });
const blankRights = () => ({ basis: 'unknown', translator: '', rightsHolder: '', sourceReference: '', publicDomainBasis: '', licenseName: '', licenseUrl: '', permissionReference: '' });
const makeDraft = (kind) => {
  if (kind === 'scripture') return {
    slug: '', title: blankLocalized(), taxonomyTopicId: '', tradition: 'Shruti', classification: 'Other', description: blankLocalized(),
    sageCompiler: '', contributor: '', totalChapters: 0, totalVerses: 0, chapters: [], sourceReferences: [], coverImage: '', isFeatured: false,
    accessPolicy: { anyOf: ['public'] },
  };
  if (kind === 'mantra') return {
    slug: '', title: blankLocalized(), taxonomyTopicId: '', category: MANTRA_CATEGORIES[0], deity: '', contributor: '', rishi: '', chandas: '', tradition: 'Vedic',
    sanskritText: '', transliterationIAST: '', sanskritRights: blankRights(), transliterationRights: blankRights(), meaning: blankLocalized(), meaningRights: blankRights(), viniyoga: blankLocalized(), viniyogaRights: blankRights(), nyasa: blankLocalized(), nyasaRights: blankRights(),
    traditionalReferences: [], audioPronunciationUrl: '', audioPronunciationRights: blankRights(), audioRecitationUrl: '', audioRecitationRights: blankRights(), japaInstructions: blankLocalized(), japaInstructionsRights: blankRights(), relatedPractices: [],
    recommendedCount: 108, initiationStatus: 'not_reviewed', initiationNote: blankLocalized(), initiationNoteRights: blankRights(), accessPolicy: { anyOf: ['public'] },
  };
  if (kind === 'bhajan') return {
    slug: '', title: blankLocalized(), taxonomyTopicId: '', subtitle: blankLocalized(), subtitleRights: blankRights(), description: blankLocalized(), descriptionRights: blankRights(), deity: '', bhajanType: '', bhajanCategory: 'Other Bhajan', occasion: '', singer: '', composer: '', contributor: '',
    internalNotes: '',
    lyrics: '', lyricsRights: blankRights(), transliterationIAST: '', transliterationRights: blankRights(),
    meaning: blankLocalized(), meaningRights: blankRights(), sourceReferences: [], audioUrl: '', audioRights: blankRights(), videoUrl: '', videoRights: blankRights(), coverImage: '', coverImageRights: blankRights(),
    pdfUrl: '', pdfRights: blankRights(), tags: [], accessPolicy: { anyOf: ['public'] },
  };
  if (kind === 'shloka') return {
    scriptureSlug: '', taxonomyTopicId: '', chapterNumber: 1, verseNumber: 1, contributor: '', sanskritDevanagari: '', sanskritRights: blankRights(), transliterationIAST: '', transliterationRights: blankRights(), padachheda: '', padachhedaRights: blankRights(),
    wordByWordMeaning: [], translation: blankLocalized(), translationRights: blankRights(), bhavartha: blankLocalized(), bhavarthaRights: blankRights(),
    commentary: blankLocalized(), commentaryRights: blankRights(), traditionalCommentaries: [], sourceReferences: [], relatedVerses: [],
    chandas: '', audioUrl: '', audioRights: blankRights(), tags: [], isFeaturedDaily: false,
    accessPolicy: { anyOf: ['public'] },
  };
  return {
    slug: '', title: blankLocalized(), taxonomyTopicId: '', category: PUJA_CATEGORIES[0], deity: '', contributor: '', occasion: '', durationMinutes: 0,
    difficultyLevel: 'Beginner', overview: blankLocalized(), samagriList: [], preparation: blankLocalized(), sankalpa: blankLocalized(),
    mantras: [], steps: [], relevantShlokas: [], closingProcedures: blankLocalized(), scripturalReferences: [], pdfUrl: '', pdfRights: blankRights(),
    vidhiNotes: blankLocalized(), procedureRights: blankRights(), initiationStatus: 'not_reviewed', initiationNote: blankLocalized(),
    accessPolicy: { anyOf: ['public'] },
  };
};
const blankArrayText = (kind) => Object.fromEntries(ARRAY_FIELDS[kind].map((field) => [field, '[]']));
const recordLabel = (kind, record) => kind === 'shloka'
  ? `${record.scriptureSlug || 'Scripture'} · ${record.chapterNumber || '?'}:${record.verseNumber || '?'}`
  : (record.title?.en || record.slug || 'Untitled draft');
const accessLabel = (record) => (record.accessPolicy?.anyOf || ['public']).map((tier) => ({ public: 'Free', premium: 'Paid', sangha: 'Sangha', individual_purchase: 'Manual individual entitlement' }[tier] || tier)).join(' OR ');

function Input({ label, value, onChange, type = 'text', required = false, ...props }) {
  return <label className="block text-xs font-semibold text-earth-800">{label}{required && <span aria-hidden="true"> *</span>}<input type={type} value={value ?? ''} onChange={(event) => onChange(type === 'number' ? Number(event.target.value) : event.target.value)} required={required} className={FIELD_CLASS} {...props} /></label>;
}

function LocalizedEditor({ label, value, onChange, rows = 2, requiredEnglish = false }) {
  return <fieldset className="rounded-xl border border-gold-500/25 p-3"><legend className="px-1 text-xs font-bold text-maroon-900">{label}</legend><div className="grid gap-3 sm:grid-cols-2">{LANGUAGES.map(([code, language]) => <label key={`${label}-${code}`} className="block text-[11px] font-semibold text-earth-700">{language}{requiredEnglish && code === 'en' && <span aria-hidden="true"> *</span>}<textarea rows={rows} value={value?.[code] || ''} onChange={(event) => onChange(code, event.target.value)} required={requiredEnglish && code === 'en'} className={FIELD_CLASS} /></label>)}</div></fieldset>;
}

function RightsEditor({ label, value, onChange }) {
  const rights = { ...blankRights(), ...(value || {}) };
  const set = (key, nextValue) => onChange({ ...rights, [key]: nextValue });
  return <fieldset className="rounded-xl border border-gold-500/25 p-3"><legend className="px-1 text-xs font-bold text-maroon-900">{label} · content rights</legend>
    <label className="block text-xs font-semibold text-earth-800">Rights basis<select value={rights.basis} onChange={(event) => set('basis', event.target.value)} className={FIELD_CLASS}><option value="unknown">Not established — publishing blocked</option><option value="original">Original/editorial work</option><option value="public_domain">Public domain (document basis required)</option><option value="licensed">Licensed / permission granted</option></select></label>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">{[['translator', 'Translator / editor attribution'], ['rightsHolder', 'Rights holder'], ['sourceReference', 'Source / edition reference'], ['publicDomainBasis', 'Public-domain determination basis'], ['licenseName', 'License name'], ['licenseUrl', 'License URL (HTTPS)'], ['permissionReference', 'Permission record reference']].map(([key, title]) => <Input key={key} label={title} value={rights[key]} onChange={(nextValue) => set(key, nextValue)} />)}</div>
    <p className="mt-2 text-[11px] leading-relaxed text-earth-600">Only enter content you have verified. The CMS records your rights assertion; it does not independently verify licenses or public-domain status.</p>
  </fieldset>;
}

function ArrayEditor({ field, value, onChange }) {
  return <label className="block text-xs font-semibold text-earth-800">{field}
    <textarea rows={field === 'steps' || field === 'mantras' || field === 'relevantShlokas' || field === 'samagriList' ? 7 : 3} value={value} onChange={(event) => onChange(event.target.value)} spellCheck="false" className={`${FIELD_CLASS} font-mono text-[11px]`} />
    {ARRAY_GUIDANCE[field] && <span className="mt-1 block font-normal leading-relaxed text-earth-600">JSON array. Example shape: <code>{ARRAY_GUIDANCE[field]}</code></span>}
    {!ARRAY_GUIDANCE[field] && <span className="mt-1 block font-normal text-earth-600">JSON array of strings.</span>}
  </label>;
}

function SamagriListEditor({ value, onChange }) {
  const parsed = useMemo(() => parseSamagriListText(value), [value]);
  const updateItems = (items) => onChange(serializeSamagriList(items));
  const updateItem = (index, patch) => updateItems(patchSamagriListItem(parsed.items, index, patch));

  return <section className="space-y-3 rounded-xl border border-gold-500/25 bg-white/60 p-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h4 className="text-xs font-bold text-maroon-900">Puja materials / samagri</h4><p className="mt-1 text-[11px] font-normal text-earth-600">Edit structured material names, quantities, optional status, and list order. Entries remain drafts until the existing review checks pass.</p></div>
      <button type="button" onClick={() => updateItems(appendSamagriListItem(parsed.items))} disabled={!parsed.ok || parsed.items.length >= MAX_SAMAGRI_ITEMS} className="rounded-lg border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-maroon-900 disabled:opacity-50">Add material</button>
    </div>
    {!parsed.ok && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">{parsed.error} The raw text remains unchanged.</p>}
    {parsed.ok && parsed.items.length === 0 && <p className="rounded-lg bg-ivory-100 p-3 text-xs text-earth-700">No materials entered yet. Add only items verified against the selected source or tradition.</p>}
    {parsed.ok && parsed.items.map((entry, index) => {
      const localizedItem = entry.item && typeof entry.item === 'object' && !Array.isArray(entry.item) ? entry.item : {};
      return <div key={index} role="group" aria-label={`Samagri item ${index + 1}`} className="space-y-3 rounded-lg border border-gold-500/20 bg-ivory-50 p-3">
        <div className="flex items-center justify-between gap-3"><h5 className="text-xs font-bold text-maroon-900">Material {index + 1} of {parsed.items.length}</h5><div className="flex gap-1.5">
          <button type="button" aria-label={`Move samagri item ${index + 1} up`} onClick={() => updateItems(moveSamagriListItem(parsed.items, index, -1))} disabled={index === 0} className="rounded border border-gold-500/40 px-2.5 py-1 text-xs disabled:opacity-40">↑</button>
          <button type="button" aria-label={`Move samagri item ${index + 1} down`} onClick={() => updateItems(moveSamagriListItem(parsed.items, index, 1))} disabled={index === parsed.items.length - 1} className="rounded border border-gold-500/40 px-2.5 py-1 text-xs disabled:opacity-40">↓</button>
          <button type="button" aria-label={`Remove samagri item ${index + 1}`} onClick={() => updateItems(removeSamagriListItem(parsed.items, index))} className="rounded border border-red-300 px-2.5 py-1 text-xs text-red-800">Remove</button>
        </div></div>
        <LocalizedEditor label={`Material name ${index + 1}`} value={localizedItem} onChange={(language, text) => updateItem(index, { item: { ...localizedItem, [language]: text } })} />
        <div className="grid gap-3 sm:grid-cols-2"><Input label="Quantity / measure as recorded" value={entry.quantity ?? ''} maxLength={200} onChange={(quantity) => updateItem(index, { quantity })} />
          <label className="flex items-center gap-2 self-end rounded-lg bg-white p-3 text-xs font-semibold text-earth-800"><input type="checkbox" checked={Boolean(entry.isOptional)} onChange={(event) => updateItem(index, { isOptional: event.target.checked })} />Optional material</label>
        </div>
      </div>;
    })}
    <details className="rounded-lg border border-gold-500/25 bg-white p-3">
      <summary className="cursor-pointer text-xs font-semibold text-maroon-900">Advanced JSON fallback · samagriList</summary>
      <p className="mt-2 text-[11px] font-normal leading-relaxed text-earth-600">The structured editor and this JSON array share the same value. If existing data is malformed or uses an unsupported shape, it is preserved here for manual correction rather than silently discarded.</p>
      <div className="mt-2"><ArrayEditor field="samagriList" value={value} onChange={onChange} /></div>
    </details>
  </section>;
}

export default function AdminMantraPujaPanel({ isMasterAdmin = false, role = 'admin', adminAccess = null }) {
  const visibleKinds = useMemo(() => KINDS.filter((item) => hasAdminSacredContentAction(role, adminAccess, 'read', item.workspaceId)), [role, adminAccess]);
  const [kind, setKind] = useState(() => visibleKinds.find((item) => item.id === 'mantra')?.id || visibleKinds[0]?.id || 'mantra');
  const canAct = (action) => {
    const workspaceId = KINDS.find((item) => item.id === kind)?.workspaceId || '';
    return hasAdminSacredContentAction(role, adminAccess, action, workspaceId);
  };
  const canRead = canAct('read');
  const canCreate = canAct('create');
  const canEdit = canAct('edit');
  const canApprove = canAct('approve');
  const canPublish = canAct('publish');
  const canDelete = canAct('delete');
  const [contentSearch, setContentSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [contentStatus, setContentStatus] = useState('all');
  const [contentSort, setContentSort] = useState('updated_desc');
  const [contentPageNumber, setContentPageNumber] = useState(1);
  const [contentPageSize, setContentPageSize] = useState(10);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10, totalItems: 0, totalPages: 1 });
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [draft, setDraft] = useState(() => makeDraft(kind));
  const [draftKind, setDraftKind] = useState(() => kind);
  const [arrayText, setArrayText] = useState(() => blankArrayText(kind));
  const [importingScripture, setImportingScripture] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [rightsForms, setRightsForms] = useState({});
  const [selectedRightsId, setSelectedRightsId] = useState('');
  const [historyFor, setHistoryFor] = useState('');
  const [revisionHistory, setRevisionHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [recordsKind, setRecordsKind] = useState('');
  const [taxonomyTopics, setTaxonomyTopics] = useState([]);
  const [taxonomyLoading, setTaxonomyLoading] = useState(false);
  const [taxonomyError, setTaxonomyError] = useState('');
  const [managedBhajanCategories, setManagedBhajanCategories] = useState([]);
  const [managedSacredCategories, setManagedSacredCategories] = useState([]);
  const [managedSacredCategoriesWorkspaceId, setManagedSacredCategoriesWorkspaceId] = useState('');
  const [managedSacredCategoriesLoading, setManagedSacredCategoriesLoading] = useState(false);
  const [managedSacredCategoriesError, setManagedSacredCategoriesError] = useState('');
  const [bhajanCategoriesLoading, setBhajanCategoriesLoading] = useState(false);
  const [bhajanCategoriesError, setBhajanCategoriesError] = useState('');
  const listRequestSequence = useRef(0);
  const taxonomyRequestSequence = useRef(0);
  const bhajanCategoryRequestSequence = useRef(0);
  const sacredCategoryRequestSequence = useRef(0);

  const sacredCategoryWorkspaceId = KINDS.find((item) => item.id === kind)?.workspaceId || '';
  const draftCategoryWorkspaceId = KINDS.find((item) => item.id === draftKind)?.workspaceId || '';
  const sacredCategoryOptions = useMemo(() => buildWorkspaceScopedSacredCategoryChoices({
    legacyCategories: kind === 'mantra' ? MANTRA_CATEGORIES : PUJA_CATEGORIES,
    managedCategories: managedSacredCategories,
    managedWorkspaceId: managedSacredCategoriesWorkspaceId,
    workspaceId: sacredCategoryWorkspaceId,
    existingValue: draft.category,
    existingWorkspaceId: draftCategoryWorkspaceId,
  }), [kind, managedSacredCategories, managedSacredCategoriesWorkspaceId, sacredCategoryWorkspaceId, draft.category, draftCategoryWorkspaceId]);
  const bhajanCategoryOptions = useMemo(
    () => buildBhajanCategoryChoices(managedBhajanCategories, draft.bhajanCategory),
    [managedBhajanCategories, draft.bhajanCategory],
  );

  const load = async () => {
    const requestId = ++listRequestSequence.current;
    const requestedKind = kind;
    if (!canRead) { setRecords([]); setRecordsKind(requestedKind); setPagination({ page: 1, pageSize: contentPageSize, totalItems: 0, totalPages: 1 }); setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ search: debouncedSearch, status: contentStatus, sortBy: contentSort, page: String(contentPageNumber), pageSize: String(contentPageSize) });
      const response = await apiClient.get(`${ENDPOINTS[requestedKind]}?${params.toString()}`);
      if (requestId !== listRequestSequence.current) return;
      setRecords(Array.isArray(response?.data) ? response.data : []);
      setPagination(response?.meta?.pagination || { page: contentPageNumber, pageSize: contentPageSize, totalItems: response?.data?.length || 0, totalPages: 1 });
      setRecordsKind(requestedKind);
    } catch (requestError) {
      if (requestId === listRequestSequence.current) setError(requestError.message || 'Could not load sacred-content records.');
    } finally {
      if (requestId === listRequestSequence.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (visibleKinds.length && !visibleKinds.some((item) => item.id === kind)) setKind(visibleKinds[0].id);
  }, [visibleKinds, kind]);

  useEffect(() => {
    setRecords([]);
    setRecordsKind('');
    setEditingId('');
    setSelectedRightsId('');
    setHistoryFor('');
    setRevisionHistory([]);
    setHistoryError('');
    setDraft(makeDraft(kind));
    setDraftKind(kind);
    setArrayText(blankArrayText(kind));
    setError('');
    setNotice('');
  }, [kind, canRead]);
  useEffect(() => { setContentPageNumber(1); }, [kind, contentSearch, contentStatus, contentSort, contentPageSize]);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(contentSearch.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [contentSearch]);
  useEffect(() => {
    load();
    return () => { listRequestSequence.current += 1; };
  }, [kind, canRead, debouncedSearch, contentStatus, contentSort, contentPageNumber, contentPageSize]);
  useEffect(() => {
    const requestId = ++taxonomyRequestSequence.current;
    const workspaceId = KINDS.find((item) => item.id === kind)?.workspaceId || '';
    if (!(canRead || canCreate || canEdit) || !workspaceId) {
      setTaxonomyTopics([]); setTaxonomyError(''); setTaxonomyLoading(false);
      return () => { if (taxonomyRequestSequence.current === requestId) taxonomyRequestSequence.current += 1; };
    }
    setTaxonomyLoading(true); setTaxonomyError('');
    apiClient.get(`/admin/sacred/taxonomy-topics/${encodeURIComponent(workspaceId)}`)
      .then((response) => { if (taxonomyRequestSequence.current === requestId) setTaxonomyTopics(Array.isArray(response?.data) ? response.data : []); })
      .catch((requestError) => { if (taxonomyRequestSequence.current === requestId) { setTaxonomyTopics([]); setTaxonomyError(requestError.message || 'Managed taxonomy topics could not be loaded.'); } })
      .finally(() => { if (taxonomyRequestSequence.current === requestId) setTaxonomyLoading(false); });
    return () => { if (taxonomyRequestSequence.current === requestId) taxonomyRequestSequence.current += 1; };
  }, [kind, canRead, canCreate, canEdit]);

  useEffect(() => {
    const requestId = ++sacredCategoryRequestSequence.current;
    setManagedSacredCategories([]);
    setManagedSacredCategoriesWorkspaceId('');
    if (!['mantra', 'puja'].includes(kind) || !(canRead || canCreate || canEdit)) {
      setManagedSacredCategoriesError(''); setManagedSacredCategoriesLoading(false);
      return () => { if (sacredCategoryRequestSequence.current === requestId) sacredCategoryRequestSequence.current += 1; };
    }
    const workspaceId = sacredCategoryWorkspaceId;
    setManagedSacredCategoriesLoading(true); setManagedSacredCategoriesError('');
    apiClient.get(`/admin/sacred/category-options/${workspaceId}`)
      .then((response) => { if (sacredCategoryRequestSequence.current === requestId) { setManagedSacredCategories(Array.isArray(response?.data) ? response.data : []); setManagedSacredCategoriesWorkspaceId(workspaceId); } })
      .catch((requestError) => { if (sacredCategoryRequestSequence.current === requestId) { setManagedSacredCategories([]); setManagedSacredCategoriesWorkspaceId(''); setManagedSacredCategoriesError(requestError.message || 'Managed categories could not be loaded.'); } })
      .finally(() => { if (sacredCategoryRequestSequence.current === requestId) setManagedSacredCategoriesLoading(false); });
    return () => { if (sacredCategoryRequestSequence.current === requestId) sacredCategoryRequestSequence.current += 1; };
  }, [kind, canRead, canCreate, canEdit, sacredCategoryWorkspaceId]);
  useEffect(() => {
    const requestId = ++bhajanCategoryRequestSequence.current;
    if (kind !== 'bhajan' || !(canRead || canCreate || canEdit)) {
      setManagedBhajanCategories([]); setBhajanCategoriesError(''); setBhajanCategoriesLoading(false);
      return () => { if (bhajanCategoryRequestSequence.current === requestId) bhajanCategoryRequestSequence.current += 1; };
    }
    setBhajanCategoriesLoading(true); setBhajanCategoriesError('');
    apiClient.get('/admin/sacred/bhajan-categories')
      .then((response) => { if (bhajanCategoryRequestSequence.current === requestId) setManagedBhajanCategories(Array.isArray(response?.data) ? response.data : []); })
      .catch((requestError) => { if (bhajanCategoryRequestSequence.current === requestId) { setManagedBhajanCategories([]); setBhajanCategoriesError(requestError.message || 'Managed Bhajan categories could not be loaded.'); } })
      .finally(() => { if (bhajanCategoryRequestSequence.current === requestId) setBhajanCategoriesLoading(false); });
    return () => { if (bhajanCategoryRequestSequence.current === requestId) bhajanCategoryRequestSequence.current += 1; };
  }, [kind, canRead, canCreate, canEdit]);

  const setField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const setLocalized = (key, language, value) => setDraft((current) => ({ ...current, [key]: { ...current[key], [language]: value } }));
  const updateArray = (key, value) => setArrayText((current) => ({ ...current, [key]: value }));
  const localUpload = (field, label, accept) => editingId && canEdit
    ? <LocalMediaUpload key={`${kind}-${field}`} recordType={kind} recordId={editingId} field={field} label={label} accept={accept} onUploaded={(url) => setField(field, url)} />
    : null;
  const resetEditor = () => { setEditingId(''); setDraft(makeDraft(kind)); setDraftKind(kind); setArrayText(blankArrayText(kind)); setError(''); setNotice(''); };

  const editRecord = (record) => {
    setEditingId(record._id);
    setDraft({ ...makeDraft(kind), ...record, accessPolicy: { anyOf: record.accessPolicy?.anyOf?.length ? [...record.accessPolicy.anyOf] : ['public'] } });
    setDraftKind(kind);
    setArrayText(Object.fromEntries(ARRAY_FIELDS[kind].map((field) => [field, JSON.stringify(record[field] || [], null, 2)])));
    setError('');
    setNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleTier = (tier) => setDraft((current) => {
    const selected = current.accessPolicy.anyOf || [];
    const next = selected.includes(tier) ? selected.filter((item) => item !== tier) : [...selected, tier];
    return { ...current, accessPolicy: { ...current.accessPolicy, anyOf: next } };
  });

  const buildPayload = () => {
    const payload = { ...draft };
    for (const key of ['_id', '__v', 'status', 'reviewedBy', 'publishedAt', 'rightsReview', 'createdAt', 'updatedAt', 'scripture', 'contentPath', 'importProvenance', 'sourceProvenance', 'sourceOrder', 'sourceNumbering']) delete payload[key];
    for (const field of ARRAY_FIELDS[kind]) {
      let parsed;
      try { parsed = JSON.parse(arrayText[field] || '[]'); }
      catch { throw new Error(`${field} must be valid JSON.`); }
      if (!Array.isArray(parsed)) throw new Error(`${field} must be a JSON array.`);
      if (kind === 'mantra' && ['traditionalReferences', 'relatedPractices'].includes(field)) {
        payload[field] = parsed.map((entry) => String(entry).trim()).filter(Boolean);
      } else if (kind === 'bhajan' && ['sourceReferences', 'tags'].includes(field)) {
        payload[field] = parsed.map((entry) => String(entry).trim()).filter(Boolean);
      } else if (kind === 'shloka' && field === 'tags') {
        payload.tags = parsed.map((entry) => String(entry).trim()).filter(Boolean);
      } else payload[field] = parsed;
    }
    if (kind === 'mantra') payload.recommendedCount = Number(payload.recommendedCount || 108);
    if (kind === 'puja') payload.durationMinutes = Number(payload.durationMinutes || 0);
    if (kind === 'scripture') {
      payload.totalChapters = Number(payload.totalChapters || 0);
      payload.totalVerses = Number(payload.totalVerses || 0);
    }
    if (kind === 'shloka') {
      payload.chapterNumber = Number(payload.chapterNumber);
      payload.verseNumber = Number(payload.verseNumber);
    }
    return payload;
  };

  const save = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (editingId ? !canEdit : !canCreate) { setError('This account is not assigned this sacred-content action.'); return; }
    if (!draft.accessPolicy?.anyOf?.length) { setError('Choose at least one access class.'); return; }
    setSaving(true);
    try {
      const payload = buildPayload();
      const response = editingId
        ? await apiClient.patch(`${ENDPOINTS[kind]}/${encodeURIComponent(editingId)}`, payload)
        : await apiClient.post(ENDPOINTS[kind], payload);
      const saved = response?.data;
      if (editingId || canEdit) setEditingId(saved?._id || editingId);
      else { setDraft(makeDraft(kind)); setArrayText(blankArrayText(kind)); setEditingId(''); }
      setNotice(saved?.status === 'published'
        ? 'Internal notes saved; published content and its current rights review are unchanged.'
        : 'Draft saved. Material text/source edits require a fresh rights review, then a separate publication action.');
      await load();
    } catch (requestError) {
      setError(requestError.message || 'The record could not be saved. Check the structured fields and try again.');
    } finally { setSaving(false); }
  };

  const importBhagavadGitaDraft = async () => {
    if (!window.confirm('Import the pinned Sanskrit-only Bhagavad Gita package (18 chapters, 700 verses) as private unpublished drafts? This does not add translations or commentary and cannot publish content.')) return;
    setError(''); setNotice(''); setImportingScripture(true);
    try {
      const response = await apiClient.post('/admin/scripture-imports/bhagavad-gita-sanskrit', { confirm: true });
      const result = response?.data || {};
      const importSummary = result.result === 'already_imported'
        ? 'No existing records were changed.'
        : `Created ${result.scripturesCreated || 0} Scripture record(s) and ${result.versesCreated || 0} verse drafts; ${result.versesAlreadyPresent || 0} package verses already matched.`;
      setNotice(`${response?.message || 'Import checked.'} ${importSummary} Package: ${result.packageId || 'Bhagavad Gita Sanskrit'}. Current status: ${result.status || 'draft'}.`);
      await load();
    } catch (requestError) {
      setError(requestError.message || 'The fixed Scripture package could not be imported.');
    } finally { setImportingScripture(false); }
  };

  const review = async (record, status) => {
    if (!canPublish) { setError('This account is not assigned to publish or archive sacred content.'); return; }
    if (status === 'archived' && !window.confirm(`Archive this ${kind} entry “${recordLabel(kind, record)}”? It will no longer appear publicly. You can return it to draft later.`)) return;
    setError(''); setNotice('');
    try {
      await apiClient.patch(`${ENDPOINTS[kind]}/${encodeURIComponent(record._id)}/review`, { status });
      setNotice(status === 'published' ? 'Record reviewed and published.' : `Record marked ${status}.`);
      await load();
      if (editingId === record._id && status !== 'published') setEditingId(record._id);
    } catch (requestError) {
      setError(requestError.message || 'Review action failed. A record cannot publish until required fields are complete.');
    }
  };

  const rightsFormFor = (record) => rightsForms[record._id] || { sourceEdition: '', licenseBasis: '', note: '' };
  const setRightsFormField = (record, key, value) => setRightsForms((current) => ({
    ...current,
    [record._id]: { ...rightsFormFor(record), [key]: value },
  }));
  const decideRightsReview = async (record, status) => {
    if (!canApprove) { setError('This account is not assigned to approve sacred-content rights reviews.'); return; }
    const form = rightsFormFor(record);
    if (form.note.trim().length < 10) { setError('Add a review note or rejection reason of at least 10 characters.'); return; }
    if (status === 'reviewed' && (form.sourceEdition.trim().length < 3 || form.licenseBasis.trim().length < 10)) {
      setError('A human approval needs a source/edition and a documented license basis.'); return;
    }
    setError(''); setNotice('');
    try {
      const payload = { status, note: form.note.trim() };
      if (status !== 'pending') {
        payload.sourceEdition = form.sourceEdition.trim();
        payload.licenseBasis = form.licenseBasis.trim();
      }
      const response = await apiClient.patch(`${ENDPOINTS[kind]}/${encodeURIComponent(record._id)}/rights-review`, payload);
      setNotice(response?.message || `Rights review marked ${status}. Publication remains separate.`);
      await load();
    } catch (requestError) { setError(requestError.message || 'Rights review could not be saved.'); }
  };

  const remove = async (record) => {
    if (!canDelete) { setError('This account is not assigned to delete sacred content.'); return; }
    if (record.status === 'published') { setError('Archive a published entry before deleting it.'); return; }
    if (!window.confirm(`Delete this ${kind} entry “${recordLabel(kind, record)}”? This cannot be undone.`)) return;
    setError(''); setNotice('');
    try {
      await apiClient.delete(`${ENDPOINTS[kind]}/${encodeURIComponent(record._id)}`);
      setNotice('Draft/archived entry deleted.');
      if (editingId === record._id) resetEditor();
      await load();
    } catch (requestError) { setError(requestError.message || 'The entry could not be deleted.'); }
  };

  const toggleRevisionHistory = async (record) => {
    if (!canRead) return;
    const contentId = String(record._id || '');
    if (!contentId) return;
    if (historyFor === contentId) { setHistoryFor(''); setRevisionHistory([]); setHistoryError(''); return; }
    setHistoryFor(contentId); setRevisionHistory([]); setHistoryError(''); setHistoryLoading(true);
    try {
      const response = await apiClient.get(`${ENDPOINTS[kind]}/${encodeURIComponent(contentId)}/revisions`);
      setRevisionHistory(Array.isArray(response?.data) ? response.data : []);
    } catch (requestError) {
      setHistoryError(requestError.message || 'Revision history could not be loaded.');
    } finally { setHistoryLoading(false); }
  };

  const visibleRecords = canRead && recordsKind === kind ? records : [];
  const allSortedRecords = visibleRecords;
  const sortedRecords = visibleRecords;
  const contentPage = { ...pagination, items: visibleRecords };
  const selectedRightsRecord = allSortedRecords.find((record) => record._id === selectedRightsId) || allSortedRecords[0];
  const selectedRightsForm = selectedRightsRecord ? rightsFormFor(selectedRightsRecord) : null;

  return (
    <section className="sacred-manuscript-card space-y-6 rounded-2xl p-5 sm:p-6">
      <header>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">{isMasterAdmin ? 'Master Admin' : 'Assigned Admin'} · Scripture, Mantra, Bhajan, Shloka & Puja CMS</h2>
        <p className="mt-1 text-sm leading-relaxed text-earth-700">Create unlimited content records, edit every entry field, assign Free/Paid/Sangha/manual individual-purchase access, and keep rights review separate from publication. Material text/source edits reset rights approval; publication still requires a distinct review action. Paid membership requires an active, payment-verified membership; automated checkout is not configured.</p>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Sacred content type">
        {visibleKinds.map((item) => <button key={item.id} type="button" role="tab" aria-selected={kind === item.id} onClick={() => setKind(item.id)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${kind === item.id ? 'bg-maroon-800 text-white' : 'border border-gold-500/40 bg-ivory-50 text-maroon-900'}`}>{item.label}</button>)}
      </div>

      {isMasterAdmin && kind === 'scripture' && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4"><h3 className="text-sm font-bold text-amber-950">Pinned Sanskrit Bhagavad Gita source package</h3><p className="mt-1 text-xs leading-relaxed text-amber-950">Imports only the checked-in Sanskrit Devanagari source as 18 chapters and 700 private drafts. Wikisource revision, attribution, and CC BY-SA provenance are retained; item-level rights review remains pending. No IAST, translations, meanings, Bhavartha, or commentary are supplied.</p><button type="button" onClick={importBhagavadGitaDraft} disabled={importingScripture || loading} className="mt-3 rounded-lg bg-maroon-800 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{importingScripture ? 'Importing…' : 'Import fixed package as drafts'}</button></div>}

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {managedSacredCategoriesLoading && ['mantra', 'puja'].includes(kind) && <p role="status" className="rounded-lg border border-gold-500/25 bg-white/60 p-3 text-xs text-earth-700">Loading managed categories…</p>}
      {managedSacredCategoriesError && ['mantra', 'puja'].includes(kind) && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">{managedSacredCategoriesError} Standard and existing category values remain available.</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.85fr)]">
        {(canCreate || (editingId && canEdit)) && draftKind === kind && <form onSubmit={save} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-sacred text-xl font-bold text-maroon-900">{editingId ? 'Edit entry' : 'New private draft'}</h3>{editingId && <button type="button" onClick={resetEditor} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold text-maroon-900">New entry / cancel</button>}</div>

          {(kind === 'mantra' || kind === 'puja' || kind === 'bhajan') && <>
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Slug" value={draft.slug} required onChange={(value) => setField('slug', value)} placeholder="lowercase-hyphenated-slug" /><Input label="Deity" value={draft.deity} required onChange={(value) => setField('deity', value)} /></div>
            <LocalizedEditor label="Entry title" value={draft.title} onChange={(language, value) => setLocalized('title', language, value)} requiredEnglish />
            {kind === 'bhajan' ? <div className="grid gap-3 sm:grid-cols-2"><Input label="Bhajan form / type (shown in public filters)" value={draft.bhajanType} required maxLength={120} onChange={(value) => setField('bhajanType', value)} placeholder="e.g. Aarti, Chalisa, Kirtan" /><label className="block text-xs font-semibold text-earth-800">Language category<select required value={draft.bhajanCategory} onChange={(event) => setField('bhajanCategory', event.target.value)} className={FIELD_CLASS}>{bhajanCategoryOptions.map((category) => <option key={category.value} value={category.value}>{category.label}{category.legacy ? ' (existing; preserved)' : ''}</option>)}</select><span className="mt-1 block font-normal text-earth-600">{bhajanCategoriesLoading ? 'Loading managed categories… ' : ''}Additional active values come from the Master Admin taxonomy.</span></label><Input label="Occasion / use" value={draft.occasion} onChange={(value) => setField('occasion', value)} /><Input label="Singer / performer" value={draft.singer} onChange={(value) => setField('singer', value)} /><Input label="Composer / author (if established)" value={draft.composer} onChange={(value) => setField('composer', value)} />{bhajanCategoriesError && <p role="status" className="sm:col-span-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">{bhajanCategoriesError} Standard and existing values remain available.</p>}<p className="sm:col-span-2 text-xs font-normal text-earth-600">Manage additions in <a className="font-semibold text-maroon-800 underline" href="#admin-taxonomy">Content taxonomy</a>: Bhajans → Language / category → Category. Existing labels stay selectable if they are not in the active list.</p></div> : <label className="block text-xs font-semibold text-earth-800">Category<select required value={draft.category} onChange={(event) => setField('category', event.target.value)} className={FIELD_CLASS}>{sacredCategoryOptions.map((category) => <option key={category.value} value={category.value}>{category.label}{category.legacy ? ' (existing; preserved)' : ''}</option>)}</select></label>}
          </>}

          <label className="block text-xs font-semibold text-earth-800">Managed taxonomy topic · optional
            <select value={draft.taxonomyTopicId || ''} onChange={(event) => setField('taxonomyTopicId', event.target.value)} className={FIELD_CLASS}>
              <option value="">Unlinked · keep this entry's existing category fields</option>
              {draft.taxonomyTopicId && !taxonomyTopics.some((topic) => String(topic._id) === String(draft.taxonomyTopicId)) && <option value={draft.taxonomyTopicId} disabled>Existing topic link unavailable · {draft.contentPath?.topic || draft.taxonomyTopicId}</option>}
              {taxonomyTopics.map((topic) => <option key={topic._id} value={topic._id}>{topic.label || topic.contentPath?.topic || topic._id}</option>)}
            </select>
            <span className="mt-1 block font-normal text-earth-600">{taxonomyLoading ? 'Loading active topics… ' : ''}Selecting a topic stores its link and a server-derived path. Existing language/category values are not mapped or overwritten.</span>
          </label>
          <Input label="Author / contributor (only when established)" value={draft.contributor} maxLength={300} onChange={(value) => setField('contributor', value)} placeholder="Leave blank when unknown" />
          {taxonomyError && <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">{taxonomyError} Existing category fields remain unchanged.</p>}

          {kind === 'scripture' && <>
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Canonical slug" value={draft.slug} required onChange={(value) => setField('slug', value)} placeholder="e.g. verified-text-name" /><Input label="Attributed sage / compiler (only when established)" value={draft.sageCompiler} onChange={(value) => setField('sageCompiler', value)} /></div>
            <LocalizedEditor label="Scripture title" value={draft.title} onChange={(language, value) => setLocalized('title', language, value)} requiredEnglish />
            <div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-earth-800">Canonical grouping<select value={draft.tradition} onChange={(event) => setField('tradition', event.target.value)} className={FIELD_CLASS}>{SCRIPTURE_TRADITIONS.map((entry) => <option key={entry}>{entry}</option>)}</select></label><label className="block text-xs font-semibold text-earth-800">Classification<select value={draft.classification} onChange={(event) => setField('classification', event.target.value)} className={FIELD_CLASS}>{SCRIPTURE_CLASSIFICATIONS.map((entry) => <option key={entry}>{entry}</option>)}</select></label></div>
            <LocalizedEditor label="Description / editorial summary" value={draft.description} onChange={(language, value) => setLocalized('description', language, value)} requiredEnglish />
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Total chapters (verified count)" type="number" min="0" value={draft.totalChapters} onChange={(value) => setField('totalChapters', value)} /><Input label="Total verses (verified count)" type="number" min="0" value={draft.totalVerses} onChange={(value) => setField('totalVerses', value)} /></div>
            <div className="grid gap-3 md:grid-cols-2"><ArrayEditor field="chapters" value={arrayText.chapters} onChange={(value) => updateArray('chapters', value)} /><ArrayEditor field="sourceReferences" value={arrayText.sourceReferences} onChange={(value) => updateArray('sourceReferences', value)} /></div>
            <Input label="Cover image URL or private local reference" value={draft.coverImage} onChange={(value) => setField('coverImage', value)} />
            {localUpload('coverImage', 'Upload private cover image', 'image/jpeg,image/png')}
            <label className="flex items-center gap-2 rounded-xl bg-ivory-50 p-3 text-sm font-semibold text-earth-800"><input type="checkbox" checked={Boolean(draft.isFeatured)} onChange={(event) => setField('isFeatured', event.target.checked)} />Feature in the Scripture Library after review</label>
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">Scripture records start private. Publishing requires a verified source reference and at least one chapter. Do not add unverified citations or copied text.</p>
          </>}

          {kind === 'mantra' && <>
            <div className="grid gap-3 sm:grid-cols-3"><Input label="Rishi (leave blank if not established)" value={draft.rishi} onChange={(value) => setField('rishi', value)} /><Input label="Chandas (leave blank if not established)" value={draft.chandas} onChange={(value) => setField('chandas', value)} /><label className="block text-xs font-semibold text-earth-800">Tradition label<select value={draft.tradition} onChange={(event) => setField('tradition', event.target.value)} className={FIELD_CLASS}>{MANTRA_TRADITIONS.map((tradition) => <option key={tradition}>{tradition}</option>)}</select></label></div>
            <label className="block text-xs font-semibold text-earth-800">Sanskrit text · Devanagari<textarea rows="4" value={draft.sanskritText} onChange={(event) => setField('sanskritText', event.target.value)} className={FIELD_CLASS} /></label>
            <RightsEditor label="Sanskrit text" value={draft.sanskritRights} onChange={(value) => setField('sanskritRights', value)} />
            <label className="block text-xs font-semibold text-earth-800">IAST transliteration<textarea rows="3" value={draft.transliterationIAST} onChange={(event) => setField('transliterationIAST', event.target.value)} className={FIELD_CLASS} /></label>
            <RightsEditor label="Transliteration" value={draft.transliterationRights} onChange={(value) => setField('transliterationRights', value)} />
            <LocalizedEditor label="Meaning" value={draft.meaning} onChange={(language, value) => setLocalized('meaning', language, value)} />
            <RightsEditor label="Meaning / translation" value={draft.meaningRights} onChange={(value) => setField('meaningRights', value)} />
            <div className="grid gap-3 md:grid-cols-2"><LocalizedEditor label="Viniyoga" value={draft.viniyoga} onChange={(language, value) => setLocalized('viniyoga', language, value)} /><LocalizedEditor label="Nyasa (where applicable)" value={draft.nyasa} onChange={(language, value) => setLocalized('nyasa', language, value)} /></div>
            <div className="grid gap-3 md:grid-cols-2"><RightsEditor label="Viniyoga text" value={draft.viniyogaRights} onChange={(value) => setField('viniyogaRights', value)} /><RightsEditor label="Nyasa text" value={draft.nyasaRights} onChange={(value) => setField('nyasaRights', value)} /></div>
            <LocalizedEditor label="Japa instructions" value={draft.japaInstructions} onChange={(language, value) => setLocalized('japaInstructions', language, value)} />
            <RightsEditor label="Japa instructions" value={draft.japaInstructionsRights} onChange={(value) => setField('japaInstructionsRights', value)} />
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Suggested count" type="number" min="1" value={draft.recommendedCount} onChange={(value) => setField('recommendedCount', value)} /><label className="block text-xs font-semibold text-earth-800">Guru-initiation classification<select value={draft.initiationStatus} onChange={(event) => setField('initiationStatus', event.target.value)} className={FIELD_CLASS}><option value="not_reviewed">Not reviewed — cannot publish</option><option value="required">Guru initiation required</option><option value="not_required">Reviewed: not required</option><option value="tradition_dependent">Tradition-dependent</option></select></label></div>
            <LocalizedEditor label="Initiation guidance / note" value={draft.initiationNote} onChange={(language, value) => setLocalized('initiationNote', language, value)} />
            <RightsEditor label="Initiation guidance / note" value={draft.initiationNoteRights} onChange={(value) => setField('initiationNoteRights', value)} />
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Pronunciation audio URL (HTTPS)" value={draft.audioPronunciationUrl} onChange={(value) => setField('audioPronunciationUrl', value)} /><Input label="Recitation audio URL (HTTPS)" value={draft.audioRecitationUrl} onChange={(value) => setField('audioRecitationUrl', value)} /></div>
            <div className="grid gap-3 sm:grid-cols-2">{localUpload('audioPronunciationUrl', 'Upload pronunciation audio', 'audio/mpeg,audio/wav,audio/ogg')}{localUpload('audioRecitationUrl', 'Upload recitation audio', 'audio/mpeg,audio/wav,audio/ogg')}</div>
            <div className="grid gap-3 md:grid-cols-2"><RightsEditor label="Pronunciation audio" value={draft.audioPronunciationRights} onChange={(value) => setField('audioPronunciationRights', value)} /><RightsEditor label="Recitation audio" value={draft.audioRecitationRights} onChange={(value) => setField('audioRecitationRights', value)} /></div>
            <div className="grid gap-3 sm:grid-cols-2">{['traditionalReferences', 'relatedPractices'].map((field) => <ArrayEditor key={field} field={field} value={arrayText[field]} onChange={(value) => updateArray(field, value)} />)}</div>
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">Audio can be uploaded to private local storage for this saved record. Published reads recheck current rights, publication, access class, and workspace permissions.</p>
          </>}

          {kind === 'bhajan' && <>
            <LocalizedEditor label="Subtitle" value={draft.subtitle} onChange={(language, value) => setLocalized('subtitle', language, value)} />
            <RightsEditor label="Subtitle" value={draft.subtitleRights} onChange={(value) => setField('subtitleRights', value)} />
            <LocalizedEditor label="Description / devotional context" value={draft.description} onChange={(language, value) => setLocalized('description', language, value)} rows={4} />
            <RightsEditor label="Description" value={draft.descriptionRights} onChange={(value) => setField('descriptionRights', value)} />
            <label className="block text-xs font-semibold text-earth-800">Internal notes · Master Admin only<textarea rows={4} maxLength={4000} value={draft.internalNotes} onChange={(event) => setField('internalNotes', event.target.value)} className={FIELD_CLASS} /><span className="mt-1 block font-normal text-earth-600">Private editorial context only; never shown in the public Bhajan library and separate from rights-review notes.</span></label>
            <label className="block text-xs font-semibold text-earth-800">Bhajan lyrics<textarea rows="8" value={draft.lyrics} onChange={(event) => setField('lyrics', event.target.value)} className={FIELD_CLASS} /></label>
            <RightsEditor label="Lyrics / original text" value={draft.lyricsRights} onChange={(value) => setField('lyricsRights', value)} />
            <label className="block text-xs font-semibold text-earth-800">IAST transliteration<textarea rows="4" value={draft.transliterationIAST} onChange={(event) => setField('transliterationIAST', event.target.value)} className={FIELD_CLASS} /></label>
            <RightsEditor label="Transliteration" value={draft.transliterationRights} onChange={(value) => setField('transliterationRights', value)} />
            <LocalizedEditor label="Meaning / translation" value={draft.meaning} onChange={(language, value) => setLocalized('meaning', language, value)} />
            <RightsEditor label="Meaning / translation" value={draft.meaningRights} onChange={(value) => setField('meaningRights', value)} />
            <div className="grid gap-3 md:grid-cols-2"><ArrayEditor field="sourceReferences" value={arrayText.sourceReferences} onChange={(value) => updateArray('sourceReferences', value)} /><ArrayEditor field="tags" value={arrayText.tags} onChange={(value) => updateArray('tags', value)} /></div>
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Audio URL (HTTPS or local path)" value={draft.audioUrl} onChange={(value) => setField('audioUrl', value)} /><Input label="Video URL (HTTPS or local path)" value={draft.videoUrl} onChange={(value) => setField('videoUrl', value)} /><Input label="Cover image URL (HTTPS or local path)" value={draft.coverImage} onChange={(value) => setField('coverImage', value)} /><Input label="PDF URL (HTTPS or local path)" value={draft.pdfUrl} onChange={(value) => setField('pdfUrl', value)} /></div>
            <div className="grid gap-3 sm:grid-cols-2">{localUpload('audioUrl', 'Upload private audio', 'audio/mpeg,audio/wav,audio/ogg')}{localUpload('videoUrl', 'Upload private MP4 video', 'video/mp4')}{localUpload('coverImage', 'Upload private cover image', 'image/jpeg,image/png')}{localUpload('pdfUrl', 'Upload private PDF', 'application/pdf')}</div>
            <div className="grid gap-3 md:grid-cols-2"><RightsEditor label="Linked audio" value={draft.audioRights} onChange={(value) => setField('audioRights', value)} /><RightsEditor label="Linked video" value={draft.videoRights} onChange={(value) => setField('videoRights', value)} /><RightsEditor label="Cover image" value={draft.coverImageRights} onChange={(value) => setField('coverImageRights', value)} /><RightsEditor label="Linked PDF" value={draft.pdfRights} onChange={(value) => setField('pdfRights', value)} /></div>
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">Bhajan types remain free-form. Bounded local uploads are private until the saved record reference, rights review, publication, and current viewer access all permit delivery; existing external links remain supported.</p>
          </>}

          {kind === 'shloka' && <>
            <div className="grid gap-3 sm:grid-cols-3"><Input label="Scripture slug" value={draft.scriptureSlug} required onChange={(value) => setField('scriptureSlug', value)} placeholder="e.g. bhagavad-gita" /><Input label="Chapter" type="number" min="1" value={draft.chapterNumber} required onChange={(value) => setField('chapterNumber', value)} /><Input label="Verse" type="number" min="1" value={draft.verseNumber} required onChange={(value) => setField('verseNumber', value)} /></div>
            <label className="block text-xs font-semibold text-earth-800">Sanskrit text · Devanagari<textarea rows="4" value={draft.sanskritDevanagari} onChange={(event) => setField('sanskritDevanagari', event.target.value)} className={FIELD_CLASS} /></label>
            <RightsEditor label="Sanskrit source text" value={draft.sanskritRights} onChange={(value) => setField('sanskritRights', value)} />
            <label className="block text-xs font-semibold text-earth-800">IAST transliteration<textarea rows="3" value={draft.transliterationIAST} onChange={(event) => setField('transliterationIAST', event.target.value)} className={FIELD_CLASS} /></label>
            <RightsEditor label="IAST transliteration" value={draft.transliterationRights} onChange={(value) => setField('transliterationRights', value)} />
            <label className="block text-xs font-semibold text-earth-800">Padaccheda / word division<textarea rows="2" value={draft.padachheda} onChange={(event) => setField('padachheda', event.target.value)} className={FIELD_CLASS} /></label>
            <RightsEditor label="Padaccheda / word division" value={draft.padachhedaRights} onChange={(value) => setField('padachhedaRights', value)} />
            <ArrayEditor field="wordByWordMeaning" value={arrayText.wordByWordMeaning} onChange={(value) => updateArray('wordByWordMeaning', value)} />
            <LocalizedEditor label="Translation (English required to publish)" value={draft.translation} onChange={(language, value) => setLocalized('translation', language, value)} />
            <RightsEditor label="Translation" value={draft.translationRights} onChange={(value) => setField('translationRights', value)} />
            <LocalizedEditor label="Bhavartha / interpretive sense" value={draft.bhavartha} onChange={(language, value) => setLocalized('bhavartha', language, value)} />
            <RightsEditor label="Bhavartha" value={draft.bhavarthaRights} onChange={(value) => setField('bhavarthaRights', value)} />
            <LocalizedEditor label="Editorial commentary" value={draft.commentary} onChange={(language, value) => setLocalized('commentary', language, value)} />
            <RightsEditor label="Editorial commentary" value={draft.commentaryRights} onChange={(value) => setField('commentaryRights', value)} />
            <div className="grid gap-3 md:grid-cols-2"><ArrayEditor field="traditionalCommentaries" value={arrayText.traditionalCommentaries} onChange={(value) => updateArray('traditionalCommentaries', value)} /><ArrayEditor field="sourceReferences" value={arrayText.sourceReferences} onChange={(value) => updateArray('sourceReferences', value)} /></div>
            <ArrayEditor field="relatedVerses" value={arrayText.relatedVerses} onChange={(value) => updateArray('relatedVerses', value)} />
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Chandas" value={draft.chandas} onChange={(value) => setField('chandas', value)} /><Input label="Audio URL (HTTPS)" value={draft.audioUrl} onChange={(value) => setField('audioUrl', value)} /></div>
            {localUpload('audioUrl', 'Upload private Shloka audio', 'audio/mpeg,audio/wav,audio/ogg')}
            <RightsEditor label="Shloka audio" value={draft.audioRights} onChange={(value) => setField('audioRights', value)} />
            <ArrayEditor field="tags" value={arrayText.tags} onChange={(value) => updateArray('tags', value)} />
            <label className="flex items-center gap-2 rounded-xl bg-ivory-50 p-3 text-sm font-semibold text-earth-800"><input type="checkbox" checked={Boolean(draft.isFeaturedDaily)} onChange={(event) => setField('isFeaturedDaily', event.target.checked)} />Mark as featured daily Shloka after review</label>
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">A Shloka can be published only for an existing published scripture and after Sanskrit, IAST, and English meaning are reviewed.</p>
          </>}

          {kind === 'puja' && <>
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Occasion / use" value={draft.occasion} onChange={(value) => setField('occasion', value)} /><Input label="Approximate duration (minutes)" type="number" min="0" value={draft.durationMinutes} onChange={(value) => setField('durationMinutes', value)} /></div>
            <label className="block text-xs font-semibold text-earth-800">Difficulty<select value={draft.difficultyLevel} onChange={(event) => setField('difficultyLevel', event.target.value)} className={FIELD_CLASS}><option>Beginner</option><option>Intermediate</option><option>Elaborate Vedic</option></select></label>
            <LocalizedEditor label="Puja introduction" value={draft.overview} onChange={(language, value) => setLocalized('overview', language, value)} />
            <LocalizedEditor label="Preparation" value={draft.preparation} onChange={(language, value) => setLocalized('preparation', language, value)} />
            <LocalizedEditor label="Sankalpa" value={draft.sankalpa} onChange={(language, value) => setLocalized('sankalpa', language, value)} />
            <div className="grid gap-3 md:grid-cols-2"><SamagriListEditor value={arrayText.samagriList} onChange={(value) => updateArray('samagriList', value)} /><div className="space-y-3">{['mantras', 'steps', 'relevantShlokas'].map((field) => <ArrayEditor key={field} field={field} value={arrayText[field]} onChange={(value) => updateArray(field, value)} />)}</div></div>
            <LocalizedEditor label="Closing procedures" value={draft.closingProcedures} onChange={(language, value) => setLocalized('closingProcedures', language, value)} />
            <LocalizedEditor label="Vidhi notes / cautions" value={draft.vidhiNotes} onChange={(language, value) => setLocalized('vidhiNotes', language, value)} />
            <ArrayEditor field="scripturalReferences" value={arrayText.scripturalReferences} onChange={(value) => updateArray('scripturalReferences', value)} />
            <RightsEditor label="Puja procedure text" value={draft.procedureRights} onChange={(value) => setField('procedureRights', value)} />
            <Input label="PDF reference URL (HTTPS or local path)" value={draft.pdfUrl} onChange={(value) => setField('pdfUrl', value)} />
            {localUpload('pdfUrl', 'Upload private Puja PDF', 'application/pdf')}
            <RightsEditor label="Linked Puja PDF" value={draft.pdfRights} onChange={(value) => setField('pdfRights', value)} />
            <div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-earth-800">Guru-initiation classification<select value={draft.initiationStatus} onChange={(event) => setField('initiationStatus', event.target.value)} className={FIELD_CLASS}><option value="not_reviewed">Not reviewed — cannot publish</option><option value="required">Guru initiation required</option><option value="not_required">Reviewed: not required</option><option value="tradition_dependent">Tradition-dependent</option></select></label><LocalizedEditor label="Initiation guidance / note" value={draft.initiationNote} onChange={(language, value) => setLocalized('initiationNote', language, value)} /></div>
            <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">PDF generation is not configured. Existing PDF links remain supported, and editors can upload a bounded PDF to private local storage for this saved record.</p>
          </>}

          <fieldset className="rounded-xl border border-gold-500/30 p-3"><legend className="px-1 text-xs font-bold text-maroon-900">Access classification · any selected tier can view</legend><div className="grid gap-2 sm:grid-cols-2">{[['public', 'Free'], ['premium', 'Paid membership'], ['sangha', 'Sangha membership'], ['individual_purchase', 'Individual purchase (manual admin attestation)']].map(([tier, label]) => <label key={tier} className="flex items-center gap-2 text-sm text-earth-800"><input type="checkbox" checked={draft.accessPolicy.anyOf.includes(tier)} onChange={() => toggleTier(tier)} />{label}</label>)}</div><p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">Paid membership remains fail-closed without an active payment-verified membership. An individual entitlement is a Master Admin’s manual record tied to one user and item, requiring an external reference and verification note; the app does not process or independently verify payment or refunds. No checkout is triggered.</p></fieldset>

          <div className="flex flex-wrap gap-2">
            {(editingId ? canEdit : canCreate) && <button type="submit" disabled={saving} className="flex-1 rounded-xl bg-maroon-800 px-4 py-3 text-sm font-semibold text-white hover:bg-maroon-900 disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save private draft'}</button>}
            {editingId && visibleRecords.find((entry) => entry._id === editingId)?.rightsReview?.status !== 'reviewed' && <span className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">Current rights review required before publication</span>}
            {editingId && canPublish && visibleRecords.find((entry) => entry._id === editingId)?.rightsReview?.status === 'reviewed' && <button type="button" onClick={() => { const item = visibleRecords.find((entry) => entry._id === editingId); if (item && item.status !== 'published') review(item, 'published'); }} disabled={saving || visibleRecords.find((entry) => entry._id === editingId)?.status === 'published'} className="rounded-xl bg-emerald-800 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">Review & publish</button>}
          </div>
          <p className="text-[11px] leading-relaxed text-earth-600">A new record is saved as a draft first. Use the entry list to publish after saving; publication checks current rights approval, required text fields, and the initiation classification.</p>
        </form>}

        <aside className="space-y-3">
          <div className="flex items-center justify-between gap-2"><h3 className="font-sacred text-xl font-bold text-maroon-900">{KINDS.find((item) => item.id === kind)?.label} ({pagination.totalItems})</h3><button type="button" onClick={load} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold text-maroon-900">Refresh</button></div>
          {!loading && <AdminContentListControls label={KINDS.find((item) => item.id === kind)?.label || 'Sacred content'} search={contentSearch} onSearchChange={(value) => { setContentSearch(value); setContentPageNumber(1); }} status={contentStatus} statusOptions={ [['all', 'All statuses'], ['draft', 'Draft'], ['published', 'Published'], ['archived', 'Archived']] } onStatusChange={(value) => { setContentStatus(value); setContentPageNumber(1); }} sortBy={contentSort} onSortChange={(value) => { setContentSort(value); setContentPageNumber(1); }} pageSize={contentPageSize} onPageSizeChange={(value) => { setContentPageSize(value); setContentPageNumber(1); }} pageResult={contentPage} onPageChange={setContentPageNumber} />}
          {loading && <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-600">Loading records…</p>}
          {!loading && sortedRecords.length === 0 && <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-700">{pagination.totalItems === 0 ? (debouncedSearch || contentStatus !== 'all' ? 'No records match these search and status filters.' : 'No records yet. Create the first draft; it will remain private until reviewed and published.') : 'No records are available on this page.'}</p>}
          {canApprove && selectedRightsRecord && selectedRightsForm && <section id="sacred-rights-review" className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
            <div><h3 className="text-sm font-bold text-amber-950">Separate rights review · Master Admin</h3><p className="mt-1 text-[11px] leading-relaxed text-amber-950">This records an internal human assertion only. It is not independent legal verification, legal advice, or a guarantee. Rights approval never publishes content; publication is a separate action.</p></div>
            <label className="block text-xs font-semibold text-earth-800">Record<select value={selectedRightsRecord._id} onChange={(event) => setSelectedRightsId(event.target.value)} className={FIELD_CLASS}>{allSortedRecords.map((record) => <option key={record._id} value={record._id}>{recordLabel(kind, record)} · rights {record.rightsReview?.status || 'pending'}</option>)}</select></label>
            <div className="rounded-lg bg-white p-3 text-xs text-earth-800"><strong>Current rights state: {selectedRightsRecord.rightsReview?.status || 'pending'}</strong>{selectedRightsRecord.rightsReview?.reviewerId && <p>Reviewer ID: {selectedRightsRecord.rightsReview.reviewerId}</p>}{selectedRightsRecord.rightsReview?.reviewedAt && <p>Decision time: {new Date(selectedRightsRecord.rightsReview.reviewedAt).toLocaleString()}</p>}{selectedRightsRecord.rightsReview?.sourceEdition && <p>Source / edition: {selectedRightsRecord.rightsReview.sourceEdition}</p>}{selectedRightsRecord.rightsReview?.licenseBasis && <p>License basis: {selectedRightsRecord.rightsReview.licenseBasis}</p>}{selectedRightsRecord.rightsReview?.reviewNote && <p>Note: {selectedRightsRecord.rightsReview.reviewNote}</p>}</div>
            <Input label="Source / edition reviewed" value={selectedRightsForm.sourceEdition} onChange={(value) => setRightsFormField(selectedRightsRecord, 'sourceEdition', value)} />
            <label className="block text-xs font-semibold text-earth-800">License basis / evidence<textarea rows={3} value={selectedRightsForm.licenseBasis} onChange={(event) => setRightsFormField(selectedRightsRecord, 'licenseBasis', event.target.value)} className={FIELD_CLASS} placeholder="State the license/public-domain/original-work basis and the evidence checked." /></label>
            <label className="block text-xs font-semibold text-earth-800">Review note or rejection reason<textarea rows={3} value={selectedRightsForm.note} onChange={(event) => setRightsFormField(selectedRightsRecord, 'note', event.target.value)} className={FIELD_CLASS} placeholder="Explain the human review decision; at least 10 characters." /></label>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => decideRightsReview(selectedRightsRecord, 'reviewed')} className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white">Mark rights reviewed</button><button type="button" onClick={() => decideRightsReview(selectedRightsRecord, 'rejected')} className="rounded-lg border border-red-400 bg-white px-3 py-2 text-xs font-semibold text-red-800">Reject / block</button><button type="button" onClick={() => decideRightsReview(selectedRightsRecord, 'pending')} className="rounded-lg border border-amber-500 bg-white px-3 py-2 text-xs font-semibold text-amber-950">Return to pending</button></div>
            <details className="rounded-lg bg-white p-3"><summary className="cursor-pointer text-xs font-bold text-maroon-900">Audit history ({selectedRightsRecord.rightsReview?.history?.length || 0} events)</summary><ol className="mt-2 space-y-2">{[...(selectedRightsRecord.rightsReview?.history || [])].reverse().map((event) => <li key={event.eventId} className="border-t border-gold-500/20 pt-2 text-[11px] text-earth-700"><strong>{event.eventType} · {event.status}</strong><p>{event.actorId} · {event.at ? new Date(event.at).toLocaleString() : 'time unavailable'}</p>{event.sourceEdition && <p>Source / edition: {event.sourceEdition}</p>}{event.licenseBasis && <p>License basis: {event.licenseBasis}</p>}{event.note && <p>{event.note}</p>}</li>)}</ol></details>
          </section>}
          <div className="max-h-[72rem] space-y-3 overflow-y-auto pr-1">{contentPage.items.map((record) => <article key={record._id} className="rounded-xl border border-gold-500/30 bg-ivory-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h4 className="break-words text-sm font-semibold text-maroon-900">{recordLabel(kind, record)}</h4><p className="mt-1 text-xs text-earth-600">{kind === 'shloka' ? `${record.scriptureSlug} · Ch. ${record.chapterNumber}, verse ${record.verseNumber}` : kind === 'bhajan' ? `${record.bhajanType || 'Unspecified type'} · ${record.deity || 'Deity not set'}` : record.category}</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${record.status === 'published' ? 'bg-emerald-100 text-emerald-900' : record.status === 'archived' ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-900'}`}>{record.status || 'draft'}</span></div>
            <p className="mt-2 text-[11px] text-earth-600">Access: {accessLabel(record)}{record.initiationStatus ? ` · Initiation: ${record.initiationStatus.replaceAll('_', ' ')}` : ''}</p>
            {kind === 'scripture' && record.importProvenance && <div className="mt-3 rounded-lg border border-gold-500/30 bg-white p-3 text-[11px] leading-relaxed text-earth-700"><strong className="text-maroon-900">Read-only import provenance</strong><p>Package: {record.importProvenance.importerId} · SHA-256: <code className="break-all">{record.importProvenance.packageSha256}</code></p><p>Attribution: {record.importProvenance.attribution} · License: {record.importProvenance.license?.spdxId || 'not recorded'}</p><p>Source index revision: {record.importProvenance.sourceIndex?.revisionId} · Review: {record.importProvenance.packageReviewStatus?.replaceAll('_', ' ')}</p>{record.importProvenance.license?.additionalConditionsNotice && <p>{record.importProvenance.license.additionalConditionsNotice}</p>}{(record.chapters || []).filter((chapter) => chapter.sourceProvenance).map((chapter) => <p key={chapter.number}>Chapter {chapter.number}: {chapter.sourceProvenance.site}, revision {chapter.sourceProvenance.sourceRevisionId} · <a className="underline" href={chapter.sourceProvenance.sourceUrl} target="_blank" rel="noreferrer">source revision</a></p>)}</div>}
            {kind === 'shloka' && record.sourceProvenance && <div className="mt-3 rounded-lg border border-gold-500/30 bg-white p-3 text-[11px] leading-relaxed text-earth-700"><strong className="text-maroon-900">Read-only verse provenance</strong><p>{record.sourceProvenance.attribution} · {record.sourceProvenance.licenseSpdxId} · revision {record.sourceProvenance.sourceRevisionId} · package {record.sourceProvenance.importerId}</p><p><a className="underline" href={record.sourceProvenance.sourceUrl} target="_blank" rel="noreferrer">Wikisource source revision</a> · index revision {record.sourceProvenance.indexRevisionId}</p><p>{record.sourceProvenance.licenseAdditionalConditionsNotice}</p></div>}
            <div className="mt-3 flex flex-wrap gap-2"><span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-950">Rights: {record.rightsReview?.status || 'pending'}</span>{canApprove && <button type="button" onClick={() => { setSelectedRightsId(record._id); window.setTimeout(() => document.getElementById('sacred-rights-review')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 0); }} className="rounded-lg border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-maroon-900">Review rights</button>}{canEdit && <button type="button" onClick={() => editRecord(record)} className="rounded-lg border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-maroon-900">Edit all fields</button>}{canRead && <button type="button" onClick={() => toggleRevisionHistory(record)} className="rounded-lg border border-saffron-600/50 px-3 py-1.5 text-xs font-semibold text-saffron-800">{historyFor === String(record._id) ? 'Hide history' : 'Revision history'}</button>}{canPublish && record.status !== 'published' && record.rightsReview?.status === 'reviewed' && <button type="button" onClick={() => review(record, 'published')} className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white">Review & publish</button>}{record.rightsReview?.status !== 'reviewed' && <span className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-950">Publication blocked until rights are reviewed</span>}{canPublish && record.status !== 'archived' && <button type="button" onClick={() => review(record, 'archived')} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800">Archive</button>}{canDelete && record.status !== 'published' && <button type="button" onClick={() => remove(record)} className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-800">Delete</button>}</div>
            {historyFor === String(record._id) && <div className="mt-3 rounded-xl border border-saffron-600/30 bg-white p-3"><h5 className="text-sm font-semibold text-maroon-900">Read-only revision history</h5><p className="mt-1 text-[11px] leading-relaxed text-earth-600">Snapshots record the saved content state, action, authenticated editor role, and server time. Restoring a version is not available.</p>{historyLoading ? <p className="mt-3 text-xs text-earth-600">Loading revisions…</p> : historyError ? <p role="alert" className="mt-3 text-xs text-red-800">{historyError}</p> : revisionHistory.length === 0 ? <p className="mt-3 text-xs text-earth-600">No saved revisions are available yet.</p> : <div className="mt-3 space-y-2">{[...revisionHistory].reverse().map((revision) => <details key={`${revision.contentType}-${revision.contentId}-${revision.revisionNumber}`} className="rounded-lg border border-gold-500/25 bg-ivory-50 p-3"><summary className="cursor-pointer text-xs font-semibold text-maroon-900">Revision {revision.revisionNumber} · {revision.action} · {new Date(revision.createdAt).toLocaleString()}</summary><p className="mt-2 text-[11px] text-earth-600">Recorded by {revision.actorRole} · account ID {revision.actorId}</p><pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-white p-3 text-[10px] leading-relaxed text-earth-800">{JSON.stringify(revision.snapshot, null, 2)}</pre></details>)}</div>}</div>}
          </article>)}</div>
        </aside>
      </div>
    </section>
  );
}
