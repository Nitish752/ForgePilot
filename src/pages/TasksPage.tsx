import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import type { RiskLevel, TaskType } from '../../shared/types/domain.ts';
import { TASK_TYPE_LABELS } from '../../shared/constants/navigation.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import {
  Button,
  EmptyState,
  ErrorBanner,
  Modal,
  PageHeader,
  RiskText,
  SkeletonRows,
  StatusText,
  Surface,
  formatShortDate,
} from '../components/ui/Primitives.tsx';

export function TasksPage() {
  const { activeWorkspaceId, projects, tasks, loading, error, refreshAll } =
    useAppData();
  const { navigate } = useRouter();

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [riskFilter, setRiskFilter] = useState<'ALL' | RiskLevel>('ALL');

  const [createOpen, setCreateOpen] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('FEATURE');
  const [scope, setScope] = useState('');
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('MEDIUM');
  const [requirementsText, setRequirementsText] = useState('');
  const [criteriaText, setCriteriaText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const projectNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of projects) map.set(p.id, p.name);
    return map;
  }, [projects]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (projectFilter !== 'ALL' && task.projectId !== projectFilter) return false;
      if (riskFilter !== 'ALL' && task.riskLevel !== riskFilter) return false;
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !task.description.toLowerCase().includes(q) &&
        !task.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, search, projectFilter, riskFilter]);

  const openCreateModal = () => {
    setFormError(null);
    setProjectId(projects[0]?.id ?? '');
    setCreateOpen(true);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId || !projectId) {
      setFormError('Select a project before creating a task.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const requirements = requirementsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const acceptanceCriteria = criteriaText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const created = await apiClient.createTask({
        workspaceId: activeWorkspaceId,
        projectId,
        title,
        description,
        taskType,
        scope: scope.trim() || 'General project scope',
        riskLevel,
        requirements,
        acceptanceCriteria,
      });

      setTitle('');
      setDescription('');
      setScope('');
      setRequirementsText('');
      setCriteriaText('');
      setCreateOpen(false);
      await refreshAll();
      navigate(`/tasks/${encodeURIComponent(created.id)}`);
    } catch (err) {
      setFormError(
        err instanceof ApiClientError
          ? err.details?.[0]?.message ?? err.message
          : 'Failed to create engineering task.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Engineering Tasks"
        description="Define structured requirements, risk classifications, acceptance criteria, and cycle-checked task dependencies."
        actions={
          <Button
            size="sm"
            onClick={openCreateModal}
            disabled={projects.length === 0}
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            New Task
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => void refreshAll()} /> : null}

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, ID, or description..."
            aria-label="Search engineering tasks"
            className="w-full h-10 pl-9 pr-3 rounded-lg text-sm bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
            className="h-10 px-3 rounded-lg text-xs font-medium bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            <option value="ALL">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <div
            className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            role="group"
            aria-label="Filter by risk level"
          >
            {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setRiskFilter(level)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  riskFilter === level
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {level === 'ALL' ? 'All Risk' : level[0] + level.slice(1).toLowerCase()}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tasks Table */}
      <Surface className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            title="No matching engineering tasks"
            description={
              tasks.length === 0
                ? 'Create your first engineering task to populate this workspace.'
                : 'Adjust your search query or risk/project filters to view matching tasks.'
            }
            action={
              tasks.length === 0 && projects.length > 0 ? (
                <Button size="sm" onClick={openCreateModal}>
                  Create Task
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    setProjectFilter('ALL');
                    setRiskFilter('ALL');
                  }}
                >
                  Clear Filters
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5">Task</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Risk</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Deps</th>
                  <th className="py-3 px-5 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredTasks.map((task) => (
                  <tr
                    key={task.id}
                    onClick={() => navigate(`/tasks/${encodeURIComponent(task.id)}`)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5 align-top">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono">{task.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{TASK_TYPE_LABELS[task.taskType] ?? task.taskType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{task.executionMode === 'DEMO' ? 'Demo' : 'Real'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs text-slate-600 dark:text-slate-300">
                      {projectNameMap.get(task.projectId) ?? task.projectId}
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs whitespace-nowrap">
                      <RiskText level={task.riskLevel} />
                    </td>
                    <td className="py-3.5 px-4 align-top text-xs whitespace-nowrap">
                      <StatusText status={task.status} />
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                      {task.dependencyIds.length}
                    </td>
                    <td className="py-3.5 px-5 align-top text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatShortDate(task.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      <Modal
        open={createOpen}
        title="Create Engineering Task"
        description="Define measurable requirements and acceptance criteria before orchestration phases."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          {formError ? <ErrorBanner message={formError} /> : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="task-project"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Project
              </label>
              <select
                id="task-project"
                required
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-type"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Task Type
              </label>
              <select
                id="task-type"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as TaskType)}
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {Object.entries(TASK_TYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-title"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Title
            </label>
            <input
              id="task-title"
              type="text"
              required
              minLength={3}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Harden archive entry path normalization"
              className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-desc"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="task-desc"
              rows={3}
              required
              minLength={5}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the engineering objective, constraints, and expected behavior."
              className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="task-scope"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Scope
              </label>
              <input
                id="task-scope"
                type="text"
                maxLength={300}
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                placeholder="server/services/*"
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="task-risk"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Risk Classification
              </label>
              <select
                id="task-risk"
                value={riskLevel}
                onChange={(e) => setRiskLevel(e.target.value as RiskLevel)}
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-reqs"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Requirements (one per line)
            </label>
            <textarea
              id="task-reqs"
              rows={2}
              value={requirementsText}
              onChange={(e) => setRequirementsText(e.target.value)}
              placeholder="Validate all payloads with Zod&#10;Return 400 on invalid inputs"
              className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="task-criteria"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Acceptance Criteria (one per line)
            </label>
            <textarea
              id="task-criteria"
              rows={2}
              value={criteriaText}
              onChange={(e) => setCriteriaText(e.target.value)}
              placeholder="All unit tests pass with 0 regressions"
              className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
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
              {submitting ? 'Creating...' : 'Create Task'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
