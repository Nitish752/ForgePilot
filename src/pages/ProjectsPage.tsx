import { useState, type FormEvent } from 'react';
import { Archive, ArrowRight, Plus, RotateCcw } from 'lucide-react';
import { apiClient, ApiClientError } from '../api/client.ts';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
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

export function ProjectsPage() {
  const { activeWorkspace, activeWorkspaceId, projects, tasks, loading, error, refreshAll } =
    useAppData();
  const { navigate } = useRouter();

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [maxDebugCycles, setMaxDebugCycles] = useState(2);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId) {
      setFormError('Select or create a workspace before creating a project.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      await apiClient.createProject({
        workspaceId: activeWorkspaceId,
        name,
        description,
        settings: {
          defaultBranch,
          maxDebugCycles,
          maxTransitionsPerRun: 25,
        },
      });
      setName('');
      setDescription('');
      setDefaultBranch('main');
      setMaxDebugCycles(2);
      setCreateOpen(false);
      await refreshAll();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.details?.[0]?.message ?? err.message
          : 'Failed to create project.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleArchive = async (id: string, currentStatus: 'ACTIVE' | 'ARCHIVED') => {
    setActionError(null);
    try {
      await apiClient.updateProject(id, {
        status: currentStatus === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
      });
      await refreshAll();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Failed to update project status.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description={
          activeWorkspace
            ? `Engineering projects inside ${activeWorkspace.name}. Repository onboarding unlocks in Phase 3.`
            : 'Select a workspace to manage engineering projects.'
        }
        actions={
          <Button
            size="sm"
            onClick={() => setCreateOpen(true)}
            disabled={!activeWorkspaceId}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Project
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => void refreshAll()} /> : null}
      {actionError ? <ErrorBanner message={actionError} /> : null}

      <Surface className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={3} />
        ) : projects.length === 0 ? (
          <EmptyState
            title="No projects in this workspace"
            description="Create a project to configure workflow ceilings and track scoped engineering tasks."
            action={
              <Button
                size="sm"
                onClick={() => setCreateOpen(true)}
                disabled={!activeWorkspaceId}
              >
                Create Project
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Project</th>
                  <th className="py-3 px-4">Orchestrator Guardrails</th>
                  <th className="py-3 px-4 text-right">Tasks</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Updated</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {projects.map((proj) => {
                  const taskCount = tasks.filter((t) => t.projectId === proj.id).length;
                  return (
                    <tr
                      key={proj.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/35 transition-colors"
                    >
                      <td className="py-3.5 px-5 align-top">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {proj.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-md">
                          {proj.description || 'No description provided.'}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-1">
                          {proj.id} · branch {proj.settings.defaultBranch}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums space-y-1">
                        <div>maxDebugCycles: {proj.settings.maxDebugCycles}</div>
                        <div>maxTransitions: {proj.settings.maxTransitionsPerRun}</div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {taskCount}
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs font-medium">
                        <span
                          className={
                            proj.status === 'ACTIVE'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-500'
                          }
                        >
                          {proj.status === 'ACTIVE' ? 'Active' : 'Archived'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatShortDate(proj.updatedAt)}
                      </td>
                      <td className="py-3.5 px-5 align-top text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate('/tasks')}
                          >
                            Tasks
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => void handleToggleArchive(proj.id, proj.status)}
                          >
                            {proj.status === 'ACTIVE' ? (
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
        title="Create Project"
        description="Projects group engineering tasks, future repository snapshots, and workflow transition limits."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <div className="space-y-1.5">
            <label
              htmlFor="proj-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Project Name
            </label>
            <input
              id="proj-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Payments Reconciliation Service"
              className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="proj-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope and technical stack summary."
              className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="proj-branch"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Default Branch
              </label>
              <input
                id="proj-branch"
                type="text"
                required
                value={defaultBranch}
                onChange={(e) => setDefaultBranch(e.target.value)}
                className="w-full h-10 px-3 rounded-lg text-sm font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="proj-debug"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Max Debug Cycles (1–3)
              </label>
              <input
                id="proj-debug"
                type="number"
                min={1}
                max={3}
                value={maxDebugCycles}
                onChange={(e) => setMaxDebugCycles(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-lg text-sm font-mono tabular-nums bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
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
              {submitting ? 'Creating...' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
