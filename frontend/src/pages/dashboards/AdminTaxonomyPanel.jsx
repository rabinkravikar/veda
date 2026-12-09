import React, { useEffect, useState } from 'react';
import { showToast } from '../../features/ui/uiSlice.js';
import { useDispatch } from 'react-redux';
import { apiClient } from '../../services/api.js';

const LEVELS = [
  ['section', 'Main section'],
  ['subsection', 'Subsection'],
  ['category', 'Category'],
  ['subcategory', 'Subcategory'],
  ['topic', 'Topic'],
];
const PARENT_LEVEL = { section: null, subsection: 'section', category: 'subsection', subcategory: 'category', topic: 'subcategory' };
const LANGUAGES = [['en', 'English'], ['ne', 'Nepali'], ['hi', 'Hindi'], ['sa', 'Sanskrit']];
const blankLocalized = () => Object.fromEntries(LANGUAGES.map(([code]) => [code, '']));
const blankForm = () => ({ level: 'section', slug: '', parentId: '', name: blankLocalized(), description: blankLocalized(), isActive: true });
const slugify = (value) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const nodeId = (node) => String(node?._id ?? node?.id ?? '');
const parentId = (node) => node?.parentId == null || node.parentId === '' ? '' : String(node.parentId);
const pathLabel = (node, nodes) => {
  const path = [];
  let current = node;
  for (let depth = 0; current && depth < LEVELS.length; depth += 1) {
    path.unshift(current.name?.en || current.slug);
    current = nodes.find((candidate) => nodeId(candidate) === parentId(current));
  }
  return path.join(' / ');
};
const fieldClass = 'mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm';

