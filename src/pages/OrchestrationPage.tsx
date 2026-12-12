import { useCallback, useEffect, useState } from 'react';
import { Bug, Play, RotateCcw, Square } from 'lucide-react';
import { TASK_STATUS_LABELS } from '../../shared/constants/navigation.ts';
import type {
  AgentDefinition,
  EngineeringTask,
  TaskStatus,
} from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import {
  Button,
  EmptyState,
  ErrorBanner,
  PageHeader,
  RiskText,
  SkeletonRows,
  StatusText,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';

const PRIMARY_PIPELINE_STATES: readonly TaskStatus[] = [
  'RECEIVED',
  'ANALYZING',
  'PLANNING',
  'WAITING_FOR_APPROVAL',
  'IMPLEMENTING',
  'TESTING',
  'DEBUGGING',
  'REVIEWING',
  'SECURITY_CHECK',
  'WAITING_FOR_FINAL_APPROVAL',
  'COMPLETED',
];

const EXCEPTION_STATES: readonly TaskStatus[] = [
  'NEEDS_HUMAN_INPUT',
  'VERIFICATION_FAILED',
  'BLOCKED',
  'FAILED',
  'CANCELLED',
];

export function OrchestrationPage() {
  const { activeWorkspaceId, refresh } = useAppData();
  const { navigate } = useRouter();

  const [tasks, setTasks] = useState<EngineeringTask[]>([]);
  const [agents, setAgents] = useState<AgentDefinition[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastNote, setLastNote] = useState<string | null>(null);
  const [clarification, setClarification] = useState('');

  const loadData = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [taskList, agentList] = await Promise.all([
        apiClient.listTasks({ workspaceId: activeWorkspaceId }),
        apiClient.listAgents(),
      ]);
      setTasks(taskList);
      setAgents(agentList);
      setSelectedTaskId((prev) =>
        taskList.some((t) => t.id === prev) ? prev : (taskList[0]?.id ?? ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orchestration state.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeTask = tasks.find((t) => t.id === selectedTaskId) ?? null;

  const handleStep = async (simulateTestFailureOnce = false) => {
    if (!activeTask) return;
    setBusy(true);
    setError(null);
    try {
      const result = await apiClient.stepOrchestration(activeTask.id, {
        simulateTestFailureOnce,
      });
      setLastNote(result.message);
      await loadData();
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Orchestration transition failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!activeTask) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.cancelOrchestration(activeTask.id);
      setLastNote('Cooperative cancellation completed and logged.');
      await loadData();
      await refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to cancel task.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async () => {
    if (!activeTask) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.recoverOrchestration(activeTask.id, {
        targetState: 'PLANNING',
        rationale: 'Owner-triggered checkpoint recovery to PLANNING.',
      });
      setLastNote('Recovered task to PLANNING state.');
      await loadData();
      await refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Recovery failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitInput = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTask || clarification.trim().length < 3) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.submitHumanInput(activeTask.id, {
        clarification: clarification.trim(),
        resumeState: 'PLANNING',
      });
      setClarification('');
      setLastNote('Human clarification accepted; workflow resumed at PLANNING.');
      await loadData();
      await refresh();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to submit input.');
    } finally {
      setBusy(false);
    }
  };

  const canRecover =
    activeTask !== null &&
    ['FAILED', 'BLOCKED', 'VERIFICATION_FAILED'].includes(activeTask.status);
  const needsApproval =
    activeTask !== null &&
    (activeTask.status === 'WAITING_FOR_APPROVAL' ||
      activeTask.status === 'WAITING_FOR_FINAL_APPROVAL');
  const isTerminal =
    activeTask?.status === 'COMPLETED' || activeTask?.status === 'CANCELLED';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Multi-Agent Orchestration Control Plane"
        description="Step tasks deterministically through ForgePilot's 16-state workflow machine, enforce human approval gates, inspect checkpoints, and exercise bounded debug-recovery loops."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/orchestration/timeline')}
            >
              Activity Timeline
            </Button>
            <Button variant="secondary" size="sm" onClick={() => navigate('/approvals')}>
              Approvals Queue
            </Button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadData} /> : null}
      {lastNote ? (
        <Surface className="px-4 py-3 text-xs text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-900/70 bg-sky-50/50 dark:bg-sky-950/20">
          {lastNote}
        </Surface>
      ) : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={5} />
        </Surface>
      ) : !activeTask ? (
        <Surface>
          <EmptyState
            title="No engineering tasks in this workspace"
            description="Create a task in the Tasks module to step it through the multi-agent pipeline."
            action={<Button onClick={() => navigate('/tasks')}>Create Task</Button>}
          />
        </Surface>
      ) : (
        <>
          <Surface className="p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <label
                  htmlFor="orch-task-select"
                  className="text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Active Task
                </label>
                <select
                  id="orch-task-select"
                  value={selectedTaskId}
                  onChange={(e) => {
                    setSelectedTaskId(e.target.value);
                    setLastNote(null);
                  }}
                  className="h-9 px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 max-w-md truncate"
                >
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({TASK_STATUS_LABELS[t.status] ?? t.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {needsApproval ? (
                  <Button size="sm" onClick={() => navigate('/approvals')}>
                    Open Pending Approval Gate
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={busy || isTerminal || canRecover}
                    onClick={() => handleStep(false)}
                  >
                    <Play className="w-3.5 h-3.5" />
                    Advance Next State
                  </Button>
                )}

                {activeTask.status === 'TESTING' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onClick={() => handleStep(true)}
                  >
                    <Bug className="w-3.5 h-3.5" />
                    Simulate Test Failure (Debug Loop)
                  </Button>
                ) : null}

                {canRecover ? (
                  <Button variant="secondary" size="sm" disabled={busy} onClick={handleRecover}>
                    <RotateCcw className="w-3.5 h-3.5" />
                    Recover to Planning
                  </Button>
                ) : null}

                {!isTerminal && activeTask.status !== 'CANCELLED' ? (
                  <Button variant="ghost" size="sm" disabled={busy} onClick={handleCancel}>
                    <Square className="w-3.5 h-3.5" />
                    Cancel
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Active Task Metadata */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400 pt-3 border-t border-slate-200 dark:border-slate-800">
              <span>
                State: <StatusText status={activeTask.status} />
              </span>
              <span>·</span>
              <RiskText level={activeTask.riskLevel} />
              <span>·</span>
              <span className="font-mono tabular-nums">
                Transitions {activeTask.checkpoint.transitionCount}/25
              </span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                Debug cycles {activeTask.checkpoint.debugCycles}/2
              </span>
              <span>·</span>
              <span className="font-mono">
                Agent: {activeTask.assignedAgentId ?? 'unassigned'}
              </span>
              <span>·</span>
              <span className="text-amber-700 dark:text-amber-400">
                {activeTask.executionMode} (Simulated)
              </span>
            </div>

            {activeTask.status === 'NEEDS_HUMAN_INPUT' ? (
              <form
                onSubmit={handleSubmitInput}
                className="p-4 rounded-lg border border-amber-300 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 space-y-3"
              >
                <div className="text-xs font-medium text-amber-900 dark:text-amber-200">
                  Human Clarification Required
                </div>
                <textarea
                  value={clarification}
                  onChange={(e) => setClarification(e.target.value)}
                  rows={2}
                  placeholder="Provide clarification for the planner agent..."
                  className="w-full p-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
                <Button type="submit" size="sm" disabled={busy || clarification.trim().length < 3}>
                  Submit Clarification &amp; Resume
                </Button>
              </form>
            ) : null}

            {/* 16-State Workflow Graph */}
            <div className="space-y-3 pt-2">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Primary Lifecycle Pipeline (11 States)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                {PRIMARY_PIPELINE_STATES.map((st, idx) => {
                  const isCurrent = activeTask.status === st;
                  const currentIdx = PRIMARY_PIPELINE_STATES.indexOf(activeTask.status);
                  const visited = currentIdx >= 0 && idx < currentIdx;
                  return (
                    <div
                      key={st}
                      className={`px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                        isCurrent
                          ? 'border-sky-500 bg-sky-500/10 text-sky-900 dark:text-sky-200 font-semibold'
                          : visited
                            ? 'border-emerald-300 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/15 text-emerald-800 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-mono text-[10px] tabular-nums opacity-70">
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                      <div className="truncate">{TASK_STATUS_LABELS[st]}</div>
                    </div>
                  );
                })}
              </div>

              <div className="text-xs font-medium text-slate-500 dark:text-slate-400 pt-2">
                Exception &amp; Recovery States (5 States)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {EXCEPTION_STATES.map((st) => {
                  const isCurrent = activeTask.status === st;
                  return (
                    <div
                      key={st}
                      className={`px-3 py-2 rounded-lg border text-xs ${
                        isCurrent
                          ? 'border-red-500 bg-red-500/10 text-red-900 dark:text-red-200 font-semibold'
                          : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {TASK_STATUS_LABELS[st]}
                    </div>
                  );
                })}
              </div>
            </div>
          </Surface>

          {/* 8 Specialized Agents Roster */}
          <Surface className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Specialized Agent Roster (8 Agents)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Explicit non-hierarchical permission sets enforced by ToolRegistry on every call.
                </p>
              </div>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {agents.map((agent) => (
                <div
                  key={agent.id}
                  className="px-5 py-3.5 grid grid-cols-1 lg:grid-cols-12 gap-2 text-xs items-start"
                >
                  <div className="lg:col-span-3 space-y-0.5">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {agent.name}
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {agent.id} · v{agent.version}
                    </div>
                  </div>
                  <div className="lg:col-span-3 text-slate-600 dark:text-slate-300">
                    <div>States: {agent.activeStates.join(', ')}</div>
                    <div className="text-slate-500 dark:text-slate-400">
                      Failure: {agent.failureStrategy}
                    </div>
                  </div>
                  <div className="lg:col-span-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                    Tiers: {agent.allowedPermissionTiers.join(', ')}
                  </div>
                  <div className="lg:col-span-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Tools: {agent.allowedTools.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </Surface>
        </>
      )}
    </div>
  );
}
