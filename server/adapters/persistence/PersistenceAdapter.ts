import type {
  EngineeringTask,
  PersistenceMode,
  Project,
  TaskDependency,
  Workspace,
} from '../../../shared/types/domain.ts';

export interface TaskFilter {
  workspaceId?: string;
  projectId?: string;
  status?: string;
  riskLevel?: string;
  search?: string;
}

export interface PersistenceAdapter {
  readonly mode: PersistenceMode;
  readonly isEphemeral: boolean;

  listWorkspaces(ownerId: string): Promise<Workspace[]>;
  getWorkspaceById(workspaceId: string): Promise<Workspace | null>;
  saveWorkspace(workspace: Workspace): Promise<Workspace>;

  listProjects(workspaceId: string): Promise<Project[]>;
  getProjectById(projectId: string): Promise<Project | null>;
  saveProject(project: Project): Promise<Project>;

  listTasks(filter: TaskFilter): Promise<EngineeringTask[]>;
  getTaskById(taskId: string): Promise<EngineeringTask | null>;
  saveTask(task: EngineeringTask): Promise<EngineeringTask>;

  listDependenciesByProject(projectId: string): Promise<TaskDependency[]>;
  listDependenciesByTask(taskId: string): Promise<TaskDependency[]>;
  saveDependency(dependency: TaskDependency): Promise<TaskDependency>;

  resetDemoSeed(): Promise<void>;
}
