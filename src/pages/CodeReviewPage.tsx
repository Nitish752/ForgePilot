import { useCallback, useEffect, useState } from 'react';
import type { CodeReview } from '../../shared/types/domain.ts';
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
import { useRouter } from '../context/RouterContext.tsx';

export function CodeReviewPage() {
  const { activeWorkspaceId } = useAppData();
  const { navigate } = useRouter();
  const [reviews, setReviews] = useState<CodeReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setReviews(await apiClient.listReviews({ workspaceId: activeWorkspaceId }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load code reviews.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFinding = async (reviewId: string, findingId: string, resolved: boolean) => {
    setUpdatingKey(`${reviewId}:${findingId}`);
    setError(null);
    try {
      await apiClient.updateReviewFinding(reviewId, findingId, !resolved);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to update review finding.',
      );
    } finally {
      setUpdatingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Code Review Agent Findings"
        description="Read-only correctness, architecture, maintainability, and test coverage reviews generated during the REVIEWING state."
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate('/orchestration')}>
            Open Orchestration
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={4} />
        </Surface>
      ) : reviews.length === 0 ? (
        <Surface>
          <EmptyState
            title="No code reviews completed yet"
            description="Advance a task past TESTING into REVIEWING in Orchestration to generate a Code Review Agent report."
            action={
              <Button onClick={() => navigate('/orchestration')}>Open Orchestration</Button>
            }
          />
        </Surface>
      ) : (
        <div className="space-y-5">
          {reviews.map((review) => (
            <Surface key={review.id} className="overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {review.id} · Task {review.taskId} · {review.executionMode}
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {review.summary}
                  </div>
                </div>
                <div className="text-right text-xs">
                  <div
                    className={`font-semibold ${
                      review.verdict === 'APPROVE'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {review.verdict}
                  </div>
                  <div className="text-slate-500">{formatShortDate(review.createdAt)}</div>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {review.findings.map((finding) => {
                  const key = `${review.id}:${finding.id}`;
                  return (
                    <div
                      key={finding.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <RiskText level={finding.severity} />
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-slate-600 dark:text-slate-300">
                            {finding.category}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="font-mono text-sky-700 dark:text-sky-400">
                            {finding.filePath}:{finding.line}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span
                            className={
                              finding.resolved
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : 'text-amber-700 dark:text-amber-400 font-medium'
                            }
                          >
                            {finding.resolved ? 'Resolved' : 'Open'}
                          </span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">{finding.message}</p>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={updatingKey === key}
                        onClick={() => toggleFinding(review.id, finding.id, finding.resolved)}
                      >
                        {finding.resolved ? 'Reopen' : 'Mark Resolved'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
