import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Link2 } from 'lucide-react';
import type {
  EngineeringTask,
  TaskDependency,
  TaskStatus,
} from '../../shared/types/domain.ts';
import {
  TASK_STATUS_LABELS,
  TASK_TYPE_LABELS,
} from '../../shared/constants/navigation.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import {
  Button,
  ErrorBanner,
  RiskText,
  SkeletonRows,
  StatusText,
  Surface,
  formatShortDate,
} from '../components/ui/Primitives.tsx';

export function TaskDetailsPage({ taskId }: { taskId: string }) {
  const { navigate } = useRouter();
  const { tasks: workspaceTasks, refreshAll } = useAppData();

  const [task, setTask] = useState<EngineeringTask | null>(null);
  const [dependencies, setDependencies] = useState<TaskDependency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<TaskStatus>('RECEIVED');
  const [statusNote, setStatusNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const [depTargetId, setDepTargetId] = useState('');
  const [depError, setDepError] = useState<string | null>(null);
  const [addingDep, setAddingDep] = useState(false);

  const loadTask = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getTask(taskId);
      setTask(data.task);
      setDependencies(data.dependencies);
      setNextStatus(data.task.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load task details.');
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    void loadTask();
  }, [loadTask]);

  const handleStatusUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!task) return;
    setSavingStatus(true);
    setError(null);
    try {
      const updated = await apiClient.updateTask(task.id, {
        status: nextStatus,
        note: statusNote.trim() || undefined,
      });
      setTask(updated);
      setStatusNote('');
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task.');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleAddDependency = async (e: FormEvent) => {
    e.preventDefault();
    if (!task || !depTargetId) return;
    setAddingDep(true);
    setDepError(null);
    try {
      await apiClient.addTaskDependency(task.id, {
        dependsOnTaskId: depTargetId,
        relation: 'BLOCKS',
      });
      setDepTargetId('');
      await loadTask();
      await refreshAll();
    } catch (err) {
      setDepError(
        err instanceof ApiClientError ? err.message : 'Failed to add dependency.',
      );
    } finally {
      setAddingDep(false);
    }
  };

  if (loading) {
    return (
      <Surface className="overflow-hidden">
        <SkeletonRows rows={6} />
      </Surface>
    );
  }

  if (error && !task) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/tasks')}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Tasks
        </Button>
        <ErrorBanner message={error} onRetry={() => void loadTask()} />
      </div>
    );
  }

  if (!task) return null;

  const sameProjectCandidates = workspaceTasks.filter(
    (t) =>
      t.projectId === task.projectId &&
      t.id !== task.id &&
      !task.dependencyIds.includes(t.id),
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/tasks')}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Tasks
        </Button>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {task.id} · {task.executionMode === 'DEMO' ? 'Demo Record' : 'Real'}
        </span>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      <div className="pb-6 border-b border-slate-200 dark:border-slate-800 space-y-2">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {task.title}
        </h1>
        <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-2">
          <span>{TASK_TYPE_LABELS[task.taskType] ?? task.taskType}</span>
          <span aria-hidden="true">·</span>
          <RiskText level={task.riskLevel} />
          <span aria-hidden="true">·</span>
          <StatusText status={task.status} />
          <span aria-hidden="true">·</span>
          <span>Approval: {task.approvalState}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Updated {formatShortDate(task.updatedAt)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <Surface className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Specification & Scope
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {task.description}
            </p>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Scope:{' '}
              <span className="font-mono text-slate-800 dark:text-slate-200">
                {task.scope}
              </span>
            </div>
          </Surface>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Surface className="p-6 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Requirements
              </h2>
              {task.requirements.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No explicit requirements recorded.
                </p>
              ) : (
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {task.requirements.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </Surface>

            <Surface className="p-6 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Acceptance Criteria
              </h2>
              {task.acceptanceCriteria.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No acceptance criteria recorded.
                </p>
              ) : (
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                  {task.acceptanceCriteria.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </Surface>
          </div>

          <Surface className="p-6 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Task History
            </h2>
            <ol className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {task.history.map((entry) => (
                <li
                  key={entry.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {entry.action}
                      {entry.toStatus ? ` → ${entry.toStatus}` : ''}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {entry.note}
                    </div>
                  </div>
                  <div className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
                    {formatShortDate(entry.timestamp)}
                  </div>
                </li>
              ))}
            </ol>
          </Surface>
        </div>

        {/* Right Control Column */}
        <div className="space-y-6">
          <Surface className="p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Update Status
            </h2>
            <form onSubmit={(e) => void handleStatusUpdate(e)} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="detail-status"
                  className="block text-xs text-slate-500 dark:text-slate-400"
                >
                  Workflow State
                </label>
                <select
                  id="detail-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as TaskStatus)}
                  className="w-full h-9 px-2.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {Object.entries(TASK_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="detail-note"
                  className="block text-xs text-slate-500 dark:text-slate-400"
                >
                  Audit Note (optional)
                </label>
                <input
                  id="detail-note"
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Reason for manual status update"
                  className="w-full h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <Button
                type="submit"
                size="sm"
                className="w-full"
                disabled={savingStatus}
              >
                {savingStatus ? 'Saving...' : 'Save Status Update'}
              </Button>
            </form>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Automated multi-agent state-machine transitions unlock in Phase 4.
            </p>
          </Surface>

          <Surface className="p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                DAG Dependencies
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Server rejects circular dependencies (HTTP 422).
              </p>
            </div>

            {depError ? <ErrorBanner message={depError} /> : null}

            {dependencies.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No dependencies linked to this task.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {dependencies.map((dep) => {
                  const isOutbound = dep.taskId === task.id;
                  const linkedId = isOutbound ? dep.dependsOnTaskId : dep.taskId;
                  return (
                    <li
                      key={dep.id}
                      className="py-2 flex items-center justify-between gap-2"
                    >
                      <span className="text-slate-600 dark:text-slate-400">
                        {isOutbound ? 'Depends on' : 'Blocks'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          navigate(`/tasks/${encodeURIComponent(linkedId)}`)
                        }
                        className="font-mono text-sky-600 dark:text-sky-400 hover:underline"
                      >
                        {linkedId}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <form
              onSubmit={(e) => void handleAddDependency(e)}
              className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800"
            >
              <label
                htmlFor="dep-select"
                className="block text-xs text-slate-500 dark:text-slate-400"
              >
                Add Blocking Dependency
              </label>
              <select
                id="dep-select"
                value={depTargetId}
                onChange={(e) => setDepTargetId(e.target.value)}
                disabled={sameProjectCandidates.length === 0}
                className="w-full h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">
                  {sameProjectCandidates.length === 0
                    ? 'No eligible tasks in project'
                    : 'Select task...'}
                </option>
                {sameProjectCandidates.map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    {cand.id} — {cand.title}
                  </option>
                ))}
              </select>
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={!depTargetId || addingDep}
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                {addingDep ? 'Validating DAG...' : 'Link Dependency'}
              </Button>
            </form>
          </Surface>
        </div>
      </div>
    </div>
  );
}
