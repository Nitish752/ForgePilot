import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
  const activeWorkspaceIdRef = useRef<string>('');
  const requestSeqRef = useRef<number>(0);

  const loadWorkspaceScoped = useCallback(
    async (workspaceId: string, seq: number) => {
      if (!workspaceId) {
        if (seq === requestSeqRef.current) {
          setProjects([]);
          setTasks([]);
        }
        return;
      }
      const [projList, taskList] = await Promise.all([
        apiClient.listProjects(workspaceId),
        apiClient.listTasks({ workspaceId }),
      ]);
      if (seq === requestSeqRef.current) {
        setProjects(projList);
        setTasks(taskList);
      }
    },
    [],
  );

  const refreshAll = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const [caps, me, wsList] = await Promise.all([
        apiClient.getCapabilities(),
        apiClient.getAuthMe(),
        apiClient.listWorkspaces(),
      ]);
      if (seq !== requestSeqRef.current) return;
      setCapabilities(caps);
      setPrincipal(me);
      setWorkspaces(wsList);

      const resolvedWorkspaceId =
        wsList.find((w) => w.id === activeWorkspaceIdRef.current)?.id ??
        wsList.find((w) => w.status === 'ACTIVE')?.id ??
        wsList[0]?.id ??
        '';

      activeWorkspaceIdRef.current = resolvedWorkspaceId;
      setActiveWorkspaceIdState(resolvedWorkspaceId);
      await loadWorkspaceScoped(resolvedWorkspaceId, seq);
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to load ForgePilot workspace data.',
        );
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [loadWorkspaceScoped]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const setActiveWorkspaceId = useCallback(
    (id: string) => {
      const seq = ++requestSeqRef.current;
      activeWorkspaceIdRef.current = id;
      setActiveWorkspaceIdState(id);
      setLoading(true);
      setError(null);
      void loadWorkspaceScoped(id, seq)
        .catch((err) => {
          if (seq === requestSeqRef.current) {
            setError(
              err instanceof Error ? err.message : 'Failed to switch workspace.',
            );
          }
        })
        .finally(() => {
          if (seq === requestSeqRef.current) {
            setLoading(false);
          }
        });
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
