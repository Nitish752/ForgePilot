import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import type {
  AgentRun,
  ModelConfiguration,
  ModelProviderInfo,
  PromptTemplate,
} from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import {
  Button,
  EmptyState,
  ErrorBanner,
  formatShortDate,
  Modal,
  PageHeader,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';

export function LLMOpsDashboardPage() {
  const { activeWorkspaceId } = useAppData();
  const { navigate } = useRouter();

  const [traces, setTraces] = useState<AgentRun[]>([]);
  const [configs, setConfigs] = useState<ModelConfiguration[]>([]);
  const [providers, setProviders] = useState<ModelProviderInfo[]>([]);
  const [prompts, setPrompts] = useState<PromptTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [agentId, setAgentId] = useState('agent.planner');
  const [providerId, setProviderId] = useState('demo-deterministic');
  const [modelId, setModelId] = useState('demo-v1.0');
  const [promptVersionId, setPromptVersionId] = useState('pv_planner_v1');
  const [temperature, setTemperature] = useState(0.2);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [traceList, configList, providerList, promptList] = await Promise.all([
        apiClient.listTraces({ workspaceId: activeWorkspaceId }),
        apiClient.listModelConfigs(activeWorkspaceId),
        apiClient.listProviders(),
        apiClient.listPrompts(activeWorkspaceId),
      ]);
      setTraces(traceList);
      setConfigs(configList);
      setProviders(providerList);
      setPrompts(promptList);
      if (promptList[0]?.activeVersionId) {
        setPromptVersionId(promptList[0].activeVersionId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load LLMOps telemetry.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const avgLatency =
    traces.length > 0
      ? Math.round(traces.reduce((acc, t) => acc + t.latencyMs, 0) / traces.length)
      : 0;
  const failedCount = traces.filter((t) => t.status === 'FAILED' || t.status === 'TIMED_OUT').length;

  const handleCreateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    setSaving(true);
    setFormError(null);
    try {
      await apiClient.createModelConfig({
        workspaceId: activeWorkspaceId,
        name: name.trim(),
        providerId,
        modelId: modelId.trim(),
        agentId,
        promptVersionId,
        temperature,
        maxTokens: 4096,
        timeoutMs: 30_000,
        maxRetries: 2,
      });
      setName('');
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : 'Failed to create model configuration.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="LLMOps Dashboard"
        description="Monitor agent execution traces, model routing configurations, latency distributions, and prompt version bindings across the workspace."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => navigate('/llmops/models')}>
              Model Registry
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              New Routing Config
            </Button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Recorded Traces</div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {traces.length}
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Mean Trace Latency</div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {avgLatency} ms
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Active Configs</div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {configs.length}
          </div>
        </Surface>
        <Surface className="p-5 space-y-1">
          <div className="text-xs text-slate-500 dark:text-slate-400">Trace Failures</div>
          <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {failedCount}
          </div>
        </Surface>
      </div>

      <Surface className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Model Routing Configurations ({configs.length})
        </div>
        {loading ? (
          <SkeletonRows rows={3} />
        ) : configs.length === 0 ? (
          <EmptyState
            title="No routing configurations"
            description="Create a configuration to bind an agent, provider, model ID, and immutable prompt version."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Agent</th>
                  <th className="py-3 px-4 font-medium">Provider / Model</th>
                  <th className="py-3 px-4 font-medium">Prompt Version</th>
                  <th className="py-3 px-5 font-medium">Parameters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {configs.map((cfg) => (
                  <tr key={cfg.id}>
                    <td className="py-3 px-5 font-medium text-slate-900 dark:text-slate-100">
                      {cfg.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                      {cfg.agentId}
                    </td>
                    <td className="py-3 px-4 font-mono text-sky-700 dark:text-sky-400">
                      {cfg.providerId} / {cfg.modelId}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {cfg.promptVersionId}
                    </td>
                    <td className="py-3 px-5 font-mono tabular-nums text-slate-500">
                      temp {cfg.temperature} · {cfg.maxTokens} tok · {cfg.maxRetries} retries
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
          Agent Execution Traces ({traces.length})
        </div>
        {loading ? (
          <SkeletonRows rows={4} />
        ) : traces.length === 0 ? (
          <EmptyState
            title="No agent execution traces yet"
            description="Step a task in Orchestration to capture model provider, prompt version, and latency traces."
          />
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {traces.map((tr) => (
              <div
                key={tr.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                    {tr.agentId} · {tr.state} · {tr.status}
                  </div>
                  <div className="text-slate-600 dark:text-slate-400">{tr.summary}</div>
                </div>
                <div className="font-mono text-[11px] text-slate-500 tabular-nums text-right shrink-0">
                  <div>
                    {tr.providerId}/{tr.modelId} · {tr.promptVersionId} · {tr.latencyMs}ms
                  </div>
                  <div>
                    {tr.executionMode} · {formatShortDate(tr.completedAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Surface>

      <Modal
        open={modalOpen}
        title="Create Model Routing Configuration"
        description="Bind an agent role to an active provider and prompt version."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleCreateConfig} className="space-y-4 text-xs">
          {formError ? <ErrorBanner message={formError} /> : null}
          <div className="space-y-1">
            <label className="font-medium text-slate-700 dark:text-slate-300">
              Configuration Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Deterministic Planner Config"
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium text-slate-700 dark:text-slate-300">Provider</label>
              <select
                value={providerId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setProviderId(nextId);
                  const found = providers.find((p) => p.providerId === nextId);
                  if (found?.models[0]) setModelId(found.models[0]);
                }}
                className="w-full h-9 px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
              >
                {providers.map((p) => (
                  <option key={p.providerId} value={p.providerId}>
                    {p.displayName} ({p.status})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-medium text-slate-700 dark:text-slate-300">Model ID</label>
              <input
                type="text"
                required
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium text-slate-700 dark:text-slate-300">Agent ID</label>
              <input
                type="text"
                required
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
              />
            </div>
            <div className="space-y-1">
              <label className="font-medium text-slate-700 dark:text-slate-300">
                Prompt Version
              </label>
              <select
                value={promptVersionId}
                onChange={(e) => setPromptVersionId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
              >
                {prompts.flatMap((pt) =>
                  pt.versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {pt.agentId} ({v.version})
                    </option>
                  )),
                )}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="font-medium text-slate-700 dark:text-slate-300">
              Temperature ({temperature})
            </label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={2}
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="w-full h-9 px-3 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Configuration'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
