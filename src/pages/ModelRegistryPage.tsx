import { useCallback, useEffect, useState } from 'react';
import type { ModelProviderInfo } from '../../shared/types/domain.ts';
import { apiClient } from '../api/client.ts';
import {
  ErrorBanner,
  PageHeader,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';

export function ModelRegistryPage() {
  const [providers, setProviders] = useState<ModelProviderInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProviders(await apiClient.listProviders());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load model providers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Model &amp; Provider Registry"
        description="Inspect ForgePilot's provider-agnostic adapter architecture. DemoModelProvider is active in AI Studio preview; external cloud and local adapters remain disabled by policy."
      />

      <Surface className="px-4 py-3 text-xs text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-900/70 bg-amber-50/50 dark:bg-amber-950/20">
        No External API Keys Configured: External runtime model credentials are disabled during AI
        Studio Build Mode. Adapter interfaces are pre-wired for future server-side activation.
      </Surface>

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={6} />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {providers.map((p) => (
            <Surface key={p.providerId} className="p-5 space-y-3 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {p.displayName}
                  </h2>
                  <div className="font-mono text-[11px] text-slate-500">
                    {p.providerId} · {p.adapterType}
                  </div>
                </div>
                <span
                  className={`font-mono font-semibold ${
                    p.status === 'ACTIVE_DEMO'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p.status}
                </span>
              </div>

              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                {p.healthMessage}
              </p>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5 font-mono text-[11px]">
                <div className="text-slate-700 dark:text-slate-300">
                  Models: {p.models.join(', ')}
                </div>
                <div className="text-slate-500 dark:text-slate-400 tabular-nums">
                  Context: {p.capabilities.maxContextTokens.toLocaleString()} tok · Output:{' '}
                  {p.capabilities.maxOutputTokens.toLocaleString()} tok
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  JSON: {p.capabilities.structuredJsonOutput ? 'Yes' : 'No'} · Tools:{' '}
                  {p.capabilities.toolCalling ? 'Yes' : 'No'} · Streaming:{' '}
                  {p.capabilities.streaming ? 'Yes' : 'No'} · Local CPU:{' '}
                  {p.capabilities.supportsLocalCpu ? 'Yes' : 'No'}
                </div>
              </div>
            </Surface>
          ))}
        </div>
      )}
    </div>
  );
}
