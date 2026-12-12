import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import type { Repository, RepoSearchMatch } from '../../shared/types/domain.ts';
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

export function RepoAnalysisPage() {
  const { activeWorkspaceId } = useAppData();
  const { navigate } = useRouter();
  const [repos, setRepos] = useState<Repository[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState('aggregate');
  const [isRegex, setIsRegex] = useState(false);
  const [pathPrefix, setPathPrefix] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<RepoSearchMatch[] | null>(null);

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
      setError(err instanceof Error ? err.message : 'Failed to load repository analysis.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void loadRepos();
  }, [loadRepos]);

  const activeRepo = repos.find((r) => r.id === selectedRepoId) ?? null;

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRepoId || !query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      const results = await apiClient.searchRepository(selectedRepoId, {
        query: query.trim(),
        isRegex,
        caseSensitive: false,
        pathPrefix: pathPrefix.trim() || undefined,
        maxResults: 30,
      });
      setMatches(results);
    } catch (err) {
      setSearchError(
        err instanceof ApiClientError ? err.message : 'Repository context search failed.',
      );
      setMatches(null);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repository Intelligence &amp; Static Analysis"
        description="Deterministic language breakdown, framework detection, dependency manifests, import relationships, and ReDoS-safe keyword/regex context retrieval."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate('/repositories/explorer')}
          >
            Open Explorer
          </Button>
        }
      />

      {error ? <ErrorBanner message={error} onRetry={loadRepos} /> : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={5} />
        </Surface>
      ) : !activeRepo ? (
        <Surface>
          <EmptyState
            title="No repository available for analysis"
            description="Onboard a sample repository or upload a ZIP archive in Repo Explorer first."
            action={
              <Button onClick={() => navigate('/repositories/explorer')}>
                Go to Repo Explorer
              </Button>
            }
          />
        </Surface>
      ) : (
        <>
          <Surface className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label
                htmlFor="analysis-repo-select"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Repository
              </label>
              <select
                id="analysis-repo-select"
                value={selectedRepoId}
                onChange={(e) => {
                  setSelectedRepoId(e.target.value);
                  setMatches(null);
                }}
                className="h-9 px-3 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700"
              >
                {repos.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-mono">
              Mode: {activeRepo.analysis.analysisMode} · {activeRepo.analysis.totalFiles} files
            </div>
          </Surface>

          {/* Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Surface className="p-5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Indexed Files</div>
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {activeRepo.analysis.totalFiles}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {activeRepo.analysis.excludedCount} excluded by policy
              </div>
            </Surface>
            <Surface className="p-5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Frameworks</div>
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {activeRepo.analysis.frameworks.length}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {activeRepo.analysis.frameworks.join(' · ') || 'None detected'}
              </div>
            </Surface>
            <Surface className="p-5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Dependencies</div>
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {activeRepo.analysis.dependencies.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Parsed from manifest files
              </div>
            </Surface>
            <Surface className="p-5 space-y-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Entry Points</div>
              <div className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {activeRepo.analysis.entryPoints.length}
              </div>
              <div className="text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                {activeRepo.analysis.entryPoints[0] ?? 'Not detected'}
              </div>
            </Surface>
          </div>

          {/* Language Composition & README */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface className="p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Language Breakdown
              </h2>
              <div className="space-y-3">
                {activeRepo.analysis.languages.map((lang) => (
                  <div key={lang.language} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {lang.language}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {lang.files} files · {lang.percent}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-sky-600 dark:bg-sky-500"
                        style={{ width: `${Math.max(lang.percent, 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Surface>

            <Surface className="p-5 space-y-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Documentation &amp; Entry Points
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeRepo.analysis.readmeSummary || 'No README summary detected.'}
              </p>
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Detected Entry Points
                </div>
                <div className="space-y-1">
                  {activeRepo.analysis.entryPoints.map((ep) => (
                    <div
                      key={ep}
                      className="text-xs font-mono text-slate-800 dark:text-slate-200"
                    >
                      {ep}
                    </div>
                  ))}
                </div>
              </div>
            </Surface>
          </div>

          {/* Interactive Context Search */}
          <Surface className="p-5 space-y-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Context Retrieval Search (Keyword &amp; ReDoS-Guarded Regex)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Searches indexed repository files with bounded context lines and catastrophic
                backtracking protection.
              </p>
            </div>
            <form onSubmit={handleSearch} className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search identifier, symbol, or regex..."
                className="md:col-span-5 h-9 px-3 rounded-lg text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                value={pathPrefix}
                onChange={(e) => setPathPrefix(e.target.value)}
                placeholder="Optional path prefix (e.g. src/)"
                className="md:col-span-3 h-9 px-3 rounded-lg text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              />
              <label className="md:col-span-2 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isRegex}
                  onChange={(e) => setIsRegex(e.target.checked)}
                />
                Regex mode
              </label>
              <Button type="submit" size="sm" disabled={searching} className="md:col-span-2">
                <Search className="w-3.5 h-3.5" />
                {searching ? 'Searching...' : 'Search'}
              </Button>
            </form>

            {searchError ? <ErrorBanner message={searchError} /> : null}

            {matches !== null ? (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {matches.length} match(es)
                </div>
                {matches.length === 0 ? (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    No matching lines found.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {matches.map((m, i) => (
                      <div key={`${m.relativePath}-${m.lineNumber}-${i}`} className="py-2.5 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-medium text-sky-700 dark:text-sky-400">
                            {m.relativePath}:{m.lineNumber}
                          </span>
                          <span className="font-mono tabular-nums text-slate-400">
                            score {m.score}
                          </span>
                        </div>
                        <pre className="text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto bg-slate-50 dark:bg-slate-900/70 px-3 py-1.5 rounded">
                          {m.lineText}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </Surface>

          {/* Dependencies & Import Graph */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Surface className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Dependency Inventory
              </h2>
              {activeRepo.analysis.dependencies.length === 0 ? (
                <div className="text-xs text-slate-500">No dependencies parsed.</div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeRepo.analysis.dependencies.map((dep) => (
                    <div
                      key={`${dep.scope}-${dep.name}`}
                      className="py-2 flex items-center justify-between text-xs"
                    >
                      <span className="font-mono text-slate-900 dark:text-slate-100">
                        {dep.name}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400">
                        {dep.version} · {dep.scope}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Surface>

            <Surface className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Static Import Relationships
              </h2>
              {activeRepo.analysis.fileRelationships.length === 0 ? (
                <div className="text-xs text-slate-500">No internal import edges detected.</div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeRepo.analysis.fileRelationships.map((edge) => (
                    <div key={edge.source} className="py-2 space-y-1 text-xs">
                      <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                        {edge.source}
                      </div>
                      <div className="font-mono text-slate-500 dark:text-slate-400">
                        imports: {edge.targets.join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Surface>
          </div>
        </>
      )}
    </div>
  );
}
