import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderPlus, ShieldCheck, Upload } from 'lucide-react';
import type {
  Repository,
  RepositoryFile,
  RepositoryTreeNode,
} from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import { FileTree } from '../components/code/FileTree.tsx';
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

function firstFilePath(nodes: RepositoryTreeNode[]): string | null {
  for (const node of nodes) {
    if (node.type === 'file') return node.path;
    if (node.children) {
      const found = firstFilePath(node.children);
      if (found) return found;
    }
  }
  return null;
}

export function RepoExplorerPage() {
  const { activeWorkspaceId, projects, refresh } = useAppData();
  const { navigate } = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string>('');
  const [tree, setTree] = useState<RepositoryTreeNode[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<RepositoryFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const loadRepos = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listRepositories({ workspaceId: activeWorkspaceId });
      setRepos(list);
      setSelectedRepoId((prev) =>
        list.some((r) => r.id === prev) ? prev : (list[0]?.id ?? ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load repositories.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void loadRepos();
  }, [loadRepos]);

  useEffect(() => {
    if (!selectedRepoId) {
      setTree([]);
      setSelectedPath(null);
      setActiveFile(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const nodes = await apiClient.getRepoTree(selectedRepoId);
        if (cancelled) return;
        setTree(nodes);
        const initial = firstFilePath(nodes);
        setSelectedPath(initial);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load file tree.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedRepoId]);

  useEffect(() => {
    if (!selectedRepoId || !selectedPath) {
      setActiveFile(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const file = await apiClient.readRepoFile(selectedRepoId, selectedPath);
        if (!cancelled) setActiveFile(file);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load file content.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedRepoId, selectedPath]);

  const activeRepo = repos.find((r) => r.id === selectedRepoId) ?? null;

  const handleOnboardSample = async () => {
    const project = projects[0];
    if (!activeWorkspaceId || !project) {
      setError('Create a project first before onboarding a sample repository.');
      return;
    }
    setBusy(true);
    setError(null);
    setUploadNotice(null);
    try {
      const created = await apiClient.onboardSampleRepo({
        workspaceId: activeWorkspaceId,
        projectId: project.id,
        name: `forgepilot-sample-${repos.length + 1}`,
      });
      await loadRepos();
      await refresh();
      setSelectedRepoId(created.id);
      setUploadNotice(`Onboarded sample repository "${created.name}" (${created.fileCount} files).`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to onboard sample repo.');
    } finally {
      setBusy(false);
    }
  };

  const handleZipSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const project = projects[0];
    if (!activeWorkspaceId || !project) {
      setError('Create a project first before uploading a repository archive.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('ZIP archive exceeds the 15 MB ingestion limit.');
      return;
    }

    setBusy(true);
    setError(null);
    setUploadNotice(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      }
      const zipBase64 = btoa(binary);
      const repoName = file.name.replace(/\.zip$/i, '') || 'uploaded-repo';
      const result = await apiClient.uploadZipRepo({
        workspaceId: activeWorkspaceId,
        projectId: project.id,
        name: repoName,
        zipBase64,
      });
      await loadRepos();
      await refresh();
      setSelectedRepoId(result.repository.id);
      setUploadNotice(
        `Ingested "${result.repository.name}": ${result.repository.fileCount} files indexed, ${result.repository.excludedFiles.length} excluded, ${result.securitySignals.length} security signal(s) logged.`,
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to ingest ZIP archive.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repository Explorer"
        description="Inspect indexed repository trees, view source files with line numbers, and upload ZIP archives through ForgePilot's sensitive-file and path-traversal exclusion policy."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".zip,application/zip"
              className="hidden"
              onChange={handleZipSelect}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload ZIP
            </Button>
            <Button size="sm" disabled={busy} onClick={handleOnboardSample}>
              <FolderPlus className="w-3.5 h-3.5" />
              Onboard Sample Repo
            </Button>
          </div>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadRepos} /> : null}
      {uploadNotice ? (
        <Surface className="px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/20">
          {uploadNotice}
        </Surface>
      ) : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={5} />
        </Surface>
      ) : repos.length === 0 ? (
        <Surface>
          <EmptyState
            title="No repositories indexed yet"
            description="Onboard the bundled forgepilot-sample-ledger codebase or upload a ZIP archive to activate static repository intelligence."
            action={
              <Button onClick={handleOnboardSample} disabled={busy}>
                Onboard Sample Repository
              </Button>
            }
          />
        </Surface>
      ) : (
        <>
          <Surface className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor="repo-explorer-select"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Repository
              </label>
              <select
                id="repo-explorer-select"
                value={selectedRepoId}
                onChange={(e) => setSelectedRepoId(e.target.value)}
                className="h-9 px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700"
              >
                {repos.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.sourceType})
                  </option>
                ))}
              </select>
              {activeRepo ? (
                <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                  {activeRepo.fileCount} files · {activeRepo.excludedFiles.length} excluded ·{' '}
                  {(activeRepo.analysis.totalBytes / 1024).toFixed(1)} KB
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate('/repositories/analysis')}
              >
                View Static Analysis
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/code')}>
                Open in Code Editor
              </Button>
            </div>
          </Surface>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Surface className="lg:col-span-4 p-3 max-h-[600px] overflow-y-auto">
              <div className="px-2 pb-2 mb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                File Tree
              </div>
              <FileTree
                nodes={tree}
                selectedPath={selectedPath}
                onSelectFile={setSelectedPath}
              />
            </Surface>

            <Surface className="lg:col-span-8 overflow-hidden flex flex-col max-h-[600px]">
              {activeFile ? (
                <>
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 dark:bg-[#0D131F]">
                    <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {activeFile.relativePath}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      {activeFile.language} · {activeFile.sizeBytes} bytes · sha256{' '}
                      {activeFile.sha256.slice(0, 10)}
                    </span>
                  </div>
                  <div className="flex-1 overflow-auto font-mono text-xs leading-5 py-2 bg-white dark:bg-[#0B0F17]">
                    {activeFile.content.split('\n').map((line, idx) => (
                      <div
                        key={idx}
                        className="flex px-3 hover:bg-slate-50 dark:hover:bg-slate-900/60"
                      >
                        <span className="w-10 shrink-0 select-none text-right pr-3 text-slate-400 dark:text-slate-600 tabular-nums">
                          {idx + 1}
                        </span>
                        <pre className="whitespace-pre text-slate-800 dark:text-slate-200">
                          {line}
                        </pre>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="p-8 text-sm text-slate-500 dark:text-slate-400">
                  Select a file from the tree to inspect its contents.
                </div>
              )}
            </Surface>
          </div>

          {activeRepo ? (
            <Surface className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Ingestion Security &amp; Exclusion Audit
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                ForgePilot rejects ZIP Slip path traversal, symlinks, `.env*` secrets (allowing
                `.env.example`), private keys (`.pem`, `.key`), binaries, and archives exceeding 15
                MB compressed / 50 MB uncompressed / 50:1 compression ratio.
              </p>
              {activeRepo.excludedFiles.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  No files were excluded during ingestion of this repository.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
                  {activeRepo.excludedFiles.map((ex, i) => (
                    <div
                      key={`${ex.relativePath}-${i}`}
                      className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono text-red-700 dark:text-red-400">
                        {ex.relativePath}
                      </span>
                      <span className="text-slate-600 dark:text-slate-400">{ex.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </Surface>
          ) : null}
        </>
      )}
    </div>
  );
}
