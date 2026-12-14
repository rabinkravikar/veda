import React, { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../../services/api.js';
import { FIELD_LABELS, LANGUAGE_OPTIONS, PDF_FIELD_GROUPS, toLocalDateTimeInput, VIEW_FIELD_GROUPS } from './jyotishaAdminConstants.js';

const fieldClass = 'rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';
const buttonClass = 'rounded-lg border border-maroon-700 px-3 py-2 text-xs font-semibold text-maroon-800 disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClass = 'rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white hover:bg-maroon-900 disabled:cursor-not-allowed disabled:opacity-50';
const blankDraft = { name: '', description: '', classification: 'free', detailLevel: 'standard', viewFields: [], pdfFields: [], printFields: [], languages: ['en_ne'], permissions: { canView: true, canDownload: true, canPrint: false } };
const emptyAssignment = { reportId: '', recipientType: 'user', recipientId: '', templateId: '', templateVersion: '', canView: true, canDownload: false, canPrint: false, viewFields: [], downloadFields: [], printFields: [], languages: ['en_ne'], expiresAt: '', downloadLimit: '' };

const responseItems = (response) => Array.isArray(response?.data?.items) ? response.data.items : [];
const idOf = (item) => item?.id || item?._id || '';
const unique = (items) => [...new Set(items)];
const displayDate = (value) => value ? new Date(value).toLocaleString() : '—';

function FieldChecklist({ title, fields, selected, onChange, disabled = false }) {
  if (!fields.length) return <p className="rounded-lg bg-ivory-100 p-3 text-xs text-earth-600">No supported fields are enabled for this selection.</p>;
  return <fieldset className="rounded-lg border border-gold-500/20 bg-ivory-50 p-3">
    <legend className="px-1 text-xs font-semibold text-maroon-900">{title}</legend>
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
      {fields.map((key) => <label key={key} className="flex items-start gap-2 rounded-md bg-white/80 p-2 text-xs text-earth-800">
        <input type="checkbox" checked={selected.includes(key)} disabled={disabled} onChange={(event) => onChange(event.target.checked ? unique([...selected, key]) : selected.filter((item) => item !== key))} />
        <span>{FIELD_LABELS[key] || key}</span>
      </label>)}
    </div>
  </fieldset>;
}

function LanguageChecklist({ selected, onChange, disabled = false }) {
  return <div className="grid gap-2 sm:grid-cols-3">
    {LANGUAGE_OPTIONS.map((option) => <label key={option.value} className="flex items-center gap-2 rounded-lg bg-ivory-50 p-3 text-xs font-medium text-earth-800">
      <input type="checkbox" checked={selected.includes(option.value)} disabled={disabled} onChange={(event) => onChange(event.target.checked ? unique([...selected, option.value]) : selected.filter((item) => item !== option.value))} />
      {option.label}
    </label>)}
  </div>;
}

export default function AdminJyotishaTemplateManager() {
  const [templates, setTemplates] = useState([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [draft, setDraft] = useState(blankDraft);
  const [newTemplate, setNewTemplate] = useState({ name: '', description: '' });
  const [templateLoading, setTemplateLoading] = useState(true);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [templateError, setTemplateError] = useState('');
  const [templateMessage, setTemplateMessage] = useState('');
  const [assignment, setAssignment] = useState(emptyAssignment);
  const [assignments, setAssignments] = useState([]);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [assignmentBusy, setAssignmentBusy] = useState(false);
  const [assignmentError, setAssignmentError] = useState('');
  const [assignmentMessage, setAssignmentMessage] = useState('');
  const [previewReportId, setPreviewReportId] = useState('');
  const [previewLanguage, setPreviewLanguage] = useState('en_ne');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');

  const selectedTemplate = useMemo(() => templates.find((item) => `${item.templateId}:${item.version}` === selectedKey) || null, [templates, selectedKey]);
  const versions = useMemo(() => [...templates].sort((a, b) => String(a.templateId).localeCompare(String(b.templateId)) || b.version - a.version), [templates]);
  const publishedTemplates = useMemo(() => versions.filter((item) => item.status === 'published'), [versions]);
  const selectedAssignmentTemplate = useMemo(() => publishedTemplates.find((item) => item.templateId === assignment.templateId && Number(item.version) === Number(assignment.templateVersion)) || null, [assignment.templateId, assignment.templateVersion, publishedTemplates]);

  const loadTemplates = async (preferredKey = '') => {
    setTemplateLoading(true); setTemplateError('');
    try {
      const response = await apiClient.get('/admin/jyotisha-templates');
      const items = responseItems(response);
      setTemplates(items);
      const nextKey = preferredKey || selectedKey || (items[0] ? `${items[0].templateId}:${items[0].version}` : '');
      setSelectedKey(nextKey);
      const next = items.find((item) => `${item.templateId}:${item.version}` === nextKey) || items[0];
      if (next) setDraft({ ...blankDraft, ...next, permissions: { ...blankDraft.permissions, ...next.permissions } });
    } catch (error) { setTemplateError(error.message || 'Could not load Jyotisha templates.'); }
    finally { setTemplateLoading(false); }
  };
  useEffect(() => { loadTemplates(); }, []);
  useEffect(() => {
    const languages = selectedTemplate?.languages || [];
    if (languages.length && !languages.includes(previewLanguage)) setPreviewLanguage(languages[0]);
  }, [selectedTemplate, previewLanguage]);
  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const chooseTemplate = (key) => {
    const item = templates.find((entry) => `${entry.templateId}:${entry.version}` === key);
    setSelectedKey(key);
    if (item) setDraft({ ...blankDraft, ...item, permissions: { ...blankDraft.permissions, ...item.permissions } });
    setTemplateMessage(''); setTemplateError(''); setPreviewUrl(''); setPreviewError('');
  };
  const updateDraft = (key, value) => {
    setDraft((current) => key === 'pdfFields'
      ? { ...current, pdfFields: value, printFields: current.printFields.filter((field) => value.includes(field)) }
      : { ...current, [key]: value });
    setPreviewUrl(''); setPreviewError('');
  };
  const updatePermission = (key, value) => { setDraft((current) => ({ ...current, permissions: { ...current.permissions, [key]: value } })); setPreviewUrl(''); setPreviewError(''); };
  const templatePayload = () => ({ name: draft.name.trim(), description: draft.description.trim(), classification: draft.classification, detailLevel: draft.detailLevel, viewFields: draft.viewFields, pdfFields: draft.pdfFields, printFields: draft.printFields, languages: draft.languages, permissions: draft.permissions });
  const savedTemplatePayload = selectedTemplate ? {
    name: selectedTemplate.name || '', description: selectedTemplate.description || '',
    classification: selectedTemplate.classification, detailLevel: selectedTemplate.detailLevel,
    viewFields: selectedTemplate.viewFields || [], pdfFields: selectedTemplate.pdfFields || [],
    printFields: selectedTemplate.printFields || selectedTemplate.pdfFields || [],
    languages: selectedTemplate.languages || [], permissions: { ...blankDraft.permissions, ...selectedTemplate.permissions },
  } : null;
  const draftHasUnsavedChanges = selectedTemplate?.status === 'draft' && JSON.stringify(templatePayload()) !== JSON.stringify(savedTemplatePayload);
  const previewReady = Boolean(selectedTemplate?.status === 'draft' && !draftHasUnsavedChanges && previewReportId.trim()
    && selectedTemplate.permissions?.canDownload !== false && selectedTemplate.pdfFields?.length
    && selectedTemplate.languages?.includes(previewLanguage));

  const createTemplate = async (event) => {
    event.preventDefault();
    if (!newTemplate.name.trim()) return;
    setTemplateBusy(true); setTemplateError(''); setTemplateMessage('');
    try {
      const response = await apiClient.post('/admin/jyotisha-templates', { ...blankDraft, name: newTemplate.name.trim(), description: newTemplate.description.trim() });
      const item = response.data;
      setNewTemplate({ name: '', description: '' });
      setTemplateMessage('Draft template created. Configure it before publishing.');
      await loadTemplates(`${item.templateId}:${item.version}`);
    } catch (error) { setTemplateError(error.message || 'Template draft could not be created.'); }
    finally { setTemplateBusy(false); }
  };
  const saveDraft = async () => {
    if (!selectedTemplate || selectedTemplate.status !== 'draft' || !draft.name.trim() || !draft.languages.length) return;
    setTemplateBusy(true); setTemplateError(''); setTemplateMessage(''); setPreviewUrl(''); setPreviewError('');
    try {
      const response = await apiClient.patch(`/admin/jyotisha-templates/${encodeURIComponent(selectedTemplate.templateId)}/versions/${selectedTemplate.version}`, templatePayload());
      setTemplateMessage('Draft saved. It remains editable until published.');
      await loadTemplates(`${response.data.templateId}:${response.data.version}`);
    } catch (error) { setTemplateError(error.message || 'Draft could not be saved.'); }
    finally { setTemplateBusy(false); }
  };
  const publish = async () => {
    if (!selectedTemplate || selectedTemplate.status !== 'draft') return;
    setTemplateBusy(true); setTemplateError(''); setTemplateMessage(''); setPreviewUrl(''); setPreviewError('');
    try {
      const response = await apiClient.post(`/admin/jyotisha-templates/${encodeURIComponent(selectedTemplate.templateId)}/versions/${selectedTemplate.version}/publish`);
      setTemplateMessage('Template version published and locked.');
      await loadTemplates(`${response.data.templateId}:${response.data.version}`);
    } catch (error) { setTemplateError(error.message || 'Template could not be published.'); }
    finally { setTemplateBusy(false); }
  };
  const createNextVersion = async () => {
    if (!selectedTemplate || selectedTemplate.status !== 'published') return;
    setTemplateBusy(true); setTemplateError(''); setTemplateMessage(''); setPreviewUrl(''); setPreviewError('');
    try {
      const response = await apiClient.post(`/admin/jyotisha-templates/${encodeURIComponent(selectedTemplate.templateId)}/versions`);
      setTemplateMessage(`Draft version ${response.data.version} created from the published version.`);
      await loadTemplates(`${response.data.templateId}:${response.data.version}`);
    } catch (error) { setTemplateError(error.message || 'A new version could not be created.'); }
    finally { setTemplateBusy(false); }
  };

  const previewSavedDraft = async () => {
    if (!previewReady || !selectedTemplate) return;
    const previewTab = window.open('about:blank', '_blank');
    if (previewTab) previewTab.opener = null;
    setPreviewLoading(true); setPreviewError(''); setPreviewUrl('');
    try {
      const response = await apiClient.get(`/admin/jyotisha-templates/${encodeURIComponent(selectedTemplate.templateId)}/versions/${selectedTemplate.version}/preview`, {
        params: { reportId: previewReportId.trim(), language: previewLanguage },
        responseType: 'blob',
      });
      const pdfBlob = response instanceof Blob ? response : new Blob([response], { type: 'application/pdf' });
      const objectUrl = URL.createObjectURL(pdfBlob);
      setPreviewUrl(objectUrl);
      if (previewTab && !previewTab.closed) previewTab.location.replace(objectUrl);
    } catch (error) {
      if (previewTab && !previewTab.closed) previewTab.close();
      setPreviewError(error.message || 'The saved-draft PDF preview could not be generated.');
    } finally { setPreviewLoading(false); }
  };

  const loadAssignments = async () => {
    const reportId = assignment.reportId.trim();
    if (!reportId) return;
    setAssignmentLoading(true); setAssignmentError(''); setAssignmentMessage('');
    try {
      const response = await apiClient.get('/admin/jyotisha-report-assignments', { params: { reportId } });
      setAssignments(responseItems(response));
      setAssignmentMessage(`Loaded ${responseItems(response).length} grant${responseItems(response).length === 1 ? '' : 's'} for this report.`);
    } catch (error) { setAssignments([]); setAssignmentError(error.message || 'Report grants could not be loaded.'); }
    finally { setAssignmentLoading(false); }
  };
  const chooseAssignmentTemplate = (value) => {
    const item = publishedTemplates.find((entry) => `${entry.templateId}:${entry.version}` === value);
    setAssignment((current) => ({ ...current, templateId: item?.templateId || '', templateVersion: item?.version || '', viewFields: [], downloadFields: [], printFields: [], languages: item?.languages?.length ? [item.languages[0]] : ['en_ne'], canView: item?.permissions?.canView !== false, canDownload: false, canPrint: false }));
  };
  const updateAssignment = (key, value) => setAssignment((current) => ({ ...current, [key]: value }));
  const createAssignment = async (event) => {
    event.preventDefault();
    const payload = { ...assignment, reportId: assignment.reportId.trim(), recipientId: assignment.recipientId.trim(), templateVersion: Number(assignment.templateVersion), expiresAt: assignment.expiresAt ? new Date(assignment.expiresAt).toISOString() : null, downloadLimit: assignment.downloadLimit ? Number(assignment.downloadLimit) : null };
    if (!payload.reportId || !payload.recipientId || !payload.templateId || !payload.templateVersion || !payload.languages.length || (payload.canView && !payload.viewFields.length) || (payload.canDownload && !payload.downloadFields.length) || (payload.canPrint && !payload.printFields.length)) return;
    setAssignmentBusy(true); setAssignmentError(''); setAssignmentMessage('');
    try {
      await apiClient.post('/admin/jyotisha-report-assignments', payload);
      setAssignmentMessage('Recipient grant saved independently for this report.');
      await loadAssignments();
    } catch (error) { setAssignmentError(error.message || 'Recipient grant could not be saved.'); }
    finally { setAssignmentBusy(false); }
  };
  const revokeAssignment = async (item) => {
    if (!window.confirm(`Revoke the ${item.recipientType} grant for ${item.recipientId}?`)) return;
    setAssignmentBusy(true); setAssignmentError('');
    try { await apiClient.delete(`/admin/jyotisha-report-assignments/${encodeURIComponent(idOf(item))}`); setAssignmentMessage('Grant revoked.'); await loadAssignments(); }
    catch (error) { setAssignmentError(error.message || 'Grant could not be revoked.'); }
    finally { setAssignmentBusy(false); }
  };

  const draftLocked = !selectedTemplate || selectedTemplate.status !== 'draft';
  const templateValid = draft.name.trim() && draft.languages.length && (!draft.permissions.canView || draft.viewFields.length) && (!(draft.permissions.canDownload || draft.permissions.canPrint) || draft.pdfFields.length) && (!draft.permissions.canPrint || draft.printFields.length) && draft.printFields.every((field) => draft.pdfFields.includes(field));
  const assignmentReady = assignment.reportId.trim() && assignment.recipientId.trim() && selectedAssignmentTemplate && assignment.languages.length && (!assignment.canView || assignment.viewFields.length) && (!assignment.canDownload || assignment.downloadFields.length) && (!assignment.canPrint || assignment.printFields.length);

  return <section aria-label="Jyotisha template and recipient grant manager" className="space-y-5 rounded-xl border border-gold-500/25 bg-white/70 p-4">
    <div><h3 className="font-semibold text-maroon-900">Report templates, immutable versions, and recipient grants</h3><p className="mt-1 text-xs leading-relaxed text-earth-600">Create a draft, explicitly select a version, configure only returned report fields, then publish to lock it. Grants are independent per report and recipient.</p></div>
    {templateError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{templateError}</p>}
    {templateMessage && <p role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{templateMessage}</p>}
    <div className="grid gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <div className="space-y-4 rounded-xl border border-gold-500/20 bg-ivory-50 p-4">
        <div><h4 className="font-semibold text-maroon-900">Template/version choice</h4><p className="mt-1 text-[11px] text-earth-600">Published versions are immutable. Select the exact version before editing or assigning.</p></div>
        {templateLoading ? <p className="text-sm text-earth-600">Loading template versions…</p> : versions.length ? <label className="text-xs font-semibold text-earth-800">Selected version<select value={selectedKey} onChange={(event) => chooseTemplate(event.target.value)} className={`${fieldClass} mt-1 w-full`}><option value="">Choose a template version</option>{versions.map((item) => <option key={`${item.templateId}:${item.version}`} value={`${item.templateId}:${item.version}`}>{item.name || item.templateId} · v{item.version} · {item.status}</option>)}</select></label> : <p className="rounded-lg bg-white p-3 text-xs text-earth-600">No templates yet. Create the first draft below.</p>}
        {selectedTemplate && <div className="rounded-lg border border-gold-500/20 bg-white p-3 text-xs text-earth-700"><p><strong>{selectedTemplate.name}</strong> · v{selectedTemplate.version} · {selectedTemplate.status}</p><p className="mt-1">{selectedTemplate.classification} · {selectedTemplate.detailLevel} · updated {displayDate(selectedTemplate.updatedAt)}</p><p className="mt-1">Languages: {selectedTemplate.languages.join(', ') || 'none'}</p></div>}
        <form onSubmit={createTemplate} className="space-y-2 border-t border-gold-500/20 pt-4"><h4 className="text-xs font-semibold text-maroon-900">Create independent template</h4><input required maxLength="120" value={newTemplate.name} onChange={(event) => setNewTemplate((current) => ({ ...current, name: event.target.value }))} placeholder="Template name" className={`${fieldClass} w-full`} /><textarea maxLength="500" value={newTemplate.description} onChange={(event) => setNewTemplate((current) => ({ ...current, description: event.target.value }))} placeholder="Description (optional)" className={`${fieldClass} min-h-20 w-full`} /><button type="submit" disabled={templateBusy || !newTemplate.name.trim()} className={primaryButtonClass}>{templateBusy ? 'Working…' : 'Create draft template'}</button></form>
      </div>
      <div className="space-y-4 rounded-xl border border-gold-500/20 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h4 className="font-semibold text-maroon-900">Draft configuration</h4><p className="mt-1 text-[11px] text-earth-600">Only a draft can be changed. Publish after selecting fields required by enabled permissions.</p></div><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${draftLocked ? 'bg-slate-100 text-slate-700' : 'bg-amber-100 text-amber-950'}`}>{draftLocked ? 'Locked' : 'Editable draft'}</span></div>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-earth-800 sm:col-span-2">Name<input value={draft.name} disabled={draftLocked} onChange={(event) => updateDraft('name', event.target.value)} className={`${fieldClass} mt-1 w-full`} /></label><label className="text-xs font-semibold text-earth-800 sm:col-span-2">Description<textarea value={draft.description} disabled={draftLocked} onChange={(event) => updateDraft('description', event.target.value)} className={`${fieldClass} mt-1 min-h-20 w-full`} /></label><label className="text-xs font-semibold text-earth-800">Classification<select value={draft.classification} disabled={draftLocked} onChange={(event) => updateDraft('classification', event.target.value)} className={`${fieldClass} mt-1 w-full`}><option value="free">Free</option><option value="paid">Paid</option></select></label><label className="text-xs font-semibold text-earth-800">Detail level<select value={draft.detailLevel} disabled={draftLocked} onChange={(event) => updateDraft('detailLevel', event.target.value)} className={`${fieldClass} mt-1 w-full`}><option value="basic">Basic</option><option value="standard">Standard</option><option value="detailed">Detailed</option></select></label></div>
        <div><p className="mb-2 text-xs font-semibold text-maroon-900">Languages</p><LanguageChecklist selected={draft.languages} disabled={draftLocked} onChange={(value) => updateDraft('languages', value)} /></div>
        <div className="grid gap-2 sm:grid-cols-3">{[['canView', 'Allow report viewing'], ['canDownload', 'Allow PDF download'], ['canPrint', 'Allow printing']].map(([key, label]) => <label key={key} className="flex items-center gap-2 rounded-lg bg-ivory-50 p-3 text-xs font-medium text-earth-800"><input type="checkbox" checked={Boolean(draft.permissions[key])} disabled={draftLocked} onChange={(event) => updatePermission(key, event.target.checked)} />{label}</label>)}</div>
        <FieldChecklist title="View fields" fields={VIEW_FIELD_GROUPS.flatMap((group) => group.keys)} selected={draft.viewFields} disabled={draftLocked || !draft.permissions.canView} onChange={(value) => updateDraft('viewFields', value)} />
        <FieldChecklist title="PDF fields available to downloads or printing" fields={PDF_FIELD_GROUPS.flatMap((group) => group.keys)} selected={draft.pdfFields} disabled={draftLocked || !(draft.permissions.canDownload || draft.permissions.canPrint)} onChange={(value) => updateDraft('pdfFields', value)} />
        <FieldChecklist title="Printable fields" fields={draft.pdfFields} selected={draft.printFields} disabled={draftLocked || !draft.permissions.canPrint} onChange={(value) => updateDraft('printFields', value)} />
        <div className="flex flex-wrap gap-2"><button type="button" onClick={saveDraft} disabled={templateBusy || draftLocked || !templateValid} className={primaryButtonClass}>{templateBusy ? 'Working…' : 'Save draft'}</button><button type="button" onClick={publish} disabled={templateBusy || draftLocked || !templateValid} className={buttonClass}>Publish and lock version</button><button type="button" onClick={createNextVersion} disabled={templateBusy || !selectedTemplate || selectedTemplate.status !== 'published'} className={buttonClass}>Create next version</button></div>
        {!templateValid && !draftLocked && <p className="text-[11px] text-amber-800">Select at least one language; each enabled view, download, or print permission requires its own fields.</p>}
      </div>
    </div>

    <section aria-label="Saved draft PDF preview" className="space-y-3 rounded-xl border border-gold-500/25 bg-ivory-50 p-4">
      <div><h4 className="font-semibold text-maroon-900">Preview PDF before publishing</h4><p className="mt-1 text-xs text-earth-600">Use an existing saved report. Save draft changes first; preview renders the draft's selected PDF fields without changing the report, template, recipient quotas, or customer download history.</p></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-earth-800">Saved report ID<input value={previewReportId} onChange={(event) => { setPreviewReportId(event.target.value); setPreviewUrl(''); setPreviewError(''); }} placeholder="Paste an existing report ID" className={`${fieldClass} mt-1 w-full`} /></label>
        <label className="text-xs font-semibold text-earth-800">Preview language<select value={selectedTemplate?.languages?.includes(previewLanguage) ? previewLanguage : selectedTemplate?.languages?.[0] || ''} disabled={!selectedTemplate || draftLocked || !selectedTemplate.languages?.length} onChange={(event) => { setPreviewLanguage(event.target.value); setPreviewUrl(''); setPreviewError(''); }} className={`${fieldClass} mt-1 w-full`}><option value="" disabled>Choose an enabled language</option>{(selectedTemplate?.languages || []).map((language) => <option key={language} value={language}>{LANGUAGE_OPTIONS.find((option) => option.value === language)?.label || language}</option>)}</select></label>
      </div>
      <button type="button" onClick={previewSavedDraft} disabled={templateBusy || previewLoading || !previewReady} className={primaryButtonClass}>{previewLoading ? 'Generating preview…' : 'Preview saved draft PDF'}</button>
      {draftHasUnsavedChanges && <p className="text-[11px] text-amber-800">Save the current draft changes before previewing so the PDF reflects the fields you selected.</p>}
      {selectedTemplate?.status === 'draft' && (!selectedTemplate.permissions?.canDownload || !selectedTemplate.pdfFields?.length) && <p className="text-[11px] text-amber-800">Enable PDF downloads and select at least one PDF field to preview this draft.</p>}
      {selectedTemplate?.status !== 'draft' && <p className="text-[11px] text-earth-600">Select or create a draft version to preview it before publishing.</p>}
      {previewError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{previewError}</p>}
      {previewUrl && <p role="status" className="text-xs text-emerald-800">PDF preview is ready. <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Open the PDF preview again</a>.</p>}
    </section>

    <div className="border-t border-gold-500/25 pt-5"><div><h4 className="font-semibold text-maroon-900">Independent recipient grants</h4><p className="mt-1 text-xs text-earth-600">Use a user ID, astrologer ID, or the public Guest ID. A grant must use a published template version and does not alter global legacy settings.</p></div>
      {assignmentError && <p role="alert" className="mt-3 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900">{assignmentError}</p>}
      {assignmentMessage && <p role="status" className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-900">{assignmentMessage}</p>}
      <div className="mt-3 grid gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <form onSubmit={createAssignment} className="space-y-3 rounded-xl border border-gold-500/20 bg-ivory-50 p-4">
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-earth-800 sm:col-span-2">Report ID<input required value={assignment.reportId} onChange={(event) => updateAssignment('reportId', event.target.value)} placeholder="Report ID" className={`${fieldClass} mt-1 w-full`} /></label><label className="text-xs font-semibold text-earth-800">Recipient type<select value={assignment.recipientType} onChange={(event) => updateAssignment('recipientType', event.target.value)} className={`${fieldClass} mt-1 w-full`}><option value="user">User</option><option value="astrologer">Astrologer</option><option value="guest">Guest</option></select></label><label className="text-xs font-semibold text-earth-800">{assignment.recipientType === 'guest' ? 'Public Guest ID' : `${assignment.recipientType[0].toUpperCase()}${assignment.recipientType.slice(1)} ID`}<input required value={assignment.recipientId} onChange={(event) => updateAssignment('recipientId', event.target.value)} placeholder={assignment.recipientType === 'guest' ? 'Guest ID' : 'Recipient ID'} className={`${fieldClass} mt-1 w-full`} /></label><label className="text-xs font-semibold text-earth-800 sm:col-span-2">Published template version<select required value={assignment.templateId && assignment.templateVersion ? `${assignment.templateId}:${assignment.templateVersion}` : ''} onChange={(event) => chooseAssignmentTemplate(event.target.value)} className={`${fieldClass} mt-1 w-full`}><option value="">Choose published version</option>{publishedTemplates.map((item) => <option key={`${item.templateId}:${item.version}`} value={`${item.templateId}:${item.version}`}>{item.name} · v{item.version}</option>)}</select></label></div>
          <div className="grid gap-2 sm:grid-cols-3">{[['canView', 'View'], ['canDownload', 'PDF download'], ['canPrint', 'Print']].map(([key, label]) => <label key={key} className="flex items-center gap-2 rounded-lg bg-white p-3 text-xs font-medium text-earth-800"><input type="checkbox" checked={Boolean(assignment[key])} disabled={key === 'canView' ? selectedAssignmentTemplate?.permissions?.canView === false : key === 'canDownload' ? selectedAssignmentTemplate?.permissions?.canDownload === false : selectedAssignmentTemplate?.permissions?.canPrint === false} onChange={(event) => updateAssignment(key, event.target.checked)} />{label}</label>)}</div>
          <div><p className="mb-2 text-xs font-semibold text-maroon-900">Granted languages</p><LanguageChecklist selected={assignment.languages} disabled={!selectedAssignmentTemplate} onChange={(value) => updateAssignment('languages', value.filter((language) => selectedAssignmentTemplate?.languages?.includes(language)))} /></div>
          <FieldChecklist title="Granted view fields" fields={selectedAssignmentTemplate?.viewFields || []} selected={assignment.viewFields} disabled={!assignment.canView || !selectedAssignmentTemplate} onChange={(value) => updateAssignment('viewFields', value)} />
          <FieldChecklist title="Granted PDF download fields" fields={selectedAssignmentTemplate?.pdfFields || []} selected={assignment.downloadFields} disabled={!assignment.canDownload || !selectedAssignmentTemplate} onChange={(value) => updateAssignment('downloadFields', value)} />
          <FieldChecklist title="Granted printable fields" fields={selectedAssignmentTemplate?.printFields || []} selected={assignment.printFields} disabled={!assignment.canPrint || !selectedAssignmentTemplate} onChange={(value) => updateAssignment('printFields', value)} />
          <div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-earth-800">Optional expiry<input type="datetime-local" value={assignment.expiresAt} onChange={(event) => updateAssignment('expiresAt', event.target.value)} className={`${fieldClass} mt-1 w-full`} /></label><label className="text-xs font-semibold text-earth-800">Download quota<input type="number" min="1" max="1000" step="1" value={assignment.downloadLimit} onChange={(event) => updateAssignment('downloadLimit', event.target.value)} placeholder="Unlimited" className={`${fieldClass} mt-1 w-full`} /></label></div>
          <button type="submit" disabled={assignmentBusy || !assignmentReady} className={primaryButtonClass}>{assignmentBusy ? 'Saving…' : 'Save recipient grant'}</button>
          {!assignmentReady && <p className="text-[11px] text-amber-800">Choose a published version, recipient, language, and independent fields required by each enabled permission.</p>}
        </form>
        <div className="space-y-3 rounded-xl border border-gold-500/20 bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h5 className="text-sm font-semibold text-maroon-900">Existing grants for report</h5><p className="mt-1 text-[11px] text-earth-600">Load a report ID to inspect active and revoked grants.</p></div><button type="button" onClick={loadAssignments} disabled={assignmentLoading || !assignment.reportId.trim()} className={buttonClass}>{assignmentLoading ? 'Loading…' : 'Load grants'}</button></div>{assignmentLoading && <p className="text-sm text-earth-600">Loading grants…</p>}{!assignmentLoading && !assignments.length && <p className="rounded-lg bg-ivory-50 p-3 text-xs text-earth-600">No grants loaded for this report.</p>}{assignments.length > 0 && <div className="space-y-2">{assignments.map((item) => <article key={idOf(item)} className="rounded-lg border border-gold-500/20 bg-ivory-50 p-3 text-xs"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-maroon-900">{item.recipientType} · {item.recipientType === 'guest' ? item.guestId || item.recipientId : item.recipientId}</p><p className="mt-1 text-earth-600">{item.templateId} · v{item.templateVersion} · {item.status}</p></div>{item.status === 'active' && <button type="button" onClick={() => revokeAssignment(item)} disabled={assignmentBusy} className="rounded-lg border border-red-400 px-2 py-1 text-[11px] font-semibold text-red-800 disabled:opacity-50">Revoke</button>}</div><p className="mt-2 text-earth-700">Permissions: {[item.canView && 'view', item.canDownload && 'PDF', item.canPrint && 'print'].filter(Boolean).join(', ') || 'none'} · languages: {(item.languages || []).join(', ') || '—'}</p><p className="mt-1 text-earth-600">View fields: {(item.viewFields || []).length} · PDF fields: {(item.downloadFields || []).length} · downloads: {item.downloadsUsed || 0}{item.downloadLimit ? `/${item.downloadLimit}` : ''} · expires: {displayDate(item.expiresAt)}</p></article>)}</div>}</div>
      </div>
    </div>
  </section>;
}
