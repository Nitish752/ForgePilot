import { useCallback, useEffect, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import type { Approval } from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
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

export function ApprovalsPage() {
  const { activeWorkspaceId, refresh } = useAppData();
  const { navigate } = useRouter();
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'DECIDED'>('ALL');
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setApprovals(await apiClient.listApprovals({ workspaceId: activeWorkspaceId }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load approvals.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleDecision = async (
    approval: Approval,
    decision: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED',
  ) => {
    const rationale =
      rationales[approval.id]?.trim() ||
      (decision === 'APPROVED'
        ? 'Approved by workspace owner after reviewing scope and risks.'
        : decision === 'REVISION_REQUESTED'
          ? 'Revision requested by workspace owner before proceeding.'
          : 'Rejected by workspace owner.');

    setSubmittingId(approval.id);
    setError(null);
    setNotice(null);
    try {
      const result = await apiClient.decideApproval(approval.id, { decision, rationale });
      setNotice(
        `Decision "${decision}" recorded. Task ${result.task.id} moved to ${result.task.status}.`,
      );
      await load();
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to record approval decision.',
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const filtered = approvals.filter((a) => {
    if (filter === 'PENDING') return a.status === 'PENDING';
    if (filter === 'DECIDED') return a.status !== 'PENDING';
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Human Approval Center"
        description="Explicit human-in-the-loop governance gates for engineering plans, patch applications, and final task completion."
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate('/orchestration')}>
            Orchestration Control Plane
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {notice ? (
        <Surface className="px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20">
          {notice}
        </Surface>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'PENDING', 'DECIDED'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              filter === f
                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950'
                : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {f === 'ALL'
              ? `All (${approvals.length})`
              : f === 'PENDING'
                ? `Pending (${approvals.filter((a) => a.status === 'PENDING').length})`
                : `Decided (${approvals.filter((a) => a.status !== 'PENDING').length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <Surface>
          <SkeletonRows rows={4} />
        </Surface>
      ) : filtered.length === 0 ? (
        <Surface>
          <EmptyState
            title="No approvals match this filter"
            description="When a task reaches WAITING_FOR_APPROVAL or WAITING_FOR_FINAL_APPROVAL, an approval gate appears here."
            action={
              <Button onClick={() => navigate('/orchestration')}>Open Orchestration</Button>
            }
          />
        </Surface>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <Surface key={item.id} className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {item.approvalType} · Task {item.taskId} · Requested by {item.requestedBy}
                  </div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.summary}
                  </p>
                </div>
                <div className="text-right text-xs shrink-0">
                  <div
                    className={`font-semibold ${
                      item.status === 'APPROVED'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : item.status === 'REJECTED'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {item.status}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400">
                    {formatShortDate(item.updatedAt)}
                  </div>
                </div>
              </div>

              {item.status === 'PENDING' ? (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <input
                    type="text"
                    value={rationales[item.id] ?? ''}
                    onChange={(e) =>
                      setRationales((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Optional rationale for audit log (defaults to standard owner sign-off)"
                    className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                  />
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      size="sm"
                      disabled={submittingId === item.id}
                      onClick={() => handleDecision(item, 'APPROVED')}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve &amp; Advance
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={submittingId === item.id}
                      onClick={() => handleDecision(item, 'REVISION_REQUESTED')}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Request Revision
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={submittingId === item.id}
                      onClick={() => handleDecision(item, 'REJECTED')}
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                  Decided by <span className="font-mono">{item.decidedBy}</span> · Rationale:{' '}
                  {item.rationale}
                </div>
              )}
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
