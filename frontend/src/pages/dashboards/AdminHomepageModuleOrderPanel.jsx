import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { apiClient } from '../../services/api.js';
import { showToast } from '../../features/ui/uiSlice.js';

const labelFor = (id, modules) => modules.find((module) => module.id === id)?.label || id;

export default function AdminHomepageModuleOrderPanel() {
  const dispatch = useDispatch();
  const [modules, setModules] = useState([]);
  const [moduleOrder, setModuleOrder] = useState([]);
  const [savedOrder, setSavedOrder] = useState([]);
  const [visibleModuleIds, setVisibleModuleIds] = useState([]);
  const [savedVisibleModuleIds, setSavedVisibleModuleIds] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiClient.get('/admin/homepage/module-order');
      const data = response.data || {};
      const moduleList = Array.isArray(data.modules) ? data.modules : [];
      setModules(moduleList);
      const order = Array.isArray(data.moduleOrder) ? data.moduleOrder : [];
      setModuleOrder(order);
      setSavedOrder(order);
      const visible = Array.isArray(data.visibleModuleIds) ? data.visibleModuleIds : moduleList.map((module) => module.id);
      setVisibleModuleIds(visible);
      setSavedVisibleModuleIds(visible);
      setHistory(Array.isArray(data.history) ? data.history : []);
    } catch (requestError) {
      setError(requestError.message || 'Could not load homepage module order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const move = (index, direction) => {
    const destination = index + direction;
    if (destination < 0 || destination >= moduleOrder.length) return;
    setModuleOrder((current) => {
      const next = [...current];
      [next[index], next[destination]] = [next[destination], next[index]];
      return next;
    });
  };

  const toggleVisibility = (id, visible) => {
    setVisibleModuleIds((current) => visible
      ? current.includes(id) ? current : [...current, id]
      : current.filter((moduleId) => moduleId !== id));
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await apiClient.patch('/admin/homepage/module-order', { moduleOrder, visibleModuleIds });
      dispatch(showToast({ type: 'success', message: 'Homepage module settings saved.' }));
      await load();
    } catch (requestError) {
      setError(requestError.message || 'Could not save homepage module order.');
    } finally {
      setSaving(false);
    }
  };

  const dirty = JSON.stringify(moduleOrder) !== JSON.stringify(savedOrder) ||
    JSON.stringify([...visibleModuleIds].sort()) !== JSON.stringify([...savedVisibleModuleIds].sort());

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-6">
    <header>
      <h2 className="font-sacred text-2xl font-bold text-maroon-900">Master Admin · Homepage modules</h2>
      <p className="mt-1 text-sm text-earth-700">Reorder the existing homepage module cards and choose which appear in this grid. Hiding a card does not change its route, navigation, permissions, or access rules. Each saved change is recorded in read-only history.</p>
    </header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {loading ? <p className="text-sm text-earth-600">Loading homepage order…</p> : modules.length === 0 ? <p className="rounded-lg bg-ivory-100 p-4 text-sm text-earth-700">The fixed module catalog could not be loaded.</p> : <>
      <ol aria-label="Homepage module order" className="space-y-2">
        {moduleOrder.map((id, index) => <li key={id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-500/25 bg-white/70 p-3">
          <span className="text-sm font-semibold text-maroon-900"><span className="mr-2 text-earth-500">{index + 1}.</span>{labelFor(id, modules)}</span>
          <span className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-earth-700">
              <input type="checkbox" aria-label={`Show ${labelFor(id, modules)} on homepage`} checked={visibleModuleIds.includes(id)} disabled={saving} onChange={(event) => toggleVisibility(id, event.target.checked)} />
              <span>Visible</span>
            </label>
            <button type="button" aria-label={`Move ${labelFor(id, modules)} up`} disabled={index === 0 || saving} onClick={() => move(index, -1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↑</button>
            <button type="button" aria-label={`Move ${labelFor(id, modules)} down`} disabled={index === moduleOrder.length - 1 || saving} onClick={() => move(index, 1)} className="rounded border border-gold-500/40 px-2.5 py-1 text-sm disabled:opacity-40">↓</button>
          </span>
        </li>)}
      </ol>
      <button type="button" disabled={!dirty || saving || moduleOrder.length !== modules.length} onClick={save} className="rounded-xl bg-maroon-800 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save homepage settings'}</button>
      <details className="rounded-xl border border-gold-500/25 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-maroon-900">Read-only change history ({history.length})</summary>
        {history.length ? <ol className="mt-3 space-y-2">{[...history].reverse().map((revision) => <li key={revision.revisionNumber} className="rounded-lg bg-ivory-50 p-3 text-xs text-earth-700">
          <p className="font-semibold text-maroon-900">Revision {revision.revisionNumber} · {new Date(revision.createdAt).toLocaleString()}</p>
          <p className="mt-1">Recorded by {revision.actorRole} · account ID {revision.actorId}</p>
          <p className="mt-1">Order: {(revision.moduleOrder || []).map((id) => labelFor(id, modules)).join(' → ')}</p>
          <p className="mt-1">Visible modules: {(revision.visibleModuleIds || modules.map((module) => module.id)).map((id) => labelFor(id, modules)).join(', ') || 'None'}</p>
        </li>)}</ol> : <p className="mt-3 text-xs text-earth-600">No changes have been saved; the code-defined default order is active.</p>}
      </details>
    </>}
  </section>;
}
