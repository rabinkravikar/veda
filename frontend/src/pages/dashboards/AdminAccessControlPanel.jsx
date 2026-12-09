import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { apiClient } from '../../services/api.js';

const emptyDraft = { workspaceIds: [], permissionIds: [] };
const accessDraft = (account) => account?.adminAccess
  ? { workspaceIds: [...(account.adminAccess.workspaces || [])], permissionIds: [...(account.adminAccess.permissions || [])] }
  : { ...emptyDraft };

export default function AdminAccessControlPanel({ currentMasterAdminId = '' }) {
  const dispatch = useDispatch();
  const [catalog, setCatalog] = useState({ workspaces: [], permissions: [] });
  const [accounts, setAccounts] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState(emptyDraft);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedAccount = useMemo(() => accounts.find((item) => String(item._id) === String(selectedId)), [accounts, selectedId]);
  const permissionsByWorkspace = useMemo(() => catalog.workspaces.map((workspace) => ({
    ...workspace,
    permissions: catalog.permissions.filter((item) => item.workspaceId === workspace.id),
  })), [catalog]);
  const assignedPermissionCount = draft.permissionIds.length;

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [catalogResponse, accountsResponse] = await Promise.all([
        apiClient.get('/admin/access-control/catalog'),
        apiClient.get('/admin/access-control/accounts'),
      ]);
      const nextCatalog = catalogResponse.data || { workspaces: [], permissions: [] };
      const nextAccounts = accountsResponse.data || [];
      setCatalog(nextCatalog);
      setAccounts(nextAccounts);
      setSelectedId((current) => nextAccounts.some((item) => String(item._id) === String(current)) ? current : String(nextAccounts[0]?._id || ''));
    } catch (requestError) {
      setError(requestError?.message || 'Access-control data could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { setDraft(accessDraft(selectedAccount)); }, [selectedAccount]);

  const toggleWorkspace = (workspaceId, checked) => {
    setDraft((current) => ({
      workspaceIds: checked ? [...new Set([...current.workspaceIds, workspaceId])] : current.workspaceIds.filter((id) => id !== workspaceId),
      permissionIds: checked ? current.permissionIds : current.permissionIds.filter((id) => catalog.permissions.find((item) => item.id === id)?.workspaceId !== workspaceId),
    }));
  };

  const togglePermission = (permissionId, checked) => {
    setDraft((current) => ({
      ...current,
      permissionIds: checked ? [...new Set([...current.permissionIds, permissionId])] : current.permissionIds.filter((id) => id !== permissionId),
    }));
  };

  const save = async () => {
    if (!selectedAccount) return;
    setSaving(true);
    try {
      const response = await apiClient.put(`/admin/access-control/accounts/${encodeURIComponent(selectedAccount._id)}`, draft);
      const updated = response.data;
      setAccounts((current) => current.map((item) => String(item._id) === String(updated._id) ? updated : item));
      setDraft(accessDraft(updated));
      dispatch(showToast({ type: 'success', message: `Workspace access updated for ${updated.fullName}.` }));
    } catch (requestError) {
      dispatch(showToast({ type: 'error', message: requestError?.message || 'Workspace access could not be updated.' }));
    } finally {
      setSaving(false);
    }
  };

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">Admin workspaces & permissions</h2>
        <p className="mt-1 max-w-3xl text-sm text-earth-700">Choose the workspaces and actions each eligible staff account can use. The API enforces every saved assignment; unassigned accounts cannot access mapped admin workspaces, and Master Admin-only actions remain reserved for Master Admin.</p>
        <p className="mt-2 break-all text-xs text-earth-600"><strong>Master Admin ID:</strong> {currentMasterAdminId || 'Not available'}</p>
      </div>
      <button type="button" onClick={load} disabled={loading || saving} className="rounded-lg border border-gold-500/40 px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">Refresh accounts</button>
    </div>

    {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
    {loading ? <p className="text-sm text-earth-600">Loading admin accounts and assignment options…</p> : <>
      {!accounts.length ? <p className="rounded-lg bg-ivory-100 p-4 text-sm text-earth-700">No eligible staff accounts are available. Assign an admin, content editor, Vedic scholar, or astrologer role to a real account first.</p> : <>
        <label className="block max-w-2xl text-sm font-semibold text-earth-800">Eligible staff account
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2">
            {accounts.map((account) => <option key={account._id} value={account._id}>{account.fullName} · {account.role} · {account.email} {account.isActive ? '' : '· Suspended'}</option>)}
          </select>
        </label>
        {selectedAccount && <div className="rounded-lg border border-gold-500/25 bg-ivory-100 p-3 text-xs text-earth-700">
          <p><strong>Account ID:</strong> <span className="break-all">{selectedAccount._id}</span></p>
          {selectedAccount.adminAccess ? <p className="mt-1">Personal assignment saved{selectedAccount.adminAccess.updatedAt ? ` · updated ${new Date(selectedAccount.adminAccess.updatedAt).toLocaleString()}` : ''}{selectedAccount.adminAccess.assignedBy ? ` · assigned by ${selectedAccount.adminAccess.assignedBy}` : ''}.</p> : <p className="mt-1">No personal assignment is stored; mapped admin workspaces are denied until a Master Admin saves explicit permissions.</p>}
        </div>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {permissionsByWorkspace.map((workspace) => {
            const workspaceEnabled = draft.workspaceIds.includes(workspace.id);
            return <fieldset key={workspace.id} className="min-w-0 rounded-xl border border-gold-500/30 bg-white/70 p-4" disabled={!selectedAccount}>
              <legend className="max-w-full px-1 text-sm font-bold text-maroon-900">{workspace.label}</legend>
              <label className="flex items-start gap-2 text-xs font-semibold text-earth-800">
                <input type="checkbox" checked={workspaceEnabled} onChange={(event) => toggleWorkspace(workspace.id, event.target.checked)} className="mt-0.5 accent-maroon-800" />
                Enable this workspace
              </label>
              <div className="mt-3 space-y-2 border-t border-gold-500/15 pt-3">
                {workspace.permissions.map((item) => <label key={item.id} className={`flex items-start gap-2 text-xs ${workspaceEnabled ? 'text-earth-800' : 'text-earth-400'}`}>
                  <input type="checkbox" disabled={!workspaceEnabled} checked={draft.permissionIds.includes(item.id)} onChange={(event) => togglePermission(item.id, event.target.checked)} className="mt-0.5 accent-maroon-800" />
                  <span>{item.label}<span className="mt-0.5 block break-all font-mono text-[10px] text-earth-500">{item.id}</span></span>
                </label>)}
                {!workspace.permissions.length && <p className="text-xs text-earth-500">No assignable actions.</p>}
              </div>
            </fieldset>;
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gold-500/20 pt-4">
          <p className="text-xs text-earth-600">Selected: {draft.workspaceIds.length} workspaces · {assignedPermissionCount} permissions</p>
          <button type="button" onClick={save} disabled={!selectedAccount || saving || loading} className="rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : 'Save assignment'}</button>
        </div>
      </>}
    </>}
  </section>;
}
