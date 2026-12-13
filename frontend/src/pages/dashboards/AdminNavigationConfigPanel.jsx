import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { apiClient } from '../../services/api.js';
import { showToast } from '../../features/ui/uiSlice.js';
import { DEFAULT_NAVIGATION_STRUCTURE, FOOTER_NAVIGATION_IDS, isWebsitePageNavigationId, NAVIGATION_ORDER_IDS, normalizeNavigationStructure } from '../../utils/navigationStructure.js';

const LANGUAGES = [['en', 'English'], ['ne', 'Nepali'], ['hi', 'Hindi'], ['sa', 'Sanskrit']];
const GROUPS = [
  ['headerOrder', 'Header top-level items', 'These fixed items stay visible; this controls their order.'],
  ['knowledgeOrder', 'Knowledge dropdown', 'Reorder the existing knowledge links; labels and routes remain code-defined.'],
  ['servicesOrder', 'Services dropdown', 'Reorder the existing service links; labels and routes remain code-defined.'],
  ['sidebarOrder', 'Dashboard sidebar', 'Reorder the existing role-filtered dashboard links; route access is unchanged.'],
];
const LABELS = {
  home: 'Home', knowledge: 'Knowledge dropdown', calendar: 'Calendar', pandits: 'Pandits', services: 'Services dropdown',
  'vedic-knowledge': 'Vedic knowledge', 'jyotisha-knowledge': 'Jyotisha knowledge', scriptures: 'Scriptures', mantras: 'Mantras', bhajans: 'Bhajans', shlokas: 'Shlokas', puja: 'Puja Paddhati', tantra: 'Tantra & Agama', yoga: 'Yoga & Meditation', articles: 'Articles', 'religion-news': 'Dharmik News', 'jivan-darshan': 'Jivan Darshan', 'astrology-news': 'Astrology News',
  consultations: 'Consultations', astrology: 'Jyotisha', numerology: 'Numerology', membership: 'Membership', about: 'About', contact: 'Contact',
  'user-dashboard': 'User dashboard', 'practitioner-desk': 'Practitioner desk', 'admin-console': 'Admin Console',
  'sign-in': 'Sign in', 'practitioner-onboarding': 'Practitioner onboarding',
};
const blankSectionTitle = () => ({ en: '', ne: '', hi: '', sa: '' });

