import { useCallback, useEffect, useState } from 'react';
import type { EngineeringTask, TestRun } from '../../shared/types/domain.ts';
import { apiClient } from '../api/client.ts';
import {
  EmptyState,
  ErrorBanner,
  formatShortDate,
  PageHeader,
  SkeletonRows,
  StatusText,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';

export function ExecutionHistoryPage() {
  const { activeWorkspaceId } = useAppData();
  const { navigate } = useRouter();
  const [tasks, setTasks] = useState<EngineeringTask[]>([]);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [modeFilter, setModeFilter] = useState<'ALL' | 'DEMO' | 'REAL'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [taskList, runList] = await Promise.all([
        apiClient.listTasks({ workspaceId: activeWorkspaceId }),
        apiClient.listExecutionHistory({ workspaceId: activeWorkspaceId }),
      ]);
      setTasks(taskList);
      setRuns(runList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load execution history.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredTasks =
    modeFilter === 'ALL' ? tasks : tasks.filter((t) => t.executionMode === modeFilter);
  const filteredRuns =
    modeFilter === 'ALL' ? runs : runs.filter((r) => r.executionMode === modeFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Execution History &amp; Checkpoints"
        description="Audit historical task checkpoints, bounded debug loops, and command verification runs separated strictly by DEMO vs. REAL execution provenance."
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'DEMO', 'REAL'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setModeFilter(mode)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              modeFilter === mode
                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950'
                : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {mode === 'ALL' ? 'All Modes' : `${mode} Mode`}
          </button>
        ))}
      </div>

      <Surface className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Task Orchestration Checkpoints ({filteredTasks.length})
        </div>
        {loading ? (
          <SkeletonRows rows={4} />
        ) : filteredTasks.length === 0 ? (
          <EmptyState
            title="No task runs match this mode"
            description={
              modeFilter === 'REAL'
                ? 'No REAL sandbox runs exist in AI Studio preview because external providers and host shell sandboxes are disabled.'
                : 'No tasks found in this workspace.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Task</th>
                  <th className="py-3 px-4 font-medium">State</th>
                  <th className="py-3 px-4 font-medium">Transitions</th>
                  <th className="py-3 px-4 font-medium">Debug Cycles</th>
                  <th className="py-3 px-4 font-medium">Mode</th>
                  <th className="py-3 px-5 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTasks.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => navigate(`/tasks/${t.id}`)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/60"
                  >
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {t.title}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusText status={t.status} />
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {t.checkpoint.transitionCount}/25
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {t.checkpoint.debugCycles}/2
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-700 dark:text-amber-400">
                      {t.executionMode}
                    </td>
                    <td className="py-3 px-5 font-mono text-slate-500 whitespace-nowrap">
                      {formatShortDate(t.checkpoint.updatedAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      <Surface className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Command Verification History ({filteredRuns.length})
        </div>
        {loading ? (
          <SkeletonRows rows={3} />
        ) : filteredRuns.length === 0 ? (
          <EmptyState
            title="No verification runs recorded for this mode"
            description="Run tests or lint commands from Test Results or advance a task through TESTING."
          />
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredRuns.map((r) => (
              <div
                key={r.id}
                className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="font-mono text-slate-900 dark:text-slate-100">
                  {r.commandType}: {r.command} {r.args.join(' ')}
                </div>
                <div className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {r.policyVerdict} · exit {r.exitCode ?? 'N/A'} · {r.durationMs}ms ·{' '}
                  {r.executionMode} · {formatShortDate(r.completedAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>
    </div>
  );
}
