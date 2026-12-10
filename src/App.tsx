import { AppShell } from './components/layout/AppShell.tsx';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import { Button, Surface } from './components/ui/Primitives.tsx';
import { AppDataProvider } from './context/AppDataContext.tsx';
import { RouterProvider, useRouter } from './context/RouterContext.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import { ActivityTimelinePage } from './pages/ActivityTimelinePage.tsx';
import { ApprovalsPage } from './pages/ApprovalsPage.tsx';
import { BenchmarkReportsPage } from './pages/BenchmarkReportsPage.tsx';
import { CodeEditorPage } from './pages/CodeEditorPage.tsx';
import { CodeReviewPage } from './pages/CodeReviewPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DiffViewerPage } from './pages/DiffViewerPage.tsx';
import { EvaluationCenterPage } from './pages/EvaluationCenterPage.tsx';
import { ExecutionHistoryPage } from './pages/ExecutionHistoryPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LLMOpsDashboardPage } from './pages/LLMOpsDashboardPage.tsx';
import { ModelRegistryPage } from './pages/ModelRegistryPage.tsx';
import { ObservabilityPage } from './pages/ObservabilityPage.tsx';
import { OrchestrationPage } from './pages/OrchestrationPage.tsx';
import { PermissionsPage } from './pages/PermissionsPage.tsx';
import { PlanningPage } from './pages/PlanningPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';
import { PromptManagementPage } from './pages/PromptManagementPage.tsx';
import { RepoAnalysisPage } from './pages/RepoAnalysisPage.tsx';
import { RepoExplorerPage } from './pages/RepoExplorerPage.tsx';
import { SecurityFindingsPage } from './pages/SecurityFindingsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { TaskDetailsPage } from './pages/TaskDetailsPage.tsx';
import { TasksPage } from './pages/TasksPage.tsx';
import { TestResultsPage } from './pages/TestResultsPage.tsx';
import { WorkspacesPage } from './pages/WorkspacesPage.tsx';

function RouteView() {
  const { route, navigate } = useRouter();

  switch (route.name) {
    case 'landing':
      return <LandingPage />;
    case 'dashboard':
      return <DashboardPage />;
    case 'workspaces':
      return <WorkspacesPage />;
    case 'projects':
      return <ProjectsPage />;
    case 'repo-explorer':
      return <RepoExplorerPage />;
    case 'repo-analysis':
      return <RepoAnalysisPage />;
    case 'tasks':
      return <TasksPage />;
    case 'task-details':
      return <TaskDetailsPage taskId={route.taskId} />;
    case 'orchestration':
      return <OrchestrationPage />;
    case 'timeline':
      return <ActivityTimelinePage />;
    case 'planning':
      return <PlanningPage />;
    case 'approvals':
      return <ApprovalsPage />;
    case 'code-editor':
      return <CodeEditorPage />;
    case 'diffs':
      return <DiffViewerPage />;
    case 'tests':
      return <TestResultsPage />;
    case 'reviews':
      return <CodeReviewPage />;
    case 'security':
      return <SecurityFindingsPage />;
    case 'models':
      return <ModelRegistryPage />;
    case 'prompts':
      return <PromptManagementPage />;
    case 'llmops':
      return <LLMOpsDashboardPage />;
    case 'evaluations':
      return <EvaluationCenterPage />;
    case 'benchmarks':
      return <BenchmarkReportsPage />;
    case 'observability':
      return <ObservabilityPage />;
    case 'history':
      return <ExecutionHistoryPage />;
    case 'permissions':
      return <PermissionsPage />;
    case 'settings':
      return <SettingsPage />;
    case 'not-found':
      return (
        <Surface className="p-8 max-w-lg mx-auto my-12 text-center space-y-4">
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            404 · {route.path}
          </div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            Screen Not Found
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            This path does not match any of ForgePilot&apos;s 26 implemented platform screens.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
            <Button variant="secondary" onClick={() => navigate('/')}>
              Overview
            </Button>
          </div>
        </Surface>
      );
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <RouterProvider>
          <AppDataProvider>
            <AppShell>
              <RouteView />
            </AppShell>
          </AppDataProvider>
        </RouterProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