export default function AdminNavigationConfigPanel() {
  const dispatch = useDispatch();
  const [structure, setStructure] = useState(() => normalizeNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE));
  const [savedStructure, setSavedStructure] = useState(() => normalizeNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE));
  const [history, setHistory] = useState([]);
  const [websitePages, setWebsitePages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiClient.get('/admin/navigation/config');
      const data = response.data || {};
      const next = normalizeNavigationStructure(data.structure);
      setStructure(next);
      setSavedStructure(next);
      setHistory(Array.isArray(data.history) ? data.history : []);
      setWebsitePages(Array.isArray(data.websitePages) ? data.websitePages.filter((page) => isWebsitePageNavigationId(page?.id)) : []);
    } catch (requestError) {
      setError(requestError.message || 'Could not load menu structure. Existing public navigation remains active.');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);
  const move = (group, index, direction) => {
    const destination = index + direction;
    if (destination < 0 || destination >= NAVIGATION_ORDER_IDS[group].length) return;
    setStructure((current) => {
      const next = { ...current, [group]: [...current[group]] };
      [next[group][index], next[group][destination]] = [next[group][destination], next[group][index]];
      return next;
    });
  };
  const updateFooterSections = (updater) => setStructure((current) => ({ ...current, footerSections: updater(current.footerSections) }));
  const moveFooterSection = (index, direction) => updateFooterSections((sections) => {
    const next = [...sections];
    const destination = index + direction;
    if (destination < 0 || destination >= next.length) return next;
    [next[index], next[destination]] = [next[destination], next[index]];
    return next;
  });
  const moveFooterItem = (sectionIndex, index, direction) => updateFooterSections((sections) => sections.map((section, currentIndex) => {
    if (currentIndex !== sectionIndex) return section;
    const itemIds = [...section.itemIds];
    const destination = index + direction;
    if (destination < 0 || destination >= itemIds.length) return section;
    [itemIds[index], itemIds[destination]] = [itemIds[destination], itemIds[index]];
    return { ...section, itemIds };
  }));
  const addFooterSection = () => updateFooterSections((sections) => {
    let id = `custom-section-${Date.now().toString(36)}`;
    let suffix = 2;
    while (sections.some((section) => section.id === id)) id = `custom-section-${Date.now().toString(36)}-${suffix++}`;
    return [...sections, { id, title: { en: 'New section', ne: 'नयाँ खण्ड', hi: 'नया अनुभाग', sa: 'नवः विभागः' }, itemIds: [] }];
  });
  const footerLabel = (id) => websitePages.find((page) => page.id === id)?.title?.en || websitePages.find((page) => page.id === id)?.slug || LABELS[id] || id;
  const availableLinks = [...FOOTER_NAVIGATION_IDS, ...websitePages.map((page) => page.id)]
    .filter((id) => !structure.footerSections.some((section) => section.itemIds.includes(id)));
  const addFooterLink = (sectionIndex, id) => {
    if (!id || (!FOOTER_NAVIGATION_IDS.includes(id) && !websitePages.some((page) => page.id === id))) return;
    updateFooterSections((sections) => sections.map((section, index) => index === sectionIndex ? { ...section, itemIds: [...section.itemIds, id] } : section));
  };
  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await apiClient.patch('/admin/navigation/config', { structure });
      dispatch(showToast({ type: 'success', message: 'Menu structure saved. Footer sections and their links are now live.' }));
      await load();
    } catch (requestError) {
      setError(requestError.message || 'Could not save menu structure. Check that every footer section has a localized title and at least one link.');
    } finally { setSaving(false); }
  };
  const dirty = JSON.stringify(structure) !== JSON.stringify(savedStructure);

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
    <header>
      <h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Navigation and footer sections</h2>
      <p className="mt-1 text-sm text-earth-700">Reorder the code-allowlisted header, dropdown and sidebar links. Manage footer sections below: add, rename, reorder or remove sections; move built-in pages or currently published public Website Pages between them. Destinations are restricted to approved internal routes—arbitrary URLs and HTML are never accepted. Section names are localized in English, Nepali, Hindi and Sanskrit. Changes are saved in read-only history.</p>
    </header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {loading ? <p className="text-sm text-earth-600">Loading menu structure…</p> : <>
      <div className="grid gap-4 lg:grid-cols-2">
        {GROUPS.map(([group, title, description]) => <section key={group} className="rounded-xl border border-gold-500/25 bg-ivory-50 p-4">
          <h3 className="font-semibold text-maroon-900">{title}</h3><p className="mt-1 text-xs text-earth-600">{description}</p>
          <ol aria-label={title} className="mt-3 space-y-2">
            {structure[group].map((id, index) => <li key={id} className="flex items-center justify-between gap-3 rounded-lg border border-gold-500/20 bg-white/70 p-2.5">
              <span className="text-sm text-earth-900"><span className="mr-2 text-earth-500">{index + 1}.</span>{LABELS[id] || id}</span>
              <span className="flex gap-1.5"><button type="button" aria-label={`Move ${LABELS[id] || id} up`} disabled={index === 0 || saving} onClick={() => move(group, index, -1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↑</button><button type="button" aria-label={`Move ${LABELS[id] || id} down`} disabled={index === structure[group].length - 1 || saving} onClick={() => move(group, index, 1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↓</button></span>
            </li>)}
          </ol>
        </section>)}
      </div>
      <section className="space-y-4 rounded-xl border border-saffron-500/35 bg-amber-50/50 p-4" aria-labelledby="footer-sections-heading">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 id="footer-sections-heading" className="font-semibold text-maroon-900">Public footer sections and links</h3><p className="mt-1 text-xs text-earth-700">Each approved internal page can appear in one section. Removing a link hides it from this footer but does not remove its page or content. Website Pages appear here only after publication and only when public access is enabled.</p></div><button type="button" onClick={addFooterSection} disabled={structure.footerSections.length >= 8 || saving} className="rounded-lg bg-maroon-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">Add section</button></div>
        {structure.footerSections.map((section, sectionIndex) => <div key={section.id} className="rounded-xl border border-gold-500/30 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><label className="text-xs font-semibold text-maroon-900">Section key <span className="ml-1 font-mono font-normal text-earth-600">{section.id}</span></label><div className="flex gap-1.5"><button type="button" aria-label={`Move section ${section.title.en} up`} disabled={sectionIndex === 0 || saving} onClick={() => moveFooterSection(sectionIndex, -1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↑</button><button type="button" aria-label={`Move section ${section.title.en} down`} disabled={sectionIndex === structure.footerSections.length - 1 || saving} onClick={() => moveFooterSection(sectionIndex, 1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↓</button><button type="button" aria-label={`Remove section ${section.title.en}`} disabled={structure.footerSections.length <= 1 || saving} onClick={() => updateFooterSections((sections) => sections.filter((_, index) => index !== sectionIndex))} className="rounded border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-800 disabled:opacity-40">Remove</button></div></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">{LANGUAGES.map(([code, label]) => <label key={code} className="text-xs text-earth-700">{label}<input value={section.title?.[code] || ''} maxLength={80} onChange={(event) => updateFooterSections((sections) => sections.map((item, index) => index === sectionIndex ? { ...item, title: { ...item.title, [code]: event.target.value } } : item))} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" /></label>)}</div>
          <ol className="mt-3 space-y-2" aria-label={`${section.title.en} footer links`}>{section.itemIds.map((id, itemIndex) => <li key={id} className="flex items-center justify-between gap-3 rounded-lg border border-gold-500/20 bg-ivory-50 p-2.5"><span className="text-sm text-earth-900"><span className="mr-2 text-earth-500">{itemIndex + 1}.</span>{footerLabel(id)}</span><span className="flex gap-1.5"><button type="button" aria-label={`Move ${footerLabel(id)} up in ${section.title.en}`} disabled={itemIndex === 0 || saving} onClick={() => moveFooterItem(sectionIndex, itemIndex, -1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↑</button><button type="button" aria-label={`Move ${footerLabel(id)} down in ${section.title.en}`} disabled={itemIndex === section.itemIds.length - 1 || saving} onClick={() => moveFooterItem(sectionIndex, itemIndex, 1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↓</button><button type="button" aria-label={`Remove ${footerLabel(id)} from ${section.title.en}`} disabled={saving} onClick={() => updateFooterSections((sections) => sections.map((item, index) => index === sectionIndex ? { ...item, itemIds: item.itemIds.filter((linkId) => linkId !== id) } : item))} className="rounded border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-800">Remove</button></span></li>)}</ol>
          <label className="mt-3 block text-xs font-semibold text-maroon-900">Add an approved page to this section<select defaultValue="" disabled={!availableLinks.length || saving} onChange={(event) => { addFooterLink(sectionIndex, event.target.value); event.target.value = ''; }} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm"><option value="">Choose a page…</option>{availableLinks.map((id) => <option key={id} value={id}>{footerLabel(id)}</option>)}</select></label>
        </div>)}
      </section>
      <button type="button" disabled={!dirty || saving} onClick={save} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save menu structure'}</button>
      <details className="rounded-xl border border-gold-500/25 p-4"><summary className="cursor-pointer text-sm font-semibold text-maroon-900">Read-only change history ({history.length})</summary>{history.length ? <ol className="mt-3 space-y-2">{[...history].reverse().map((revision) => <li key={revision.revisionNumber} className="rounded-lg bg-ivory-50 p-3 text-xs text-earth-700"><p className="font-semibold text-maroon-900">Revision {revision.revisionNumber} · {new Date(revision.createdAt).toLocaleString()}</p><p className="mt-1">Recorded by {revision.actorRole} · account ID {revision.actorId}</p></li>)}</ol> : <p className="mt-3 text-xs text-earth-600">No changes have been saved; the code-defined navigation order is active.</p>}</details>
    </>}
  </section>;
}
