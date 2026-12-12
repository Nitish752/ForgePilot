import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiClient, type ObservabilityEventsData } from '../api/client.ts';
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

export function ObservabilityPage() {
  const { activeWorkspaceId } = useAppData();
  const [data, setData] = useState<ObservabilityEventsData | null>(null);
  const [view, setView] = useState<'audit' | 'workflow' | 'tools'>('audit');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setData(await apiClient.getObservabilityEvents(activeWorkspaceId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load observability logs.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleExport = async () => {
    if (!activeWorkspaceId) return;
    setExporting(true);
    setError(null);
    try {
      const payload = await apiClient.exportDiagnostics(activeWorkspaceId);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `forgepilot-diagnostics-${activeWorkspaceId}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Diagnostic export failed.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Observability &amp; Audit Logs"
        description="Structured audit trails, workflow event streams, redacted tool telemetry, and one-click diagnostic bundle export."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={load}>
              Refresh
            </Button>
            <Button size="sm" disabled={exporting} onClick={handleExport}>
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Exporting...' : 'Export Diagnostics JSON'}
            </Button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Audit Events</div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {data?.auditEvents.length ?? 0}
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Workflow Events</div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {data?.workflowEvents.length ?? 0}
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tool Executions</div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {data?.toolExecutions.length ?? 0}
          </div>
        </Surface>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['audit', 'Audit Trail'],
            ['workflow', 'Workflow Events'],
            ['tools', 'Tool Executions'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              view === id
                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500'
                : 'bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <Surface className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={6} />
        ) : !data ? null : view === 'audit' ? (
          data.auditEvents.length === 0 ? (
            <EmptyState
              title="No audit events recorded yet"
              description="Sensitive policy updates, ZIP uploads, approvals, and command checks automatically emit immutable audit records."
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.auditEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {ev.action} · {ev.resourceType} ({ev.resourceId})
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                      <span>
                        Actor: {ev.actorType} ({ev.actorId})
                      </span>
                      <span>·</span>
                      <RiskText level={ev.severity} />
                      <span>·</span>
                      <span
                        className={
                          ev.outcome === 'SUCCESS'
                            ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                            : 'text-red-700 dark:text-red-400 font-medium'
                        }
                      >
                        {ev.outcome}
                      </span>
                    </div>
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 shrink-0">
                    {formatShortDate(ev.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : view === 'workflow' ? (
          data.workflowEvents.length === 0 ? (
            <EmptyState
              title="No workflow events"
              description="Step a task in Orchestration to capture workflow telemetry."
            />
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.workflowEvents.map((ev) => (
                <div key={ev.id} className="px-5 py-3 text-xs flex justify-between gap-4">
                  <div>
                    <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {ev.fromState ?? 'INIT'} → {ev.toState} ({ev.eventType})
                    </div>
                    <div className="text-slate-600 dark:text-slate-400">{ev.details}</div>
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 shrink-0">
                    {formatShortDate(ev.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : data.toolExecutions.length === 0 ? (
          <EmptyState
            title="No tool executions logged"
            description="Tool executions appear once agents invoke tools during orchestration."
          />
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {data.toolExecutions.map((tx) => (
              <div key={tx.id} className="px-5 py-3 text-xs flex justify-between gap-4">
                <div>
                  <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                    {tx.toolId} · {tx.agentId} · {tx.status}
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">{tx.outputSummary}</div>
                </div>
                <div className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                  {tx.durationMs}ms · {formatShortDate(tx.timestamp)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>
    </div>
  );
}
