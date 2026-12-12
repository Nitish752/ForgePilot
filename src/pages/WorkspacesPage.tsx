import { useState, type FormEvent } from 'react';
import { Archive, Check, Plus, RotateCcw } from 'lucide-react';
import { apiClient, ApiClientError } from '../api/client.ts';
import { useAppData } from '../context/AppDataContext.tsx';
import {
  Button,
  EmptyState,
  ErrorBanner,
  Modal,
  PageHeader,
  SkeletonRows,
  Surface,
  formatShortDate,
} from '../components/ui/Primitives.tsx';

export function WorkspacesPage() {
  const {
    workspaces,
    activeWorkspaceId,
    setActiveWorkspaceId,
    loading,
    error,
    refreshAll,
  } = useAppData();

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [requirePlanApproval, setRequirePlanApproval] = useState(true);
  const [requirePatchApproval, setRequirePatchApproval] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const created = await apiClient.createWorkspace({
        name,
        description,
        defaultPolicy: {
          requirePlanApproval,
          requirePatchApproval,
          allowNetworkTools: false,
          allowDestructiveTools: false,
        },
      });
      setName('');
      setDescription('');
      setCreateOpen(false);
      await refreshAll();
      setActiveWorkspaceId(created.id);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.details?.[0]?.message ?? err.message
          : 'Failed to create workspace.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleArchive = async (id: string, currentStatus: 'ACTIVE' | 'ARCHIVED') => {
    setActionError(null);
    try {
      await apiClient.updateWorkspace(id, {
        status: currentStatus === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
      });
      await refreshAll();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to update workspace status.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workspaces"
        description="Manage top-level engineering tenant boundaries and default approval policies."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Workspace
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => void refreshAll()} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <Surface className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={3} />
        ) : workspaces.length === 0 ? (
          <EmptyState
            title="No workspaces found"
            description="Create a workspace to organize your projects, tasks, and permission policies."
            action={
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                Create Workspace
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Workspace</th>
                  <th className="py-3 px-4">Default Policy</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Updated</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {workspaces.map((ws) => {
                  const isActive = ws.id === activeWorkspaceId;
                  return (
                    <tr
                      key={ws.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 px-5 align-top">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {ws.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
                          {ws.description || 'No description provided.'}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-1">
                          {ws.id} · {ws.executionMode}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600 dark:text-slate-300 space-y-1">
                        <div>
                          Plan approval:{' '}
                          <span className="font-medium">
                            {ws.defaultPolicy.requirePlanApproval ? 'Required' : 'Optional'}
                          </span>
                        </div>
                        <div>
                          Patch approval:{' '}
                          <span className="font-medium">
                            {ws.defaultPolicy.requirePatchApproval ? 'Required' : 'Optional'}
                          </span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Network: {ws.defaultPolicy.allowNetworkTools ? 'Allowed' : 'Denied'} · Destructive:{' '}
                          {ws.defaultPolicy.allowDestructiveTools ? 'Allowed' : 'Denied'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs font-medium">
                        <span
                          className={
                            ws.status === 'ACTIVE'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-500'
                          }
                        >
                          {ws.status === 'ACTIVE' ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatShortDate(ws.updatedAt)}
                      </td>
                      <td className="py-3.5 px-5 align-top text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant={isActive ? 'secondary' : 'ghost'}
                            size="sm"
                            onClick={() => setActiveWorkspaceId(ws.id)}
                            disabled={isActive}
                          >
                            {isActive ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Selected
                              </>
                            ) : (
                              'Select'
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleToggleArchive(ws.id, ws.status)}
                          >
                            {ws.status === 'ACTIVE' ? (
                              <>
                                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                                Archive
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                Restore
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      <Modal
        open={createOpen}
        title="Create Workspace"
        description="Workspaces isolate projects, tasks, and approval policies. Phase 1 workspaces are stored in ephemeral preview memory."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <div className="space-y-1.5">
            <label
              htmlFor="ws-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Workspace Name
            </label>
            <input
              id="ws-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Core Platform Engineering"
              className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ws-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="ws-desc"
              rows={3}
              maxLength={400}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Purpose and governance boundaries for this workspace."
              className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={requirePlanApproval}
                onChange={(e) => setRequirePlanApproval(e.target.checked)}
                className="rounded border-slate-400 text-sky-600 focus:ring-sky-500"
              />
              Require human approval before implementation starts
            </label>
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={requirePatchApproval}
                onChange={(e) => setRequirePatchApproval(e.target.checked)}
                className="rounded border-slate-400 text-sky-600 focus:ring-sky-500"
              />
              Require human approval before applying proposed patches
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Workspace'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
