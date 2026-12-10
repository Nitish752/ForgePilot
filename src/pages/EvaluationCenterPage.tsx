import { useCallback, useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import type { EvaluationDataset } from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import {
  Button,
  ErrorBanner,
  PageHeader,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';

export function EvaluationCenterPage() {
  const { activeWorkspaceId } = useAppData();
  const { navigate } = useRouter();
  const [datasets, setDatasets] = useState<EvaluationDataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDatasets(await apiClient.listEvaluationDatasets());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load evaluation datasets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRun = async (dataset: EvaluationDataset) => {
    if (!activeWorkspaceId) return;
    setRunningId(dataset.id);
    setError(null);
    setNotice(null);
    try {
      const run = await apiClient.runEvaluation({
        workspaceId: activeWorkspaceId,
        datasetId: dataset.id,
        providerId: 'demo-deterministic',
        modelVersion: 'demo-v1.0',
        promptVersionId: 'pv_planner_v1',
      });
      const passedCount = run.metrics.filter((m) => m.passed).length;
      setNotice(
        `Completed ${run.executionMode} run for "${dataset.name}": ${passedCount}/${run.metrics.length} metrics met target thresholds.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to run evaluation harness.',
      );
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluation Center (10 Benchmark Categories)"
        description="Execute deterministic security, latency, memory, and workflow harnesses across all 10 documented benchmark categories."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/evaluations/reports')}
          >
            View Benchmark Reports
          </Button>
        }
      />

      <Surface className="px-4 py-3 text-xs text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20">
        Provenance Notice: Security compliance, latency, and heap probes run deterministically
        against real platform guards. LLM reasoning scores are stamped DEMO_HARNESS (not real
        frontier LLM benchmarks).
      </Surface>

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {notice ? (
        <Surface className="px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/evaluations/reports')}
          >
            Inspect Report
          </Button>
        </Surface>
      ) : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={6} />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {datasets.map((ds) => (
            <Surface key={ds.id} className="p-5 flex flex-col justify-between gap-4 text-xs">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-sky-700 dark:text-sky-400">
                      {ds.category} · v{ds.version}
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {ds.name}
                    </h2>
                  </div>
                  <span className="font-mono text-slate-500 tabular-nums">
                    {ds.cases.length} case(s)
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  {ds.description}
                </p>
                <div className="space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {ds.cases.map((c) => (
                    <div key={c.id} className="text-[11px] text-slate-500 dark:text-slate-400">
                      • {c.title}
                      {c.adversarialFlag ? ' (Adversarial)' : ''}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={runningId === ds.id || !activeWorkspaceId}
                  onClick={() => handleRun(ds)}
                >
                  <Play className="w-3.5 h-3.5" />
                  {runningId === ds.id ? 'Running Harness...' : 'Run Deterministic Harness'}
                </Button>
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
