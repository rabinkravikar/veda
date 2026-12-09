import React, { useEffect, useState } from 'react';
import { apiClient } from '../../services/api.js';
import RichTextEditor from '../../components/common/RichTextEditor.jsx';

const blankRights = () => ({ basis: 'unknown', translator: '', rightsHolder: '', sourceReference: '', publicDomainBasis: '', licenseName: '', licenseUrl: '', permissionReference: '' });
const LANGUAGES = [['en', 'English'], ['ne', 'Nepali'], ['hi', 'Hindi'], ['sa', 'Sanskrit']];
const blankLocalized = () => Object.fromEntries(LANGUAGES.map(([code]) => [code, '']));
const localized = (value) => {
  const result = blankLocalized();
  if (typeof value === 'string') result.en = value;
  else LANGUAGES.forEach(([code]) => { result[code] = value?.[code] || ''; });
  return result;
};
const initialDraft = () => ({ slug: '', title: blankLocalized(), description: blankLocalized(), summary: blankLocalized(), body: blankLocalized(), bodyFormat: 'markdown', notes: '', sourceReferencesText: '', contentRights: blankRights() });
const field = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';

export default function EditorialDraftsPanel() {
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState(initialDraft);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setLoading(true);
    try { const response = await apiClient.get('/knowledge/articles/drafts/mine'); setItems(response.data || []); setError(''); }
    catch (requestError) { setError(requestError.message || 'Could not load your article drafts.'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);
  const startEdit = (item) => {
    setEditingId(item._id);
    setDraft({ ...initialDraft(), slug: item.slug || '', title: localized(item.title), summary: localized(item.summary), body: localized(item.body), bodyFormat: item.bodyFormat === 'markdown' ? 'markdown' : 'plain_text', description: localized(item.description), notes: item.notes || '', sourceReferencesText: (item.sourceReferences || []).join('\n'), contentRights: { ...blankRights(), ...(item.contentRights || {}) } });
    setError('');
  };
  const setLocalizedField = (key, language, value) => setDraft((current) => ({ ...current, [key]: { ...current[key], [language]: value } }));
  const save = async (event) => {
    event.preventDefault();
    setError(''); setSaving(true);
    const payload = {
      slug: draft.slug.trim(), title: Object.fromEntries(LANGUAGES.map(([code]) => [code, draft.title[code].trim()])),
      description: Object.fromEntries(LANGUAGES.map(([code]) => [code, draft.description[code].trim()])),
      summary: Object.fromEntries(LANGUAGES.map(([code]) => [code, draft.summary[code].trim()])), notes: draft.notes,
      body: Object.fromEntries(LANGUAGES.map(([code]) => [code, draft.body[code].trim()])), bodyFormat: draft.bodyFormat,
      moduleType: 'blog', sourceReferences: draft.sourceReferencesText.split('\n').map((value) => value.trim()).filter(Boolean), contentRights: draft.contentRights,
    };
    try {
      if (editingId) await apiClient.patch(`/knowledge/articles/drafts/${encodeURIComponent(editingId)}`, payload);
      else await apiClient.post('/knowledge/articles/drafts', payload);
      setEditingId(''); setDraft(initialDraft()); await load();
    } catch (requestError) { setError(requestError.message || 'The draft could not be saved.'); }
    finally { setSaving(false); }
  };

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
    <header><h2 className="font-sacred text-2xl font-bold text-maroon-900">My editorial drafts</h2><p className="mt-1 text-sm text-earth-700">Scholars and content editors can create and edit their own private article drafts. Only an administrator can review and publish; source and rights declarations are required before publication.</p></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    <form onSubmit={save} className="grid gap-3 md:grid-cols-2">
      <label className="text-xs font-semibold text-earth-800">Slug<input required minLength={3} maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} className={field} /></label>
      {LANGUAGES.map(([language, label]) => <label key={`title-${language}`} className="text-xs font-semibold text-earth-800">Title ({label})<input required={language === 'en'} minLength={language === 'en' ? 1 : undefined} maxLength={300} value={draft.title[language]} onChange={(event) => setLocalizedField('title', language, event.target.value)} className={field} /></label>)}
      {LANGUAGES.map(([language, label]) => <label key={`summary-${language}`} className="text-xs font-semibold text-earth-800 md:col-span-2">Summary ({label})<textarea rows={2} value={draft.summary[language]} onChange={(event) => setLocalizedField('summary', language, event.target.value)} className={field} /></label>)}
      {LANGUAGES.map(([language, label]) => <label key={`description-${language}`} className="text-xs font-semibold text-earth-800 md:col-span-2">Public description ({label})<textarea rows={2} value={draft.description[language]} onChange={(event) => setLocalizedField('description', language, event.target.value)} className={field} /></label>)}
      <label className="rounded-lg border border-amber-500/30 bg-amber-50/60 p-3 text-xs font-semibold text-earth-800 md:col-span-2">Private editorial notes<span className="mt-1 block font-normal text-earth-600">Private: editors/admins only; never exposed in public article or search responses.</span><textarea maxLength={4000} rows={3} value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} className={field} /></label>
      <label className="text-xs font-semibold text-earth-800 md:col-span-2">Article body format<select value={draft.bodyFormat} onChange={(event) => setDraft((current) => ({ ...current, bodyFormat: event.target.value }))} className={field}><option value="markdown">Markdown · safe formatted text</option><option value="plain_text">Plain text · preserve as entered</option></select><span className="mt-1 block font-normal text-earth-600">Older drafts stay in plain-text mode unless you explicitly change the format.</span></label>
      {LANGUAGES.map(([language, label]) => <RichTextEditor key={`body-${language}`} id={`contributor-article-body-${language}`} label={`Article body (${label})`} value={draft.body[language]} onChange={(value) => setLocalizedField('body', language, value)} format={draft.bodyFormat} rows={7} required={language === 'en'} className="text-xs font-semibold text-earth-800 md:col-span-2" textareaClassName={field} />)}
      <p className="text-xs leading-relaxed text-earth-600 md:col-span-2">English title and article body are required. Nepali, Hindi, and Sanskrit versions are optional; saved translations remain attached when you edit a draft.</p>
      <label className="text-xs font-semibold text-earth-800 md:col-span-2">Source references, one per line<textarea rows={3} value={draft.sourceReferencesText} onChange={(event) => setDraft((current) => ({ ...current, sourceReferencesText: event.target.value }))} className={field} /></label>
      <label className="text-xs font-semibold text-earth-800">Rights basis<select value={draft.contentRights.basis} onChange={(event) => setDraft((current) => ({ ...current, contentRights: { ...current.contentRights, basis: event.target.value } }))} className={field}><option value="unknown">Not established — publication blocked</option><option value="original">Original/editorial work</option><option value="public_domain">Public domain (document basis)</option><option value="licensed">Licensed / permission granted</option></select></label>
      {['translator', 'rightsHolder', 'sourceReference', 'publicDomainBasis', 'licenseName', 'licenseUrl', 'permissionReference'].map((key) => <label key={key} className="text-xs font-semibold text-earth-800">{{ translator: 'Author/editor attribution', rightsHolder: 'Rights holder', sourceReference: 'Rights source / edition', publicDomainBasis: 'Public-domain basis', licenseName: 'License name', licenseUrl: 'License URL (HTTPS)', permissionReference: 'Permission reference' }[key]}<input value={draft.contentRights[key]} onChange={(event) => setDraft((current) => ({ ...current, contentRights: { ...current.contentRights, [key]: event.target.value } }))} className={field} /></label>)}
      <p className="text-xs leading-relaxed text-earth-600 md:col-span-2">Rights declarations are editorial assertions, not independent legal verification. Do not add text without a documented reuse basis.</p>
      <div className="flex gap-2 md:col-span-2"><button disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save private draft' : 'Create private draft'}</button>{editingId && <button type="button" onClick={() => { setEditingId(''); setDraft(initialDraft()); }} className="rounded-xl border border-gold-500/40 px-4 py-2.5 text-sm">Cancel edit</button>}</div>
    </form>
    <div><div className="flex items-center justify-between"><h3 className="font-sacred text-xl font-bold text-maroon-900">My articles</h3><button type="button" onClick={load} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold">Refresh</button></div>{loading ? <p className="mt-3 text-sm text-earth-600">Loading…</p> : items.length === 0 ? <p className="mt-3 rounded-lg bg-ivory-100 p-4 text-sm text-earth-700">No drafts yet.</p> : <div className="mt-3 space-y-2">{items.map((item) => <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-500/30 bg-ivory-50 p-3"><div><strong className="text-sm text-maroon-900">{item.title?.en || item.slug}</strong><p className="text-xs text-earth-600">{item.status} · {item.slug}</p></div>{item.status === 'draft' && <button type="button" onClick={() => startEdit(item)} className="rounded-lg border border-gold-500/50 px-3 py-1.5 text-xs font-semibold text-maroon-900">Edit draft</button>}</div>)}</div>}</div>
  </section>;
}
