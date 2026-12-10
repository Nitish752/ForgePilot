import { ArrowRight } from 'lucide-react';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';
import { Button, ErrorBanner, Surface } from '../components/ui/Primitives.tsx';

export function LandingPage() {
  const { navigate } = useRouter();
  const { capabilities, workspaces, projects, tasks, loading, error, refreshAll } =
    useAppData();

  return (
    <div className="space-y-10">
      {error ? <ErrorBanner message={error} onRetry={() => void refreshAll()} /> : null}

      {/* Hero Section */}
      <section className="space-y-6 pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
          <span>Autonomous Software Engineering Platform</span>
          <span aria-hidden="true">·</span>
          <span>26 Screens Active</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-700 dark:text-amber-400">
            Demo Mode (Ephemeral Preview)
          </span>
        </div>

        <div className="max-w-3xl space-y-4">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-50 leading-[1.12]">
            From Engineering Intent to Verified Software.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            ForgePilot is a deterministic engineering control plane unifying repository
            intelligence, 16-state multi-agent orchestration, human approval gates,
            unified diff governance, LLMOps registries, and deterministic evaluation harnesses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button onClick={() => navigate('/dashboard')}>
            Open Dashboard
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Button>
          <Button variant="secondary" onClick={() => navigate('/orchestration')}>
            Orchestration Control Plane
          </Button>
          <Button variant="secondary" onClick={() => navigate('/repositories/explorer')}>
            Repository Explorer
          </Button>
          <Button variant="ghost" onClick={() => navigate('/evaluations')}>
            Evaluation Center
          </Button>
        </div>
      </section>

      {/* Live Preview Workspace Snapshot */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Surface className="p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Active Workspaces
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {loading ? '—' : workspaces.filter((w) => w.status === 'ACTIVE').length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Scoped ownership &amp; policy boundaries
          </div>
        </Surface>

        <Surface className="p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Active Projects
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {loading ? '—' : projects.filter((p) => p.status === 'ACTIVE').length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Configured inside current workspace
          </div>
        </Surface>

        <Surface className="p-5 space-y-1.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Engineering Tasks
          </div>
          <div className="text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-50">
            {loading ? '—' : tasks.length}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            DAG-validated &amp; 16-state orchestrated
          </div>
        </Surface>
      </section>

      {/* Honest Capability Disclosure */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Active Platform Capabilities
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              All 26 screens wired to live Express REST APIs, Zod schemas, and security policies.
            </p>
          </div>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <li className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-800 dark:text-slate-200">
                Repository ZIP Ingestion &amp; Static Analysis
              </span>
              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                Active
              </span>
            </li>
            <li className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-800 dark:text-slate-200">
                8-Agent 16-State Orchestration &amp; Approvals
              </span>
              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                Active (Demo Engine)
              </span>
            </li>
            <li className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-800 dark:text-slate-200">
                Unified Diffs, Reviews, Security &amp; Policy Runner
              </span>
              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                Active (Simulated Exec)
              </span>
            </li>
            <li className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-800 dark:text-slate-200">
                LLMOps Registries &amp; 10-Category Evaluations
              </span>
              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                Active (Demo Harness)
              </span>
            </li>
          </ul>
        </Surface>

        <Surface className="p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
              Explicit Execution &amp; Approval Boundaries
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Capabilities held at explicit owner-approval gates or outside AI Studio preview.
            </p>
          </div>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
            <li className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-800 dark:text-slate-200">
                Durable Cloud Storage (Firestore &amp; Auth)
              </span>
              <span className="font-mono text-xs text-amber-700 dark:text-amber-400">
                {capabilities?.isEphemeralStorage
                  ? 'Awaiting Owner Approval (Phase 2)'
                  : 'Firestore'}
              </span>
            </li>
            <li className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-800 dark:text-slate-200">
                External LLM API Keys
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {capabilities?.externalProvidersConfigured
                  ? 'Configured'
                  : 'Disabled (Demo Only)'}
              </span>
            </li>
            <li className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-slate-800 dark:text-slate-200">
                Isolated Untrusted-Code Sandbox
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {capabilities?.sandboxAvailable
                  ? 'Available'
                  : 'Simulated Only in AI Studio'}
              </span>
            </li>
          </ul>
        </Surface>
      </section>
    </div>
  );
}
