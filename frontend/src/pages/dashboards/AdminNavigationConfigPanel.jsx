import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { apiClient } from '../../services/api.js';
import { showToast } from '../../features/ui/uiSlice.js';
import { DEFAULT_NAVIGATION_STRUCTURE, NAVIGATION_ORDER_IDS, normalizeNavigationStructure } from '../../utils/navigationStructure.js';

const GROUPS = [
  ['headerOrder', 'Header top-level items', 'These fixed items stay visible; this controls their order.'],
  ['knowledgeOrder', 'Knowledge dropdown', 'Reorder the existing knowledge links; labels and routes remain code-defined.'],
  ['servicesOrder', 'Services dropdown', 'Reorder the existing service links; labels and routes remain code-defined.'],
  ['sidebarOrder', 'Dashboard sidebar', 'Reorder the existing role-filtered dashboard links; route access is unchanged.'],
];
const LABELS = {
  home: 'Home', knowledge: 'Knowledge dropdown', calendar: 'Calendar', pandits: 'Pandits', services: 'Services dropdown',
  'vedic-knowledge': 'Vedic knowledge', 'jyotisha-knowledge': 'Jyotisha knowledge', scriptures: 'Scriptures', mantras: 'Mantras', bhajans: 'Bhajans', shlokas: 'Shlokas', puja: 'Puja Paddhati', tantra: 'Tantra & Agama', yoga: 'Yoga & Meditation', articles: 'Articles',
  consultations: 'Consultations', astrology: 'Jyotisha', numerology: 'Numerology', membership: 'Membership', about: 'About', contact: 'Contact',
  'user-dashboard': 'User dashboard', 'practitioner-desk': 'Practitioner desk', 'admin-console': 'Admin Console',
};

export default function AdminNavigationConfigPanel() {
  const dispatch = useDispatch();
  const [structure, setStructure] = useState(() => normalizeNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE));
  const [savedStructure, setSavedStructure] = useState(() => normalizeNavigationStructure(DEFAULT_NAVIGATION_STRUCTURE));
  const [history, setHistory] = useState([]);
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
    } catch (requestError) {
      setError(requestError.message || 'Could not load menu structure. Existing public navigation remains active.');
    } finally {
      setLoading(false);
    }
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

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await apiClient.patch('/admin/navigation/config', { structure });
      dispatch(showToast({ type: 'success', message: 'Navigation order saved. Existing links, labels, roles, and destinations are unchanged.' }));
      await load();
    } catch (requestError) {
      setError(requestError.message || 'Could not save menu structure.');
    } finally {
      setSaving(false);
    }
  };

  const dirty = JSON.stringify(structure) !== JSON.stringify(savedStructure);

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
    <header>
      <h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Header, dropdown & sidebar structure</h2>
      <p className="mt-1 text-sm text-earth-700">Reorder only the fixed, code-allowlisted links. All existing menu items remain visible; routes, labels, role checks, and access permissions cannot be edited here. Arbitrary URLs, external links, and HTML are not accepted. Each saved structure is kept in read-only history.</p>
    </header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {loading ? <p className="text-sm text-earth-600">Loading menu structure…</p> : <>
      <div className="grid gap-4 lg:grid-cols-2">
        {GROUPS.map(([group, title, description]) => <section key={group} className="rounded-xl border border-gold-500/25 bg-ivory-50 p-4">
          <h3 className="font-semibold text-maroon-900">{title}</h3>
          <p className="mt-1 text-xs text-earth-600">{description}</p>
          <ol aria-label={title} className="mt-3 space-y-2">
            {structure[group].map((id, index) => <li key={id} className="flex items-center justify-between gap-3 rounded-lg border border-gold-500/20 bg-white/70 p-2.5">
              <span className="text-sm text-earth-900"><span className="mr-2 text-earth-500">{index + 1}.</span>{LABELS[id] || id}</span>
              <span className="flex gap-1.5">
                <button type="button" aria-label={`Move ${LABELS[id] || id} up`} disabled={index === 0 || saving} onClick={() => move(group, index, -1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↑</button>
                <button type="button" aria-label={`Move ${LABELS[id] || id} down`} disabled={index === structure[group].length - 1 || saving} onClick={() => move(group, index, 1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↓</button>
              </span>
            </li>)}
          </ol>
        </section>)}
      </div>
      <button type="button" disabled={!dirty || saving} onClick={save} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save menu order'}</button>
      <details className="rounded-xl border border-gold-500/25 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-maroon-900">Read-only change history ({history.length})</summary>
        {history.length ? <ol className="mt-3 space-y-2">{[...history].reverse().map((revision) => <li key={revision.revisionNumber} className="rounded-lg bg-ivory-50 p-3 text-xs text-earth-700">
          <p className="font-semibold text-maroon-900">Revision {revision.revisionNumber} · {new Date(revision.createdAt).toLocaleString()}</p>
          <p className="mt-1">Recorded by {revision.actorRole} · account ID {revision.actorId}</p>
        </li>)}</ol> : <p className="mt-3 text-xs text-earth-600">No changes have been saved; the code-defined navigation order is active.</p>}
      </details>
    </>}
  </section>;
}
