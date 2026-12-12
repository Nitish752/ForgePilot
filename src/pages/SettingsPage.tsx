import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { apiClient } from '../api/client.ts';
import { useAppData } from '../context/AppDataContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import {
  Button,
  ErrorBanner,
  PageHeader,
  Surface,
} from '../components/ui/Primitives.tsx';

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { capabilities, principal, refreshAll } = useAppData();
  const [resetting, setResetting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResetDemo = async () => {
    setResetting(true);
    setError(null);
    setResetMessage(null);
    try {
      await apiClient.resetDemoData();
      await refreshAll();
      setResetMessage('Ephemeral demo preview dataset has been reset.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset demo data.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Configure interface theme, inspect current runtime boundaries, and manage preview data."
      />

      {error ? <ErrorBanner message={error} /> : null}
      {resetMessage ? (
        <Surface className="p-4 border-emerald-300 dark:border-emerald-900/70 text-sm text-emerald-800 dark:text-emerald-300">
          {resetMessage}
        </Surface>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Appearance
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              ForgePilot defaults to dark mode with full semantic light theme support.
            </p>
          </div>
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
                theme === 'dark'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Dark Theme
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors ${
                theme === 'light'
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Light Theme
            </button>
          </div>
        </Surface>

        <Surface className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Preview Storage Controls
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview mode runs on an in-memory adapter. Data resets automatically
              when the server restarts.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleResetDemo()}
            disabled={resetting}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {resetting ? 'Resetting...' : 'Reset Demo Seed Data'}
          </Button>
        </Surface>
      </div>

      <Surface className="p-6 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Runtime Capability & Boundary Report
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Live output from <span className="font-mono">GET /api/v1/system/capabilities</span>{' '}
            and <span className="font-mono">GET /api/v1/auth/me</span>.
          </p>
        </div>

        <dl className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Current Phase</dt>
            <dd className="font-mono text-xs text-slate-900 dark:text-slate-100">
              {capabilities?.phase ?? 'Phase 1 — Product Foundation'}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Execution Mode</dt>
            <dd className="font-mono text-xs text-amber-700 dark:text-amber-400">
              {capabilities?.executionMode ?? 'DEMO'} (Simulated)
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Persistence Adapter</dt>
            <dd className="font-mono text-xs text-slate-900 dark:text-slate-100">
              {capabilities?.persistenceMode ?? 'MEMORY_PREVIEW'} (Ephemeral)
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Authentication Mode</dt>
            <dd className="font-mono text-xs text-slate-900 dark:text-slate-100">
              {principal?.authMode ?? 'PREVIEW_UNAUTHENTICATED'} ({principal?.userId ?? 'preview_local_owner'})
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">External LLM Providers</dt>
            <dd className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {capabilities?.externalProvidersConfigured
                ? 'Configured'
                : 'Disabled (Zero API keys configured)'}
            </dd>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-400">Isolated Code Sandbox</dt>
            <dd className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {capabilities?.sandboxAvailable
                ? 'Available'
                : 'Not Available (Demo Execution Adapter)'}
            </dd>
          </div>
        </dl>
      </Surface>
    </div>
  );
}
