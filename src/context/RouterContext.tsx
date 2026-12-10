import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type RouteMatch =
  | { name: 'landing'; path: '/' }
  | { name: 'dashboard'; path: '/dashboard' }
  | { name: 'workspaces'; path: '/workspaces' }
  | { name: 'projects'; path: '/projects' }
  | { name: 'repo-explorer'; path: '/repositories/explorer' }
  | { name: 'repo-analysis'; path: '/repositories/analysis' }
  | { name: 'tasks'; path: '/tasks' }
  | { name: 'task-details'; path: string; taskId: string }
  | { name: 'orchestration'; path: '/orchestration' }
  | { name: 'timeline'; path: '/orchestration/timeline' }
  | { name: 'planning'; path: '/planning' }
  | { name: 'approvals'; path: '/approvals' }
  | { name: 'code-editor'; path: '/code' }
  | { name: 'diffs'; path: '/diffs' }
  | { name: 'tests'; path: '/tests' }
  | { name: 'reviews'; path: '/reviews' }
  | { name: 'security'; path: '/security' }
  | { name: 'models'; path: '/llmops/models' }
  | { name: 'prompts'; path: '/llmops/prompts' }
  | { name: 'llmops'; path: '/llmops' }
  | { name: 'evaluations'; path: '/evaluations' }
  | { name: 'benchmarks'; path: '/evaluations/reports' }
  | { name: 'observability'; path: '/observability' }
  | { name: 'history'; path: '/history' }
  | { name: 'permissions'; path: '/permissions' }
  | { name: 'settings'; path: '/settings' }
  | { name: 'not-found'; path: string };

const STATIC_ROUTES: Record<string, RouteMatch['name']> = {
  '/': 'landing',
  '/dashboard': 'dashboard',
  '/workspaces': 'workspaces',
  '/projects': 'projects',
  '/repositories/explorer': 'repo-explorer',
  '/repositories/analysis': 'repo-analysis',
  '/tasks': 'tasks',
  '/orchestration': 'orchestration',
  '/orchestration/timeline': 'timeline',
  '/planning': 'planning',
  '/approvals': 'approvals',
  '/code': 'code-editor',
  '/diffs': 'diffs',
  '/tests': 'tests',
  '/reviews': 'reviews',
  '/security': 'security',
  '/llmops/models': 'models',
  '/llmops/prompts': 'prompts',
  '/llmops': 'llmops',
  '/evaluations': 'evaluations',
  '/evaluations/reports': 'benchmarks',
  '/observability': 'observability',
  '/history': 'history',
  '/permissions': 'permissions',
  '/settings': 'settings',
};

export function matchRoute(rawPath: string): RouteMatch {
  const cleanPath = rawPath.split('?')[0] ?? '/';
  const normalized =
    cleanPath.length > 1 && cleanPath.endsWith('/') ? cleanPath.slice(0, -1) : cleanPath;

  const staticName = STATIC_ROUTES[normalized === '' ? '/' : normalized];
  if (staticName) {
    return { name: staticName, path: normalized === '' ? '/' : normalized } as RouteMatch;
  }

  const taskMatch = /^\/tasks\/([^/]+)$/.exec(normalized);
  if (taskMatch) {
    return {
      name: 'task-details',
      path: normalized,
      taskId: decodeURIComponent(taskMatch[1]),
    };
  }

  return { name: 'not-found', path: normalized };
}

interface RouterContextValue {
  pathname: string;
  route: RouteMatch;
  navigate: (to: string) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState<string>(
    () => window.location.pathname || '/',
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState({}, '', to);
    setPathname(to);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return (
    <RouterContext.Provider
      value={{
        pathname,
        route: matchRoute(pathname),
        navigate,
      }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used within RouterProvider.');
  }
  return ctx;
}
