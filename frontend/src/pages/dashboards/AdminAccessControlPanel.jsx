import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';
import { showToast } from '../../features/ui/uiSlice.js';
import { apiClient } from '../../services/api.js';

const emptyDraft = { workspaceIds: [], permissionIds: [], assignmentTitle: '', templateId: '' };
const accessDraft = (account) => account?.adminAccess
  ? {
    workspaceIds: [...(account.adminAccess.workspaces || [])],
    permissionIds: [...(account.adminAccess.permissions || [])],
    assignmentTitle: account.adminAccess.assignmentTitle || '',
    templateId: account.adminAccess.templateId || '',
  }
  : { ...emptyDraft };
const templateDraft = (template) => ({
  _id: template?._id || '',
  name: template?.name || '',
  targetRoles: [...(template?.targetRoles || [])],
  workspaceIds: [...(template?.workspaceIds || [])],
  permissionIds: [...(template?.permissionIds || [])],
});

export default function AdminAccessControlPanel({ currentMasterAdminId = '' }) {
  const dispatch = useDispatch();
  const [catalog, setCatalog] = useState({ workspaces: [], permissions: [], assignmentTargetRoles: [] });
  const [accounts, setAccounts] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState(emptyDraft);
  const [templateEditor, setTemplateEditor] = useState(null);
  const [confirmDeleteTemplateId, setConfirmDeleteTemplateId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templateSaving, setTemplateSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedAccount = useMemo(() => accounts.find((item) => String(item._id) === String(selectedId)), [accounts, selectedId]);
  const permissionsByWorkspace = useMemo(() => catalog.workspaces.map((workspace) => ({
    ...workspace,
    permissions: catalog.permissions.filter((item) => item.workspaceId === workspace.id),
  })), [catalog]);
  const activeDraft = templateEditor || draft;
  const assignedPermissionCount = draft.permissionIds.length;

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [catalogResponse, accountsResponse, templatesResponse] = await Promise.all([
        apiClient.get('/admin/access-control/catalog'),
        apiClient.get('/admin/access-control/accounts'),
        apiClient.get('/admin/access-control/templates'),
      ]);
      const nextCatalog = catalogResponse.data || { workspaces: [], permissions: [], assignmentTargetRoles: [] };
      const nextAccounts = accountsResponse.data || [];
      setCatalog(nextCatalog);
      setAccounts(nextAccounts);
      setTemplates(templatesResponse.data || []);
      setSelectedId((current) => nextAccounts.some((item) => String(item._id) === String(current)) ? current : String(nextAccounts[0]?._id || ''));
    } catch (requestError) {
      setError(requestError?.message || 'Access-control data could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { setDraft(accessDraft(selectedAccount)); }, [selectedAccount]);

  const updateActiveDraft = (updater) => {
    if (templateEditor) setTemplateEditor((current) => current ? updater(current) : current);
    else setDraft((current) => ({ ...updater(current), templateId: '' }));
  };

  const toggleWorkspace = (workspaceId, checked) => {
    updateActiveDraft((current) => ({
      ...current,
      workspaceIds: checked ? [...new Set([...current.workspaceIds, workspaceId])] : current.workspaceIds.filter((id) => id !== workspaceId),
      permissionIds: checked ? current.permissionIds : current.permissionIds.filter((id) => catalog.permissions.find((item) => item.id === id)?.workspaceId !== workspaceId),
    }));
  };

  const togglePermission = (permissionId, checked) => {
    updateActiveDraft((current) => ({
      ...current,
      permissionIds: checked ? [...new Set([...current.permissionIds, permissionId])] : current.permissionIds.filter((id) => id !== permissionId),
    }));
  };

  const save = async () => {
    if (!selectedAccount || templateEditor) return;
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

  const saveTemplate = async () => {
    if (!templateEditor) return;
    setTemplateSaving(true);
    try {
      const payload = {
        name: templateEditor.name,
        targetRoles: templateEditor.targetRoles,
        workspaceIds: templateEditor.workspaceIds,
        permissionIds: templateEditor.permissionIds,
      };
      const response = templateEditor._id
        ? await apiClient.put(`/admin/access-control/templates/${encodeURIComponent(templateEditor._id)}`, payload)
        : await apiClient.post('/admin/access-control/templates', payload);
      const saved = response.data;
      setTemplates((current) => [...current.filter((item) => String(item._id) !== String(saved._id)), saved].sort((a, b) => a.name.localeCompare(b.name)));
      setTemplateEditor(null);
      dispatch(showToast({ type: 'success', message: `Role template ${templateEditor._id ? 'updated' : 'created'}.` }));
    } catch (requestError) {
      dispatch(showToast({ type: 'error', message: requestError?.message || 'Role template could not be saved.' }));
    } finally {
      setTemplateSaving(false);
    }
  };

  const deleteTemplate = async (template) => {
    try {
      await apiClient.delete(`/admin/access-control/templates/${encodeURIComponent(template._id)}`);
      setTemplates((current) => current.filter((item) => String(item._id) !== String(template._id)));
      setConfirmDeleteTemplateId('');
      dispatch(showToast({ type: 'success', message: `Deleted “${template.name}”. Existing account permissions remain unchanged.` }));
    } catch (requestError) {
      dispatch(showToast({ type: 'error', message: requestError?.message || 'Role template could not be deleted.' }));
    }
  };

  const applyTemplate = (template) => {
    if (!selectedAccount || !template.targetRoles.includes(selectedAccount.role)) {
      dispatch(showToast({ type: 'error', message: 'This template is not enabled for the selected account role.' }));
      return;
    }
    setDraft({
      workspaceIds: [...template.workspaceIds],
      permissionIds: [...template.permissionIds],
      assignmentTitle: template.name,
      templateId: template._id,
    });
    dispatch(showToast({ type: 'success', message: `Loaded “${template.name}” for ${selectedAccount.fullName}. Save the assignment to apply it.` }));
  };

  const startNewTemplate = () => setTemplateEditor({
    ...templateDraft(),
    targetRoles: selectedAccount ? [selectedAccount.role] : [],
    workspaceIds: [...draft.workspaceIds],
    permissionIds: [...draft.permissionIds],
  });

  const toggleTemplateRole = (role, checked) => setTemplateEditor((current) => current ? ({
    ...current,
    targetRoles: checked ? [...new Set([...current.targetRoles, role])] : current.targetRoles.filter((item) => item !== role),
  }) : current);

  return <section className="sacred-manuscript-card space-y-5 rounded-2xl p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-sacred text-2xl font-bold text-maroon-900">Admin workspaces & permissions</h2>
        <p className="mt-1 max-w-3xl text-sm text-earth-700">Choose explicit workspaces and actions for each staff account, or save reusable role templates. API permissions remain enforced per account; Master Admin-only actions remain reserved for Master Admin.</p>
        <p className="mt-2 break-all text-xs text-earth-600"><strong>Master Admin ID:</strong> {currentMasterAdminId || 'Not available'}</p>
      </div>
      <button type="button" onClick={load} disabled={loading || saving || templateSaving} className="rounded-lg border border-gold-500/40 px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">Refresh accounts</button>
    </div>

    {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}
    {!loading && <section className="rounded-xl border border-gold-500/25 bg-ivory-100 p-4" aria-labelledby="admin-role-templates-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id="admin-role-templates-heading" className="font-semibold text-maroon-900">Reusable role templates</h3>
          <p className="mt-1 text-xs text-earth-700">Templates store a validated permission set for selected account roles. Applying one only fills the draft; save the individual assignment to make it active.</p>
        </div>
        {!templateEditor && <button type="button" onClick={startNewTemplate} disabled={!catalog.workspaces.length} className="rounded-lg border border-maroon-800/30 px-3 py-2 text-xs font-semibold text-maroon-900 disabled:opacity-50">Create from current permissions</button>}
      </div>
      {templates.length ? <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {templates.map((template) => <li key={template._id} className="min-w-0 rounded-lg border border-gold-500/20 bg-white p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold text-maroon-900">{template.name}</p>
              <p className="mt-1 text-[11px] text-earth-600">Roles: {template.targetRoles.join(', ')} · {template.workspaceIds.length} workspaces · {template.permissionIds.length} permissions</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => applyTemplate(template)} disabled={!selectedAccount || !template.targetRoles.includes(selectedAccount.role)} className="rounded-md bg-maroon-800 px-2.5 py-1.5 text-[11px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Use for selected account</button>
              <button type="button" onClick={() => setTemplateEditor(templateDraft(template))} className="rounded-md border border-gold-500/40 px-2.5 py-1.5 text-[11px] font-semibold text-earth-800">Edit</button>
              {confirmDeleteTemplateId === template._id
                ? <><button type="button" onClick={() => deleteTemplate(template)} className="rounded-md border border-red-300 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-800">Confirm delete</button><button type="button" onClick={() => setConfirmDeleteTemplateId('')} className="rounded-md border border-earth-300 px-2.5 py-1.5 text-[11px] font-semibold text-earth-700">Keep</button></>
                : <button type="button" onClick={() => setConfirmDeleteTemplateId(template._id)} className="rounded-md border border-red-300 px-2.5 py-1.5 text-[11px] font-semibold text-red-800">Delete</button>}
            </div>
          </div>
        </li>)}
      </ul> : <p className="mt-3 rounded-lg border border-dashed border-gold-500/35 bg-white/70 p-3 text-xs text-earth-600">No role templates have been saved yet.</p>}
      {templateEditor && <div className="mt-4 space-y-3 border-t border-gold-500/20 pt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-maroon-900">{templateEditor._id ? 'Edit role template' : 'Create role template'}</h4>
            <p className="mt-1 text-xs text-earth-600">Use the permission grid below to configure this template. Each selected role must be allowed to receive every permission.</p>
          </div>
          <button type="button" onClick={() => setTemplateEditor(null)} className="rounded-md border border-earth-300 px-2.5 py-1.5 text-xs font-semibold text-earth-700">Cancel editing</button>
        </div>
        <label className="block max-w-xl text-sm font-semibold text-earth-800">Template name
          <input value={templateEditor.name} onChange={(event) => setTemplateEditor((current) => ({ ...current, name: event.target.value }))} maxLength={80} minLength={3} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2" placeholder="e.g. Astrology news reviewer" />
        </label>
        <fieldset className="flex flex-wrap gap-3" aria-label="Eligible account roles">
          {catalog.assignmentTargetRoles.map((role) => <label key={role} className="inline-flex items-center gap-2 rounded-lg border border-gold-500/25 bg-white px-3 py-2 text-xs text-earth-800">
            <input type="checkbox" checked={templateEditor.targetRoles.includes(role)} onChange={(event) => toggleTemplateRole(role, event.target.checked)} className="accent-maroon-800" />{role}
          </label>)}
        </fieldset>
        <button type="button" onClick={saveTemplate} disabled={templateSaving || !templateEditor.name.trim() || !templateEditor.targetRoles.length || !templateEditor.permissionIds.length} className="rounded-lg bg-maroon-800 px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{templateSaving ? 'Saving template…' : templateEditor._id ? 'Save template changes' : 'Save role template'}</button>
      </div>}
    </section>}

    {loading ? <p className="text-sm text-earth-600">Loading admin accounts and assignment options…</p> : <>
      {accounts.length ? <>
        <label className="block max-w-2xl text-sm font-semibold text-earth-800">Eligible staff account
          <select value={selectedId} onChange={(event) => { setSelectedId(event.target.value); setDraft(emptyDraft); }} className="mt-1 w-full rounded-lg border border-gold-500/40 bg-white px-3 py-2">
            {accounts.map((account) => <option key={account._id} value={account._id}>{account.fullName} · {account.role} · {account.email} {account.isActive ? '' : '· Suspended'}</option>)}
          </select>
        </label>
        {selectedAccount && <div className="rounded-lg border border-gold-500/25 bg-ivory-100 p-3 text-xs text-earth-700">
          <p><strong>Account:</strong> {selectedAccount.fullName} · {selectedAccount.role} <span className="break-all">({selectedAccount._id})</span></p>
          {selectedAccount.adminAccess ? <p className="mt-1">Saved assignment{selectedAccount.adminAccess.assignmentTitle ? ` · ${selectedAccount.adminAccess.assignmentTitle}` : ''}{selectedAccount.adminAccess.updatedAt ? ` · updated ${new Date(selectedAccount.adminAccess.updatedAt).toLocaleString()}` : ''}{selectedAccount.adminAccess.assignedBy ? ` · assigned by ${selectedAccount.adminAccess.assignedBy}` : ''}.</p> : <p className="mt-1">No personal assignment is stored; mapped admin workspaces are denied until a Master Admin saves explicit permissions.</p>}
        </div>}
      </> : <p className="rounded-lg bg-ivory-100 p-4 text-sm text-earth-700">No eligible staff accounts are available. Assign an admin, content editor, Vedic scholar, or astrologer role to a real account first. You can still create a template from the permission grid.</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {permissionsByWorkspace.map((workspace) => {
          const workspaceEnabled = activeDraft.workspaceIds.includes(workspace.id);
          return <fieldset key={workspace.id} className="min-w-0 rounded-xl border border-gold-500/30 bg-white/70 p-4" disabled={!selectedAccount && !templateEditor}>
            <legend className="max-w-full px-1 text-sm font-bold text-maroon-900">{workspace.label}</legend>
            <label className="flex items-start gap-2 text-xs font-semibold text-earth-800">
              <input type="checkbox" checked={workspaceEnabled} onChange={(event) => toggleWorkspace(workspace.id, event.target.checked)} className="mt-0.5 accent-maroon-800" />Enable this workspace
            </label>
            <div className="mt-3 space-y-2 border-t border-gold-500/15 pt-3">
              {workspace.permissions.map((item) => <label key={item.id} className={`flex items-start gap-2 text-xs ${workspaceEnabled ? 'text-earth-800' : 'text-earth-400'}`}>
                <input type="checkbox" disabled={!workspaceEnabled} checked={activeDraft.permissionIds.includes(item.id)} onChange={(event) => togglePermission(item.id, event.target.checked)} className="mt-0.5 accent-maroon-800" />
                <span>{item.label}<span className="mt-0.5 block break-all font-mono text-[10px] text-earth-500">{item.id}</span></span>
              </label>)}
              {!workspace.permissions.length && <p className="text-xs text-earth-500">No assignable actions.</p>}
            </div>
          </fieldset>;
        })}
      </div>
      {!templateEditor && selectedAccount && <div className="flex flex-wrap items-end justify-between gap-3 border-t border-gold-500/20 pt-4">
        <div className="flex-1 basis-64">
          <label className="block text-xs font-semibold text-earth-700">Assignment title (optional)
            <input value={draft.assignmentTitle} onChange={(event) => setDraft((current) => ({ ...current, assignmentTitle: event.target.value }))} maxLength={80} className="mt-1 w-full max-w-xl rounded-lg border border-gold-500/40 bg-white px-3 py-2 text-sm" placeholder="e.g. Astrology editor" />
          </label>
          <p className="mt-2 text-xs text-earth-600">Selected: {draft.workspaceIds.length} workspaces · {assignedPermissionCount} permissions{draft.templateId ? ' · template selected' : ''}</p>
        </div>
        <button type="button" onClick={save} disabled={!selectedAccount || saving || loading} className="rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-maroon-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : 'Save assignment'}</button>
      </div>}
      {templateEditor && <p className="text-xs text-earth-600">Editing template permissions: {templateEditor.workspaceIds.length} workspaces · {templateEditor.permissionIds.length} permissions</p>}
    </>}
  </section>;
}
