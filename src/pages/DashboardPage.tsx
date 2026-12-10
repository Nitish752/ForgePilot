import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Plus, RefreshCw } from 'lucide-react';
import type { DashboardSummary } from '../../shared/types/domain.ts';
import { TASK_TYPE_LABELS } from '../../shared/constants/navigation.ts';
import { apiClient } from '../api/client.ts';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import {
  Button,
  EmptyState,
  ErrorBanner,
  PageHeader,
  RiskText,
  SkeletonRows,
  StatusText,
  Surface,
  formatShortDate,
} from '../components/ui/Primitives.tsx';

export function DashboardPage() {
  const { activeWorkspaceId, activeWorkspace } = useAppData();
  const { navigate } = useRouter();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getDashboard(activeWorkspaceId || undefined);
      setSummary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description={
          activeWorkspace
            ? `Operational overview for ${activeWorkspace.name}. Metrics reflect live records in the active preview store.`
            : 'Operational overview for your active ForgePilot workspace.'
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void loadSummary()}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" onClick={() => navigate('/tasks')}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New Task
            </Button>
          </>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={() => void loadSummary()} /> : null}

      {/* Summary Metric Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Indexed Repositories
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {loading ? '—' : summary?.repositoryCount ?? 0}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {loading ? '—' : `${summary?.activeProjectCount ?? 0} active projects`}
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Total Tasks
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {loading ? '—' : summary?.totalTaskCount ?? 0}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {loading ? '—' : `${summary?.workspaceCount ?? 0} active workspaces`}
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Pending Approvals
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {loading ? '—' : summary?.pendingApprovalCount ?? 0}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Human-in-the-loop gates
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Open Security Findings
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-red-700 dark:text-red-400">
            {loading ? '—' : summary?.openSecurityFindings ?? 0}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Policy, secret &amp; injection checks
          </div>
        </Surface>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Surface className="lg:col-span-2 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Recent Engineering Tasks
            </h2>
            <Button variant="ghost" size="sm" onClick={() => navigate('/tasks')}>
              View all
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
          </div>

          {loading ? (
            <SkeletonRows rows={4} />
          ) : !summary || summary.recentTasks.length === 0 ? (
            <EmptyState
              title="No engineering tasks yet"
              description="Create your first engineering task to define requirements, acceptance criteria, and dependencies."
              action={
                <Button size="sm" onClick={() => navigate('/tasks')}>
                  Create First Task
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {summary.recentTasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => navigate(`/tasks/${encodeURIComponent(task.id)}`)}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {task.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono">{task.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{TASK_TYPE_LABELS[task.taskType] ?? task.taskType}</span>
                      <span aria-hidden="true">·</span>
                      <RiskText level={task.riskLevel} />
                      <span aria-hidden="true">·</span>
                      <span>Demo record</span>
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 text-xs">
                    <StatusText status={task.status} />
                    <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      {formatShortDate(task.updatedAt)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </Surface>

        <Surface className="p-5 space-y-5">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              Risk Distribution
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Counts across all tasks in the selected workspace.
            </p>
          </div>

          <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((level) => (
              <div key={level} className="py-2.5 flex items-center justify-between">
                <dt>
                  <RiskText level={level} />
                </dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                  {loading ? '—' : summary?.tasksByRisk[level] ?? 0}
                </dd>
              </div>
            ))}
          </dl>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <div className="font-medium text-slate-800 dark:text-slate-200">
              Runtime Disclosure
            </div>
            <p className="leading-relaxed">
              Storage mode:{' '}
              <span className="font-mono">
                {summary?.capabilities.persistenceMode ?? 'MEMORY_PREVIEW'}
              </span>
              . Durable Firestore persistence unlocks in Phase 2 after owner approval.
            </p>
          </div>
        </Surface>
      </div>
    </div>
  );
}
