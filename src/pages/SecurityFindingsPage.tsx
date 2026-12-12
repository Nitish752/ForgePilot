import { useCallback, useEffect, useState } from 'react';
import type { SecurityFinding } from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import {
  Button,
  EmptyState,
  ErrorBanner,
  formatShortDate,
  PageHeader,
  RiskText,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';

export function SecurityFindingsPage() {
  const { activeWorkspaceId, refresh } = useAppData();
  const [findings, setFindings] = useState<SecurityFinding[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | SecurityFinding['status']>('ALL');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setFindings(await apiClient.listSecurityFindings({ workspaceId: activeWorkspaceId }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load security findings.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (findingId: string, status: SecurityFinding['status']) => {
    setUpdatingId(findingId);
    setError(null);
    try {
      await apiClient.updateSecurityFinding(findingId, status);
      await load();
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to update security finding.',
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered =
    statusFilter === 'ALL'
      ? findings
      : findings.filter((f) => f.status === statusFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Findings &amp; Threat Signals"
        description="Automated detections from sensitive-file ingestion exclusions, secret scanning, prompt-injection guards, and Security Agent audits."
        actions={
          <Button variant="secondary" size="sm" onClick={load}>
            Refresh
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'OPEN', 'MITIGATED', 'FALSE_POSITIVE'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              statusFilter === st
                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950'
                : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <Surface className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No security findings match this filter"
            description="Uploading ZIP archives containing secrets or running tasks through SECURITY_CHECK automatically populates security findings here."
          />
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskText level={item.severity} />
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {item.category}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={
                        item.blocking
                          ? 'text-red-700 dark:text-red-400 font-medium'
                          : 'text-slate-500'
                      }
                    >
                      {item.blocking ? 'Blocking' : 'Advisory'}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.status}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Evidence: {item.evidence} · {formatShortDate(item.createdAt)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(['OPEN', 'MITIGATED', 'FALSE_POSITIVE'] as const).map((nextStatus) => (
                    <Button
                      key={nextStatus}
                      variant={item.status === nextStatus ? 'primary' : 'secondary'}
                      size="sm"
                      disabled={updatingId === item.id || item.status === nextStatus}
                      onClick={() => updateStatus(item.id, nextStatus)}
                    >
                      {nextStatus === 'FALSE_POSITIVE' ? 'False Positive' : nextStatus}
                    </Button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>
    </div>
  );
}
