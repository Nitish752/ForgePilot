import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import type { EvaluationRun } from '../../shared/types/domain.ts';
import { apiClient } from '../api/client.ts';
import {
  Button,
  EmptyState,
  ErrorBanner,
  formatShortDate,
  PageHeader,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';

export function BenchmarkReportsPage() {
  const { activeWorkspaceId } = useAppData();
  const { navigate } = useRouter();
  const [runs, setRuns] = useState<EvaluationRun[]>([]);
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
      setRuns(await apiClient.listEvaluationRuns(activeWorkspaceId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load benchmark reports.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(runs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forgepilot-benchmarks-${activeWorkspaceId || 'workspace'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const header = [
      'runId',
      'dataset',
      'category',
      'executionMode',
      'metricName',
      'baseline',
      'target',
      'actual',
      'unit',
      'passed',
      'evaluatedAt',
    ].join(',');
    const rows = runs.flatMap((r) =>
      r.metrics.map((m) =>
        [
          r.id,
          `"${r.datasetName.replace(/"/g, '""')}"`,
          r.category,
          r.executionMode,
          `"${m.metricName}"`,
          `"${m.baseline}"`,
          `"${m.target}"`,
          m.actual,
          m.unit,
          m.passed,
          r.evaluatedAt,
        ].join(','),
      ),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forgepilot-benchmarks-${activeWorkspaceId || 'workspace'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Benchmark Reports &amp; Threshold Analysis"
        description="Baseline vs. target vs. actual metrics recorded by ForgePilot's deterministic evaluation harness, with JSON and CSV export."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={runs.length === 0}
              onClick={exportCsv}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={runs.length === 0}
              onClick={exportJson}
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </Button>
            <Button size="sm" onClick={() => navigate('/evaluations')}>
              Run Benchmark
            </Button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={5} />
        </Surface>
      ) : runs.length === 0 ? (
        <Surface>
          <EmptyState
            title="No benchmark reports recorded yet"
            description="Launch a deterministic evaluation run in Evaluation Center to generate baseline vs. target reports."
            action={
              <Button onClick={() => navigate('/evaluations')}>Open Evaluation Center</Button>
            }
          />
        </Surface>
      ) : (
        <div className="space-y-5">
          {runs.map((run) => (
            <Surface key={run.id} className="overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {run.datasetName} ({run.category})
                  </div>
                  <div className="font-mono text-slate-500 dark:text-slate-400">
                    {run.id} · {run.providerId}/{run.modelVersion} · {run.promptVersionId} ·{' '}
                    {run.environment}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-amber-700 dark:text-amber-400 font-semibold">
                    {run.executionMode} {run.isSimulated ? '(Simulated Harness)' : ''}
                  </div>
                  <div className="text-slate-500">{formatShortDate(run.evaluatedAt)}</div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-5 font-medium">Metric</th>
                      <th className="py-2.5 px-4 font-medium">Baseline</th>
                      <th className="py-2.5 px-4 font-medium">Target</th>
                      <th className="py-2.5 px-4 font-medium">Actual</th>
                      <th className="py-2.5 px-4 font-medium">Failure Threshold</th>
                      <th className="py-2.5 px-5 font-medium">Verdict</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {run.metrics.map((m) => (
                      <tr key={m.metricName}>
                        <td className="py-2.5 px-5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {m.metricName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {m.formula}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">
                          {m.baseline}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-600 dark:text-slate-300">
                          {m.target}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {m.actual} {m.unit}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-500">
                          {m.failureThreshold}
                        </td>
                        <td className="py-2.5 px-5 font-mono font-semibold">
                          <span
                            className={
                              m.passed
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }
                          >
                            {m.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
