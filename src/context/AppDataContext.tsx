import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  EngineeringTask,
  Principal,
  Project,
  SystemCapabilities,
  Workspace,
} from '../../shared/types/domain.ts';
import { apiClient } from '../api/client.ts';

interface AppDataContextValue {
  capabilities: SystemCapabilities | null;
  principal: Principal | null;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  activeWorkspace: Workspace | null;
  projects: Project[];
  tasks: EngineeringTask[];
  loading: boolean;
  error: string | null;
  setActiveWorkspaceId: (id: string) => void;
  refreshAll: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string>('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<EngineeringTask[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspaceScoped = useCallback(async (workspaceId: string) => {
    if (!workspaceId) {
      setProjects([]);
      setTasks([]);
      return;
    }
    const [projList, taskList] = await Promise.all([
      apiClient.listProjects(workspaceId),
      apiClient.listTasks({ workspaceId }),
    ]);
    setProjects(projList);
    setTasks(taskList);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [caps, me, wsList] = await Promise.all([
        apiClient.getCapabilities(),
        apiClient.getAuthMe(),
        apiClient.listWorkspaces(),
      ]);
      setCapabilities(caps);
      setPrincipal(me);
      setWorkspaces(wsList);

      const resolvedWorkspaceId =
        wsList.find((w) => w.id === activeWorkspaceId)?.id ??
        wsList.find((w) => w.status === 'ACTIVE')?.id ??
        wsList[0]?.id ??
        '';

      setActiveWorkspaceIdState(resolvedWorkspaceId);
      await loadWorkspaceScoped(resolvedWorkspaceId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load ForgePilot workspace data.',
      );
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId, loadWorkspaceScoped]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const setActiveWorkspaceId = useCallback(
    (id: string) => {
      setActiveWorkspaceIdState(id);
      setLoading(true);
      setError(null);
      void loadWorkspaceScoped(id)
        .catch((err) => {
          setError(
            err instanceof Error ? err.message : 'Failed to switch workspace.',
          );
        })
        .finally(() => setLoading(false));
    },
    [loadWorkspaceScoped],
  );

  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ?? null;

  return (
    <AppDataContext.Provider
      value={{
        capabilities,
        principal,
        workspaces,
        activeWorkspaceId,
        activeWorkspace,
        projects,
        tasks,
        loading,
        error,
        setActiveWorkspaceId,
        refreshAll,
        refresh: refreshAll,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used within AppDataProvider.');
  }
  return ctx;
}
