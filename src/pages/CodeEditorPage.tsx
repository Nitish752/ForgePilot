import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type {
  EngineeringTask,
  Repository,
  RepositoryTreeNode,
} from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import {
  Button,
  EmptyState,
  ErrorBanner,
  PageHeader,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';
import { useRouter } from '../context/RouterContext.tsx';

function flattenFiles(nodes: RepositoryTreeNode[]): string[] {
  const paths: string[] = [];
  for (const n of nodes) {
    if (n.type === 'file') paths.push(n.path);
    if (n.children) paths.push(...flattenFiles(n.children));
  }
  return paths;
}

export function CodeEditorPage() {
  const { activeWorkspaceId } = useAppData();
  const { navigate } = useRouter();

  const [repos, setRepos] = useState<Repository[]>([]);
  const [tasks, setTasks] = useState<EngineeringTask[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [filePaths, setFilePaths] = useState<string[]>([]);
  const [selectedPath, setSelectedPath] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [summary, setSummary] = useState('Proposed workspace edit via Code Editor');
  const [loading, setLoading] = useState(true);
  const [staging, setStaging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [repoList, taskList] = await Promise.all([
        apiClient.listRepositories({ workspaceId: activeWorkspaceId }),
        apiClient.listTasks({ workspaceId: activeWorkspaceId }),
      ]);
      setRepos(repoList);
      setTasks(taskList);
      setSelectedRepoId((prev) =>
        repoList.some((r) => r.id === prev) ? prev : (repoList[0]?.id ?? ''),
      );
      setSelectedTaskId((prev) =>
        taskList.some((t) => t.id === prev) ? prev : (taskList[0]?.id ?? ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load code editor workspace.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selectedRepoId) {
      setFilePaths([]);
      setSelectedPath('');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const tree = await apiClient.getRepoTree(selectedRepoId);
        if (cancelled) return;
        const flat = flattenFiles(tree);
        setFilePaths(flat);
        setSelectedPath(flat[0] ?? '');
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load files.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedRepoId]);

  useEffect(() => {
    if (!selectedRepoId || !selectedPath) return;
    let cancelled = false;
    (async () => {
      try {
        const file = await apiClient.readRepoFile(selectedRepoId, selectedPath);
        if (cancelled) return;
        setOriginalContent(file.content);
        setDraftContent(file.content);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to read file.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedRepoId, selectedPath]);

  const isDirty = draftContent !== originalContent;

  const handleStagePatch = async () => {
    if (!selectedTaskId || !selectedPath) return;
    setStaging(true);
    setError(null);
    setNotice(null);
    try {
      const patch = await apiClient.stageDraftPatch({
        taskId: selectedTaskId,
        relativePath: selectedPath,
        afterContent: draftContent,
        summary: summary.trim() || 'Proposed file modification',
      });
      setNotice(
        `Staged proposed patch ${patch.id} (${patch.status}). Review the unified diff before applying.`,
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to stage proposed patch.');
    } finally {
      setStaging(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Code Editor &amp; Patch Stager"
        description="Edit indexed repository files in a lightweight monospace workspace and stage proposed unified patches for diff review before any file mutation occurs."
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate('/diffs')}>
            Open Diff Viewer
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}
      {notice ? (
        <Surface className="px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <Button variant="secondary" size="sm" onClick={() => navigate('/diffs')}>
            Inspect Diff
          </Button>
        </Surface>
      ) : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={5} />
        </Surface>
      ) : repos.length === 0 ? (
        <Surface>
          <EmptyState
            title="No repository loaded"
            description="Onboard a sample repository or upload a ZIP archive in Repo Explorer to edit files."
            action={
              <Button onClick={() => navigate('/repositories/explorer')}>
                Go to Repo Explorer
              </Button>
            }
          />
        </Surface>
      ) : (
        <Surface className="overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 bg-slate-50 dark:bg-[#0D131F]">
            <select
              aria-label="Repository"
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="md:col-span-3 h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            >
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>

            <select
              aria-label="File path"
              value={selectedPath}
              onChange={(e) => setSelectedPath(e.target.value)}
              className="md:col-span-4 h-9 px-2.5 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            >
              {filePaths.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label="Associated task"
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="md:col-span-5 h-9 px-2.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 truncate"
            >
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  Task: {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="font-mono text-slate-600 dark:text-slate-400">
                {selectedPath} · {draftContent.split('\n').length} lines ·{' '}
                {isDirty ? (
                  <span className="text-amber-700 dark:text-amber-400 font-medium">
                    Unsaved draft changes
                  </span>
                ) : (
                  <span>Clean</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {isDirty ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDraftContent(originalContent)}
                  >
                    Revert
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  disabled={!isDirty || staging || !selectedTaskId}
                  onClick={handleStagePatch}
                >
                  <Save className="w-3.5 h-3.5" />
                  {staging ? 'Staging...' : 'Stage Proposed Patch'}
                </Button>
              </div>
            </div>

            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Patch summary"
              className="w-full h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
            />

            <textarea
              value={draftContent}
              onChange={(e) => setDraftContent(e.target.value)}
              spellCheck={false}
              rows={22}
              aria-label="Code editor content"
              className="w-full p-4 rounded-lg font-mono text-xs leading-5 bg-slate-50 dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </Surface>
      )}
    </div>
  );
}
