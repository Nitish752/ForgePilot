import { useState, type ReactNode } from 'react';
import {
  Activity,
  BarChart3,
  Bot,
  CheckCircle2,
  ClipboardList,
  Code2,
  Cpu,
  FileCode2,
  FileDiff,
  FileText,
  FlaskConical,
  FolderGit2,
  FolderKanban,
  GitBranch,
  History,
  Home,
  Layers,
  LayoutDashboard,
  ListChecks,
  Lock,
  Menu,
  Moon,
  Radio,
  SearchCode,
  Settings,
  ShieldAlert,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import {
  ALL_NAVIGATION_ITEMS,
  type NavGroup,
} from '../../../shared/constants/navigation.ts';
import { useAppData } from '../../context/AppDataContext.tsx';
import { useRouter } from '../../context/RouterContext.tsx';
import { useTheme } from '../../context/ThemeContext.tsx';
import { Button } from '../ui/Primitives.tsx';

const NAV_ICONS: Record<string, typeof Home> = {
  landing: Home,
  dashboard: LayoutDashboard,
  workspaces: Layers,
  projects: FolderKanban,
  tasks: ListChecks,
  'repo-explorer': FolderGit2,
  'repo-analysis': SearchCode,
  orchestration: GitBranch,
  timeline: Activity,
  planning: ClipboardList,
  approvals: CheckCircle2,
  'code-editor': Code2,
  diffs: FileDiff,
  tests: Terminal,
  reviews: FileCode2,
  security: ShieldAlert,
  llmops: Bot,
  models: Cpu,
  prompts: FileText,
  evaluations: FlaskConical,
  benchmarks: BarChart3,
  observability: Radio,
  history: History,
  permissions: Lock,
  settings: Settings,
};

const ROUTE_BREADCRUMBS: Record<string, string> = {
  landing: 'Overview',
  dashboard: 'Dashboard',
  workspaces: 'Workspaces',
  projects: 'Projects',
  'repo-explorer': 'Repository / Explorer',
  'repo-analysis': 'Repository / Analysis',
  tasks: 'Tasks',
  'task-details': 'Tasks / Details',
  orchestration: 'Orchestration / Control Plane',
  timeline: 'Orchestration / Activity Timeline',
  planning: 'Orchestration / Planning',
  approvals: 'Orchestration / Human Approvals',
  'code-editor': 'Delivery / Code Editor',
  diffs: 'Delivery / Diff Viewer',
  tests: 'Delivery / Test Results',
  reviews: 'Delivery / Code Review',
  security: 'Delivery / Security Findings',
  llmops: 'LLMOps / Operations',
  models: 'LLMOps / Model Registry',
  prompts: 'LLMOps / Prompt Registry',
  evaluations: 'Evaluations / Center',
  benchmarks: 'Evaluations / Benchmark Reports',
  observability: 'Governance / Observability',
  history: 'Governance / Execution History',
  permissions: 'Governance / Permissions',
  settings: 'Governance / Settings',
  'not-found': 'Not Found',
};

const NAV_GROUPS: readonly NavGroup[] = [
  'Overview',
  'Workspace',
  'Repository',
  'Orchestration',
  'Delivery',
  'LLMOps & Evals',
  'Governance',
];

export function AppShell({ children }: { children: ReactNode }) {
  const { route, navigate } = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { workspaces, activeWorkspaceId, setActiveWorkspaceId, capabilities } =
    useAppData();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isNavActive = (path: string) => {
    if (path === '/') return route.name === 'landing';
    if (path === '/tasks') {
      return route.name === 'tasks' || route.name === 'task-details';
    }
    return route.path === path;
  };

  const renderSidebarBody = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
            setMobileOpen(false);
          }}
          className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap"
        >
          ForgePilot
        </a>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <label
          htmlFor="active-workspace-select"
          className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5"
        >
          Active Workspace
        </label>
        <select
          id="active-workspace-select"
          value={activeWorkspaceId}
          onChange={(e) => setActiveWorkspaceId(e.target.value)}
          disabled={workspaces.length === 0}
          className="w-full h-9 px-2.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 truncate"
        >
          {workspaces.length === 0 ? (
            <option value="">No workspaces</option>
          ) : (
            workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
                {ws.status === 'ARCHIVED' ? ' (Archived)' : ''}
              </option>
            ))
          )}
        </select>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5" aria-label="Main">
        {NAV_GROUPS.map((group) => {
          const items = ALL_NAVIGATION_ITEMS.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <div key={group} className="space-y-0.5">
              <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {group}
              </div>
              {items.map((item) => {
                const Icon = NAV_ICONS[item.id] ?? Home;
                const active = isNavActive(item.path);
                return (
                  <a
                    key={item.id}
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.path);
                      setMobileOpen(false);
                    }}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors duration-150 whitespace-nowrap ${
                      active
                        ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 font-medium'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </a>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-0.5 shrink-0">
        <div className="font-medium text-slate-700 dark:text-slate-300">
          26 Screens · Demo Engine
        </div>
        <div className="text-[11px]">Ephemeral Preview Storage</div>
        <div className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
          {capabilities?.persistenceMode ?? 'MEMORY_PREVIEW'}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1420]">
        <div className="sticky top-0 h-screen">{renderSidebarBody()}</div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full bg-white dark:bg-[#0E1420] border-r border-slate-200 dark:border-slate-800 z-10">
            {renderSidebarBody()}
          </aside>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sticky top-0 z-30 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-[#0B0F17]/90 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                ForgePilot
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">
                /
              </span>
              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {ROUTE_BREADCRUMBS[route.name] ?? 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-amber-700 dark:text-amber-400 whitespace-nowrap">
              Demo Mode · Ephemeral Preview Storage
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
              }
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </Button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