export default function AdminTaxonomyPanel({ scope = '' } = {}) {
  const dispatch = useDispatch();
  const isAstrologyScope = scope === 'astrology';
  const taxonomyEndpoint = isAstrologyScope ? '/admin/taxonomy/astrology' : '/admin/taxonomy';
  const [nodes, setNodes] = useState([]);
  const [draft, setDraft] = useState(blankForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const response = await apiClient.get(taxonomyEndpoint);
      setNodes(response.data || []);
    } catch (requestError) {
      setError(requestError.message || 'Could not load the managed content hierarchy.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const reset = (nextNodes = nodes) => {
    const activeRoot = isAstrologyScope ? nextNodes.find((node) => node.level === 'section' && node.isActive !== false) : null;
    setDraft({ ...blankForm(), ...(activeRoot ? { level: 'subsection', parentId: nodeId(activeRoot) } : {}) });
    setEditingId('');
    setError('');
  };
  const parentOptions = nodes.filter((node) => node.level === PARENT_LEVEL[draft.level] && node.isActive !== false);
  const siblings = (node) => nodes
    .filter((candidate) => candidate.level === node.level && parentId(candidate) === parentId(node))
    .sort((a, b) => Number(a.order) - Number(b.order) || nodeId(a).localeCompare(nodeId(b)));
  const sortedNodes = [...nodes].sort((a, b) => {
    const levelDifference = LEVELS.findIndex(([level]) => level === a.level) - LEVELS.findIndex(([level]) => level === b.level);
    if (levelDifference) return levelDifference;
    const parentDifference = parentId(a).localeCompare(parentId(b));
    return parentDifference || Number(a.order) - Number(b.order) || nodeId(a).localeCompare(nodeId(b));
  });

  const startEdit = (node) => {
    setEditingId(nodeId(node));
    setDraft({
      ...blankForm(),
      level: node.level,
      slug: node.slug || '',
      parentId: parentId(node),
      name: { ...blankLocalized(), ...(node.name || {}) },
      description: { ...blankLocalized(), ...(node.description || {}) },
      isActive: node.isActive !== false,
    });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async (event) => {
    event.preventDefault();
    if (draft.level !== 'section' && !draft.parentId) {
      setError(`Choose a ${PARENT_LEVEL[draft.level]} parent before saving.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...draft,
        slug: isAstrologyScope && draft.level === 'section' && !editingId ? 'astrology' : (draft.slug || slugify(draft.name.en)).trim(),
        parentId: draft.level === 'section' ? null : draft.parentId,
      };
      const response = editingId
        ? await apiClient.patch(`${taxonomyEndpoint}/${encodeURIComponent(editingId)}`, payload)
        : await apiClient.post(taxonomyEndpoint, payload);
      dispatch(showToast({ type: 'success', message: editingId ? 'Taxonomy node updated.' : 'Taxonomy node created.' }));
      const savedNode = response.data;
      const nextNodes = editingId
        ? nodes.map((node) => nodeId(node) === nodeId(savedNode) ? savedNode : node)
        : [...nodes, savedNode];
      reset(nextNodes);
      await load();
    } catch (requestError) {
      setError(requestError.message || 'Could not save this taxonomy node.');
    } finally {
      setSaving(false);
    }
  };

  const reorder = async (node, direction) => {
    const ordered = siblings(node);
    const index = ordered.findIndex((item) => nodeId(item) === nodeId(node));
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= ordered.length) return;
    [ordered[index], ordered[nextIndex]] = [ordered[nextIndex], ordered[index]];
    try {
      await apiClient.patch(`${taxonomyEndpoint}/reorder`, {
        level: node.level,
        parentId: parentId(node) || null,
        orderedIds: ordered.map(nodeId),
      });
      await load();
    } catch (requestError) {
      dispatch(showToast({ type: 'error', message: requestError.message || 'Could not reorder these siblings.' }));
    }
  };

  const remove = async (node) => {
    if (!window.confirm(`Delete “${node.name?.en || node.slug}”? Nodes with children or linked articles are protected and must be reassigned first.`)) return;
    try {
      await apiClient.delete(`${taxonomyEndpoint}/${encodeURIComponent(nodeId(node))}`);
      dispatch(showToast({ type: 'success', message: 'Empty taxonomy node deleted.' }));
      if (editingId === nodeId(node)) reset();
      await load();
    } catch (requestError) {
      dispatch(showToast({ type: 'error', message: requestError.message || 'This node could not be deleted.' }));
    }
  };

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
    <header>
      <h2 className="font-sacred text-2xl font-bold text-maroon-900">{isAstrologyScope ? 'Astrology · Content taxonomy' : 'Master Admin · Content taxonomy'}</h2>
      <p className="mt-1 text-sm text-earth-700">Build and reorder the live hierarchy: Main Section → Subsection → Category → Subcategory → Topic → Article. Add as many nodes as needed and maintain English, Nepali, Hindi, and Sanskrit names. Existing text labels and content records are preserved.</p>
      {isAstrologyScope
        ? <p className="mt-2 rounded-lg border border-gold-500/30 bg-ivory-50 p-3 text-xs leading-relaxed text-earth-700">This workspace is restricted to Astrology/Jyotisha taxonomy branches. If none exists yet, create the main section “Astrology”; other taxonomy sections cannot be viewed or changed here.</p>
        : <p className="mt-2 rounded-lg border border-gold-500/30 bg-ivory-50 p-3 text-xs leading-relaxed text-earth-700">To add Bhajan language categories, create Main Section “Bhajans”, Subsection “Language / category”, then Category leaves. Active English names appear in the Bhajan editor. Keep each English label stable after it is used; deactivate a category rather than renaming it so existing Bhajan labels remain intact.</p>}
    </header>

    <form onSubmit={save} className="grid gap-3 rounded-xl border border-gold-500/30 bg-ivory-50 p-4 md:grid-cols-2">
      <h3 className="font-semibold text-maroon-900 md:col-span-2">{editingId ? 'Edit taxonomy node' : 'Create taxonomy node'}</h3>
      <label className="text-xs font-semibold text-earth-800">Hierarchy level
        <select required value={draft.level} disabled={Boolean(editingId)} onChange={(event) => setDraft((current) => ({ ...current, level: event.target.value, parentId: '' }))} className={fieldClass}>
          {LEVELS.map(([value, label]) => <option key={value} value={value} disabled={isAstrologyScope && value === 'section' && nodes.some((node) => node.level === 'section')}>{label}</option>)}
        </select>
      </label>
      {draft.level !== 'section' && <label className="text-xs font-semibold text-earth-800">Parent {PARENT_LEVEL[draft.level]}
        <select required value={draft.parentId} onChange={(event) => setDraft((current) => ({ ...current, parentId: event.target.value }))} className={fieldClass}>
          <option value="">Choose parent</option>
          {parentOptions.map((node) => <option key={nodeId(node)} value={nodeId(node)}>{pathLabel(node, nodes)}</option>)}
        </select>
      </label>}
      {LANGUAGES.map(([code, label]) => <label key={`name-${code}`} className="text-xs font-semibold text-earth-800">Name ({label}){code === 'en' && <span aria-hidden="true"> *</span>}
        <input required={code === 'en'} maxLength={240} value={draft.name[code]} onChange={(event) => setDraft((current) => ({ ...current, name: { ...current.name, [code]: event.target.value }, ...(code === 'en' && !editingId ? { slug: isAstrologyScope && current.level === 'section' ? 'astrology' : slugify(event.target.value) } : {}) }))} className={fieldClass} />
      </label>)}
      <label className="text-xs font-semibold text-earth-800">Stable slug
        <input required minLength={2} maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" readOnly={isAstrologyScope && draft.level === 'section'} value={draft.slug} onChange={(event) => setDraft((current) => ({ ...current, slug: event.target.value }))} className={fieldClass} />
      </label>
      <label className="flex items-center gap-2 self-end pb-2 text-xs font-semibold text-earth-800">
        <input type="checkbox" checked={draft.isActive} onChange={(event) => setDraft((current) => ({ ...current, isActive: event.target.checked }))} /> Active for new article assignments
      </label>
      <details className="rounded-lg border border-gold-500/25 p-3 md:col-span-2">
        <summary className="cursor-pointer text-xs font-semibold text-maroon-900">Optional translated descriptions</summary>
        <div className="mt-3 grid gap-3 md:grid-cols-2">{LANGUAGES.map(([code, label]) => <label key={`description-${code}`} className="text-xs font-semibold text-earth-800">Description ({label})
          <textarea maxLength={2000} rows="2" value={draft.description[code]} onChange={(event) => setDraft((current) => ({ ...current, description: { ...current.description, [code]: event.target.value } }))} className={fieldClass} />
        </label>)}</div>
      </details>
      {error && <p role="alert" className="text-sm text-red-800 md:col-span-2">{error}</p>}
      <div className="flex gap-2 md:col-span-2">
        <button type="submit" disabled={saving} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create node'}</button>
        {editingId && <button type="button" onClick={reset} className="rounded-xl border border-gold-500/40 px-4 py-2.5 text-sm">Cancel</button>}
      </div>
    </form>

    <div>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-maroon-900">Managed nodes ({nodes.length})</h3><button type="button" onClick={load} className="rounded-lg border border-gold-500/40 px-3 py-1.5 text-xs font-semibold">Refresh</button></div>
      <p className="mt-1 text-xs text-earth-600">Reorder within a parent using the arrows. A node with descendants or linked articles cannot be deleted; reassign those records first.</p>
      {loading ? <p className="mt-3 text-sm text-earth-600">Loading taxonomy…</p> : nodes.length === 0 ? <p className="mt-3 rounded-lg bg-ivory-100 p-4 text-sm text-earth-700">{isAstrologyScope ? 'No Astrology taxonomy exists yet. Create the main section “Astrology” to begin; unrelated branches remain inaccessible.' : 'No managed taxonomy nodes yet. Existing article hierarchy labels remain available until you create a managed tree.'}</p> : <div className="mt-3 space-y-2">{sortedNodes.map((node) => {
        const orderedSiblings = siblings(node);
        const index = orderedSiblings.findIndex((item) => nodeId(item) === nodeId(node));
        const levelLabel = LEVELS.find(([level]) => level === node.level)?.[1] || node.level;
        return <article key={nodeId(node)} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-500/25 bg-white/70 p-3" style={{ marginLeft: `${LEVELS.findIndex(([level]) => level === node.level) * 0.5}rem` }}>
          <div className="min-w-0"><p className="text-sm font-semibold text-maroon-900">{pathLabel(node, nodes)}</p><p className="text-[11px] text-earth-600">{levelLabel} · /{node.slug} · order {node.order} · {node.isActive === false ? 'inactive' : 'active'}</p></div>
          <div className="flex gap-1.5">
            <button type="button" aria-label={`Move ${node.name?.en || node.slug} up`} disabled={index <= 0} onClick={() => reorder(node, -1)} className="rounded border border-gold-500/40 px-2 py-1 text-xs disabled:opacity-40">↑</button>
            <button type="button" aria-label={`Move ${node.name?.en || node.slug} down`} disabled={index === orderedSiblings.length - 1} onClick={() => reorder(node, 1)} className="rounded border border-gold-500/40 px-2 py-1 text-xs disabled:opacity-40">↓</button>
            <button type="button" onClick={() => startEdit(node)} className="rounded border border-gold-500/40 px-2.5 py-1 text-xs font-semibold">Edit</button>
            <button type="button" onClick={() => remove(node)} className="rounded border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-800">Delete</button>
          </div>
        </article>;
      })}</div>}
    </div>
  </section>;
}
