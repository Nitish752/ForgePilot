import { useCallback, useEffect, useState } from 'react';
import type { ToolDefinition } from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import {
  ErrorBanner,
  PageHeader,
  RiskText,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';

export function PermissionsPage() {
  const { activeWorkspace, refresh } = useAppData();
  const [tools, setTools] = useState<ToolDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTools = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTools(await apiClient.listTools());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tool registry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTools();
  }, [loadTools]);

  const togglePolicy = async (
    key:
      | 'requirePlanApproval'
      | 'requirePatchApproval'
      | 'allowNetworkTools'
      | 'allowDestructiveTools',
  ) => {
    if (!activeWorkspace) return;
    setSavingKey(key);
    setError(null);
    try {
      await apiClient.updatePermissionPolicy({
        workspaceId: activeWorkspace.id,
        [key]: !activeWorkspace.defaultPolicy[key],
      });
      await refresh();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Failed to update permission policy.',
      );
    } finally {
      setSavingKey(null);
    }
  };

  const policyControls = [
    {
      key: 'requirePlanApproval' as const,
      label: 'Require Human Plan Approval',
      description:
        'Halts every task at WAITING_FOR_APPROVAL before any implementation agent can propose patches.',
    },
    {
      key: 'requirePatchApproval' as const,
      label: 'Require Final Patch Approval',
      description:
        'Requires explicit human sign-off at WAITING_FOR_FINAL_APPROVAL before applying changes or completing.',
    },
    {
      key: 'allowNetworkTools' as const,
      label: 'Allow NETWORK Permission Tier',
      description:
        'Default-denied. Enables outbound network tool invocation only when explicitly permitted.',
    },
    {
      key: 'allowDestructiveTools' as const,
      label: 'Allow DESTRUCTIVE Permission Tier',
      description:
        'Default-denied. Keeps file deletion and destructive repository actions blocked by default.',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permissions &amp; Tool Governance"
        description="Configure workspace human-approval gates and inspect ForgePilot's 12 typed tools with non-hierarchical permission tiers and output caps."
      />

      {error ? <ErrorBanner message={error} onRetry={loadTools} /> : null}

      {activeWorkspace ? (
        <Surface className="overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Workspace Governance Policy · {activeWorkspace.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Every toggle immediately updates the workspace policy and writes a HIGH-severity audit
              event.
            </p>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {policyControls.map((ctrl) => {
              const enabled = activeWorkspace.defaultPolicy[ctrl.key];
              return (
                <div
                  key={ctrl.key}
                  className="px-5 py-4 flex items-center justify-between gap-6"
                >
                  <div className="space-y-0.5">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {ctrl.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {ctrl.description}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    disabled={savingKey === ctrl.key}
                    onClick={() => togglePolicy(ctrl.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border shrink-0 transition-colors ${
                      enabled
                        ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {savingKey === ctrl.key ? 'Saving...' : enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              );
            })}
          </div>
        </Surface>
      ) : null}

      <Surface className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Typed Tool Registry ({tools.length} Tools)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Agents must match both the explicit tool allowlist and exact permission tier; no
            implicit tier inheritance is granted.
          </p>
        </div>
        {loading ? (
          <SkeletonRows rows={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-5 font-medium">Tool ID</th>
                  <th className="py-3 px-4 font-medium">Permission Tier</th>
                  <th className="py-3 px-4 font-medium">Risk</th>
                  <th className="py-3 px-4 font-medium">Human Gate</th>
                  <th className="py-3 px-4 font-medium">Limits</th>
                  <th className="py-3 px-5 font-medium">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {tools.map((tool) => (
                  <tr key={tool.toolId}>
                    <td className="py-3 px-5 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {tool.toolId}
                    </td>
                    <td className="py-3 px-4 font-mono text-sky-700 dark:text-sky-400 whitespace-nowrap">
                      {tool.requiredPermission}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <RiskText level={tool.riskCategory} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {tool.requiresHumanApproval ? 'Required' : 'Policy-gated'}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {tool.timeoutMs / 1000}s · {Math.round(tool.maxOutputBytes / 1024)}KB
                    </td>
                    <td className="py-3 px-5 text-slate-600 dark:text-slate-300">
                      {tool.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Surface>
    </div>
  );
}
