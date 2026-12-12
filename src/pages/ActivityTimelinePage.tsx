import { useCallback, useEffect, useState } from 'react';
import { apiClient, type OrchestrationTimelineData } from '../api/client.ts';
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

type StreamTab = 'workflow' | 'agents' | 'handoffs' | 'tools';

export function ActivityTimelinePage() {
  const { activeWorkspaceId } = useAppData();
  const [data, setData] = useState<OrchestrationTimelineData | null>(null);
  const [tab, setTab] = useState<StreamTab>('workflow');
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
      const timeline = await apiClient.getOrchestrationTimeline({
        workspaceId: activeWorkspaceId,
      });
      setData(timeline);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity timeline.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const tabs: Array<{ id: StreamTab; label: string; count: number }> = [
    { id: 'workflow', label: 'State Transitions', count: data?.workflowEvents.length ?? 0 },
    { id: 'agents', label: 'Agent Runs', count: data?.agentRuns.length ?? 0 },
    { id: 'handoffs', label: 'Agent Handoffs', count: data?.agentMessages.length ?? 0 },
    { id: 'tools', label: 'Tool Invocations', count: data?.toolExecutions.length ?? 0 },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agent Activity Timeline"
        description="Inspect chronological state transitions, agent execution spans, inter-agent handoff payloads, and tool invocations across the active workspace."
        actions={
          <Button variant="secondary" size="sm" onClick={load}>
            Refresh
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              tab === t.id
                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500'
                : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      <Surface className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={6} />
        ) : !data ? null : tab === 'workflow' ? (
          data.workflowEvents.length === 0 ? (
            <EmptyState
              title="No workflow transitions recorded yet"
              description="Step a task in the Orchestration Control Plane to generate state-transition events."
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.workflowEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {ev.fromState ?? 'INIT'} → {ev.toState} · {ev.eventType}
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">{ev.details}</div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    <div>
                      {ev.actorType}: {ev.actorId}
                    </div>
                    <div>{formatShortDate(ev.timestamp)}</div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'agents' ? (
          data.agentRuns.length === 0 ? (
            <EmptyState
              title="No agent runs recorded yet"
              description="Advance a task in Orchestration to observe per-agent traces and latency."
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.agentRuns.map((run) => (
                <div
                  key={run.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      <span className="font-mono">{run.agentId}</span> · {run.state} ·{' '}
                      <span className="text-emerald-700 dark:text-emerald-400">{run.status}</span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">{run.summary}</div>
                  </div>
                  <div className="text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    <div>
                      {run.providerId} / {run.modelId} · {run.latencyMs}ms
                    </div>
                    <div>
                      {run.executionMode} · {formatShortDate(run.completedAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === 'handoffs' ? (
          data.agentMessages.length === 0 ? (
            <EmptyState
              title="No inter-agent handoffs recorded yet"
              description="Structured handoffs appear as agents pass plans, patches, reviews, and diagnoses."
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.agentMessages.map((msg) => (
                <div key={msg.id} className="px-5 py-3.5 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {msg.fromAgentId} → {msg.toAgentId} · {msg.messageType}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatShortDate(msg.timestamp)}
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">{msg.summary}</div>
                </div>
              ))}
            </div>
          )
        ) : data.toolExecutions.length === 0 ? (
          <EmptyState
            title="No tool invocations recorded yet"
            description="Tool calls are logged with redacted inputs, permission tier checked, and duration."
          />
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {data.toolExecutions.map((tx) => (
              <div
                key={tx.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                    {tx.toolId} · {tx.permissionChecked} ·{' '}
                    <span
                      className={
                        tx.status === 'DENIED' || tx.status === 'FAILED'
                          ? 'text-red-700 dark:text-red-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }
                    >
                      {tx.status}
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">{tx.outputSummary}</div>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  <div>
                    {tx.agentId} · {tx.durationMs}ms
                  </div>
                  <div>{formatShortDate(tx.timestamp)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>
    </div>
  );
}
