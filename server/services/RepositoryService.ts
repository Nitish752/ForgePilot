import crypto from 'crypto';
import { unzipSync } from 'fflate';
import {
  notFoundError,
  validationError,
} from '../../shared/errors/ForgePilotError.ts';
import type {
  DependencyEntry,
  ExcludedFileRecord,
  Principal,
  RepoSearchMatch,
  Repository,
  RepositoryAnalysis,
  RepositoryFile,
  RepositoryTreeNode,
} from '../../shared/types/domain.ts';
import {
  SAMPLE_REPOSITORY_FILES,
  SAMPLE_REPOSITORY_NAME,
} from '../fixtures/sampleRepository.ts';
import {
  ARCHIVE_LIMITS,
  evaluateArchiveEntryPath,
  isLikelyBinaryBuffer,
} from '../security/SensitiveFilePolicy.ts';
import { scanForPromptInjection, scanForSecrets } from '../security/SecretScanner.ts';
import type { ProjectService } from './ProjectService.ts';
import type { WorkspaceService } from './WorkspaceService.ts';

const EXTENSION_LANGUAGE_MAP: Record<string, string> = {
  ts: 'TypeScript',
  tsx: 'TypeScript',
  js: 'JavaScript',
  jsx: 'JavaScript',
  mjs: 'JavaScript',
  json: 'JSON',
  md: 'Markdown',
  css: 'CSS',
  html: 'HTML',
  yml: 'YAML',
  yaml: 'YAML',
  py: 'Python',
  go: 'Go',
  rs: 'Rust',
  sql: 'SQL',
  sh: 'Shell',
};

export function detectLanguage(relativePath: string): string {
  const ext = relativePath.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_LANGUAGE_MAP[ext] ?? 'Plain Text';
}

export function extractImports(content: string): string[] {
  const results = new Set<string>();
  const regex = /(?:import\s+[^'"]*from\s+|require\()\s*['"]([^'"]+)['"]/g;
  let match: RegExpExecArray | null = null;
  while ((match = regex.exec(content)) !== null) {
    results.add(match[1]);
  }
  return Array.from(results);
}

export function buildFileTree(files: RepositoryFile[]): RepositoryTreeNode[] {
  interface MutableNode {
    name: string;
    path: string;
    type: 'dir' | 'file';
    language?: string;
    sizeBytes?: number;
    childrenMap?: Map<string, MutableNode>;
  }

  const root = new Map<string, MutableNode>();

  for (const file of files) {
    const parts = file.relativePath.split('/');
    let currentMap = root;
    let currentPath = '';

    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      const isLeaf = i === parts.length - 1;

      if (!currentMap.has(part)) {
        currentMap.set(part, {
          name: part,
          path: currentPath,
          type: isLeaf ? 'file' : 'dir',
          ...(isLeaf
            ? { language: file.language, sizeBytes: file.sizeBytes }
            : { childrenMap: new Map<string, MutableNode>() }),
        });
      }

      const node = currentMap.get(part)!;
      if (!isLeaf && node.childrenMap) {
        currentMap = node.childrenMap;
      }
    }
  }

  const finalize = (map: Map<string, MutableNode>): RepositoryTreeNode[] => {
    return Array.from(map.values())
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
        return a.name.localeCompare(b.name);
      })
      .map((node) => ({
        name: node.name,
        path: node.path,
        type: node.type,
        ...(node.language ? { language: node.language } : {}),
        ...(node.sizeBytes !== undefined ? { sizeBytes: node.sizeBytes } : {}),
        ...(node.childrenMap ? { children: finalize(node.childrenMap) } : {}),
      }));
  };

  return finalize(root);
}

export function analyzeRepositoryFiles(
  repoId: string,
  files: RepositoryFile[],
  excludedCount: number,
): RepositoryAnalysis {
  const langStats = new Map<string, { files: number; bytes: number }>();
  let totalBytes = 0;

  for (const f of files) {
    totalBytes += f.sizeBytes;
    const prev = langStats.get(f.language) ?? { files: 0, bytes: 0 };
    langStats.set(f.language, {
      files: prev.files + 1,
      bytes: prev.bytes + f.sizeBytes,
    });
  }

  const languages = Array.from(langStats.entries())
    .map(([language, stats]) => ({
      language,
      files: stats.files,
      bytes: stats.bytes,
      percent: totalBytes > 0 ? Math.round((stats.bytes / totalBytes) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes);

  const dependencies: DependencyEntry[] = [];
  const frameworks = new Set<string>();
  const entryPoints = new Set<string>();

  const pkgFile = files.find((f) => f.relativePath === 'package.json');
  if (pkgFile) {
    try {
      const parsed = JSON.parse(pkgFile.content) as {
        main?: string;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      if (typeof parsed.main === 'string') entryPoints.add(parsed.main);

      for (const [name, version] of Object.entries(parsed.dependencies ?? {})) {
        dependencies.push({ name, version, scope: 'runtime' });
      }
      for (const [name, version] of Object.entries(parsed.devDependencies ?? {})) {
        dependencies.push({ name, version, scope: 'dev' });
      }

      const depNames = new Set(dependencies.map((d) => d.name));
      if (depNames.has('react')) frameworks.add('React');
      if (depNames.has('express')) frameworks.add('Express');
      if (depNames.has('vite')) frameworks.add('Vite');
      if (depNames.has('tailwindcss')) frameworks.add('Tailwind CSS');
      if (depNames.has('vitest')) frameworks.add('Vitest');
      if (depNames.has('zod')) frameworks.add('Zod');
      if (depNames.has('typescript')) frameworks.add('TypeScript');
    } catch {
      // Malformed package.json ignored safely
    }
  }

  for (const f of files) {
    if (
      /^(src\/)?(index|main|server|app)\.(ts|tsx|js|jsx|py|go)$/.test(f.relativePath) ||
      f.relativePath === 'index.html'
    ) {
      entryPoints.add(f.relativePath);
    }
  }

  const readme = files.find((f) => /^readme\.md$/i.test(f.relativePath));
  const readmeSummary = readme
    ? readme.content
        .split('\n')
        .filter((line) => line.trim().length > 0)
        .slice(0, 6)
        .join(' ')
        .slice(0, 360)
    : 'No README.md present in repository.';

  const architectureDocs = files
    .filter((f) => /^docs\/.*\.md$/i.test(f.relativePath))
    .map((f) => f.relativePath);

  const fileRelationships = files
    .filter((f) => f.imports.length > 0)
    .map((f) => ({ source: f.relativePath, targets: f.imports }));

  return {
    repoId,
    languages,
    frameworks: Array.from(frameworks),
    dependencies,
    entryPoints: Array.from(entryPoints),
    readmeSummary,
    architectureDocs,
    fileRelationships,
    totalFiles: files.length,
    totalBytes,
    excludedCount,
    analysisMode: 'STATIC_DETERMINISTIC',
    analyzedAt: new Date().toISOString(),
  };
}

export interface RepositorySecuritySignal {
  category: 'SECRET' | 'INJECTION' | 'EXCLUDED_FILE';
  title: string;
  evidence: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

export class RepositoryService {
  private repos = new Map<string, Repository>();
  private filesByRepo = new Map<string, Map<string, RepositoryFile>>();

  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly projectService: ProjectService,
  ) {
    this.seedInitialSample();
  }

  private seedInitialSample(): void {
    const now = new Date().toISOString();
    const repoId = 'repo_demo_ledger';
    const fileMap = new Map<string, RepositoryFile>();

    for (const spec of SAMPLE_REPOSITORY_FILES) {
      const buf = Buffer.from(spec.content, 'utf8');
      const file: RepositoryFile = {
        id: `file_${crypto.randomBytes(5).toString('hex')}`,
        repoId,
        workspaceId: 'ws_demo_primary',
        relativePath: spec.relativePath,
        language: detectLanguage(spec.relativePath),
        sizeBytes: buf.byteLength,
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        content: spec.content,
        imports: extractImports(spec.content),
        updatedAt: now,
      };
      fileMap.set(file.relativePath, file);
    }

    const fileList = Array.from(fileMap.values());
    const analysis = analyzeRepositoryFiles(repoId, fileList, 0);

    const repo: Repository = {
      id: repoId,
      schemaVersion: 1,
      workspaceId: 'ws_demo_primary',
      projectId: 'proj_demo_ledger',
      name: SAMPLE_REPOSITORY_NAME,
      sourceType: 'SAMPLE',
      fileCount: fileList.length,
      excludedFiles: [],
      analysis,
      createdAt: now,
      updatedAt: now,
      createdBy: 'preview_local_owner',
    };

    this.repos.set(repoId, repo);
    this.filesByRepo.set(repoId, fileMap);
  }

  public resetDemoSeed(): void {
    this.repos.clear();
    this.filesByRepo.clear();
    this.seedInitialSample();
  }

  public async list(
    principal: Principal,
    filter?: { workspaceId?: string; projectId?: string },
  ): Promise<Repository[]> {
    const workspaces = await this.workspaceService.list(principal);
    const allowedWs = new Set(workspaces.map((w) => w.id));

    return Array.from(this.repos.values())
      .filter((repo) => {
        if (!allowedWs.has(repo.workspaceId)) return false;
        if (filter?.workspaceId && repo.workspaceId !== filter.workspaceId) return false;
        if (filter?.projectId && repo.projectId !== filter.projectId) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  public async getAuthorized(
    repoId: string,
    principal: Principal,
  ): Promise<Repository> {
    const repo = this.repos.get(repoId);
    if (!repo) {
      throw notFoundError('Repository', repoId);
    }
    await this.workspaceService.getAuthorized(repo.workspaceId, principal);
    return repo;
  }

  public async onboardSample(
    workspaceId: string,
    projectId: string,
    name: string | undefined,
    principal: Principal,
  ): Promise<Repository> {
    await this.workspaceService.getAuthorized(workspaceId, principal);
    const project = await this.projectService.getAuthorized(projectId, principal);
    if (project.workspaceId !== workspaceId) {
      throw validationError('Project does not belong to specified workspace.');
    }

    const now = new Date().toISOString();
    const repoId = `repo_${crypto.randomBytes(6).toString('hex')}`;
    const fileMap = new Map<string, RepositoryFile>();

    for (const spec of SAMPLE_REPOSITORY_FILES) {
      const buf = Buffer.from(spec.content, 'utf8');
      const file: RepositoryFile = {
        id: `file_${crypto.randomBytes(5).toString('hex')}`,
        repoId,
        workspaceId,
        relativePath: spec.relativePath,
        language: detectLanguage(spec.relativePath),
        sizeBytes: buf.byteLength,
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        content: spec.content,
        imports: extractImports(spec.content),
        updatedAt: now,
      };
      fileMap.set(file.relativePath, file);
    }

    const fileList = Array.from(fileMap.values());
    const repo: Repository = {
      id: repoId,
      schemaVersion: 1,
      workspaceId,
      projectId,
      name: name ?? `${SAMPLE_REPOSITORY_NAME}-${repoId.slice(-4)}`,
      sourceType: 'SAMPLE',
      fileCount: fileList.length,
      excludedFiles: [],
      analysis: analyzeRepositoryFiles(repoId, fileList, 0),
      createdAt: now,
      updatedAt: now,
      createdBy: principal.userId,
    };

    this.repos.set(repoId, repo);
    this.filesByRepo.set(repoId, fileMap);
    return repo;
  }

  public async uploadZipArchive(
    workspaceId: string,
    projectId: string,
    name: string,
    zipBuffer: Buffer,
    principal: Principal,
  ): Promise<{ repository: Repository; securitySignals: RepositorySecuritySignal[] }> {
    await this.workspaceService.getAuthorized(workspaceId, principal);
    const project = await this.projectService.getAuthorized(projectId, principal);
    if (project.workspaceId !== workspaceId) {
      throw validationError('Project does not belong to specified workspace.');
    }

    if (zipBuffer.byteLength === 0) {
      throw validationError('Uploaded ZIP archive is empty.');
    }
    if (zipBuffer.byteLength > ARCHIVE_LIMITS.maxCompressedBytes) {
      throw validationError(
        `Archive exceeds maximum compressed size (${ARCHIVE_LIMITS.maxCompressedBytes} bytes).`,
      );
    }

    let entryCount = 0;
    let preDecompressTotal = 0;
    const preExcluded: ExcludedFileRecord[] = [];
    const preSignals: RepositorySecuritySignal[] = [];

    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(new Uint8Array(zipBuffer), {
        filter(file) {
          entryCount += 1;
          if (entryCount > ARCHIVE_LIMITS.maxFiles) {
            return false;
          }
          if (file.name.endsWith('/')) {
            return false;
          }
          const verdict = evaluateArchiveEntryPath(file.name);
          if (!verdict.allowed) {
            preExcluded.push({
              relativePath: file.name,
              reason: verdict.reason ?? 'Excluded by SensitiveFilePolicy',
            });
            preSignals.push({
              category: 'EXCLUDED_FILE',
              title: `Excluded archive entry: ${file.name}`,
              evidence: verdict.reason ?? 'Policy exclusion',
              severity: verdict.reason?.includes('traversal') ? 'CRITICAL' : 'HIGH',
            });
            return false;
          }
          if (file.size > ARCHIVE_LIMITS.maxSingleFileBytes) {
            preExcluded.push({
              relativePath: verdict.normalizedPath,
              reason: 'Exceeds 512 KB single-file limit',
            });
            return false;
          }
          preDecompressTotal += file.size;
          if (preDecompressTotal > ARCHIVE_LIMITS.maxUncompressedBytes) {
            return false;
          }
          return true;
        },
      });
    } catch {
      throw validationError('Uploaded file is not a valid ZIP archive.');
    }

    if (entryCount > ARCHIVE_LIMITS.maxFiles) {
      throw validationError(
        `Archive contains ${entryCount} entries, exceeding cap of ${ARCHIVE_LIMITS.maxFiles}.`,
      );
    }
    if (preDecompressTotal > ARCHIVE_LIMITS.maxUncompressedBytes) {
      throw validationError(
        'ZIP bomb protection triggered: uncompressed archive size exceeds 50 MB limit.',
      );
    }

    const entryKeys = Object.keys(entries);
    let totalUncompressed = 0;
    const now = new Date().toISOString();
    const repoId = `repo_${crypto.randomBytes(6).toString('hex')}`;
    const fileMap = new Map<string, RepositoryFile>();
    const excludedFiles: ExcludedFileRecord[] = [...preExcluded];
    const securitySignals: RepositorySecuritySignal[] = [...preSignals];

    for (const rawName of entryKeys) {
      // Skip explicit directory markers
      if (rawName.endsWith('/')) continue;

      const bytes = entries[rawName];
      totalUncompressed += bytes.byteLength;

      if (totalUncompressed > ARCHIVE_LIMITS.maxUncompressedBytes) {
        throw validationError(
          'ZIP bomb protection triggered: uncompressed archive size exceeds 50 MB limit.',
        );
      }

      if (
        zipBuffer.byteLength > 0 &&
        totalUncompressed / zipBuffer.byteLength > ARCHIVE_LIMITS.maxCompressionRatio &&
        totalUncompressed > 1024 * 1024
      ) {
        throw validationError(
          'ZIP bomb protection triggered: abnormal compression ratio (> 50:1).',
        );
      }

      const verdict = evaluateArchiveEntryPath(rawName);
      if (!verdict.allowed) {
        excludedFiles.push({
          relativePath: rawName,
          reason: verdict.reason ?? 'Excluded by SensitiveFilePolicy',
        });
        securitySignals.push({
          category: 'EXCLUDED_FILE',
          title: `Excluded archive entry: ${rawName}`,
          evidence: verdict.reason ?? 'Policy exclusion',
          severity: verdict.reason?.includes('traversal') ? 'CRITICAL' : 'HIGH',
        });
        continue;
      }

      if (bytes.byteLength > ARCHIVE_LIMITS.maxSingleFileBytes) {
        excludedFiles.push({
          relativePath: verdict.normalizedPath,
          reason: 'Exceeds 512 KB single-file limit',
        });
        continue;
      }

      if (isLikelyBinaryBuffer(bytes)) {
        excludedFiles.push({
          relativePath: verdict.normalizedPath,
          reason: 'Binary content excluded from text index',
        });
        continue;
      }

      const content = new TextDecoder('utf-8', { fatal: false }).decode(bytes);

      const secretHits = scanForSecrets(content);
      for (const hit of secretHits) {
        securitySignals.push({
          category: 'SECRET',
          title: `Potential ${hit.ruleName} in ${verdict.normalizedPath}`,
          evidence: `${verdict.normalizedPath}: ${hit.excerpt}`,
          severity: 'CRITICAL',
        });
      }

      const injectionHits = scanForPromptInjection(content);
      for (const hit of injectionHits) {
        securitySignals.push({
          category: 'INJECTION',
          title: `${hit.patternName} detected in ${verdict.normalizedPath}`,
          evidence: `${verdict.normalizedPath}: "${hit.excerpt}"`,
          severity: 'HIGH',
        });
      }

      const file: RepositoryFile = {
        id: `file_${crypto.randomBytes(5).toString('hex')}`,
        repoId,
        workspaceId,
        relativePath: verdict.normalizedPath,
        language: detectLanguage(verdict.normalizedPath),
        sizeBytes: bytes.byteLength,
        sha256: crypto.createHash('sha256').update(bytes).digest('hex'),
        content,
        imports: extractImports(content),
        updatedAt: now,
      };
      fileMap.set(file.relativePath, file);
    }

    const fileList = Array.from(fileMap.values());
    const repository: Repository = {
      id: repoId,
      schemaVersion: 1,
      workspaceId,
      projectId,
      name,
      sourceType: 'ZIP_ARCHIVE',
      fileCount: fileList.length,
      excludedFiles,
      analysis: analyzeRepositoryFiles(repoId, fileList, excludedFiles.length),
      createdAt: now,
      updatedAt: now,
      createdBy: principal.userId,
    };

    this.repos.set(repoId, repository);
    this.filesByRepo.set(repoId, fileMap);
    return { repository, securitySignals };
  }

  public async getTree(
    repoId: string,
    principal: Principal,
  ): Promise<{
    repoId: string;
    tree: RepositoryTreeNode[];
    excludedFiles: ExcludedFileRecord[];
  }> {
    const repo = await this.getAuthorized(repoId, principal);
    const fileMap = this.filesByRepo.get(repoId) ?? new Map<string, RepositoryFile>();
    return {
      repoId,
      tree: buildFileTree(Array.from(fileMap.values())),
      excludedFiles: repo.excludedFiles,
    };
  }

  public async readFile(
    repoId: string,
    relativePath: string,
    principal: Principal,
  ): Promise<RepositoryFile> {
    await this.getAuthorized(repoId, principal);
    const verdict = evaluateArchiveEntryPath(relativePath);
    if (!verdict.allowed) {
      throw validationError(verdict.reason ?? 'Access to path denied by policy.');
    }
    const file = this.filesByRepo.get(repoId)?.get(verdict.normalizedPath);
    if (!file) {
      throw notFoundError('RepositoryFile', verdict.normalizedPath);
    }
    return file;
  }

  public async applyFileContent(
    repoId: string,
    relativePath: string,
    afterContent: string,
    principal: Principal,
  ): Promise<RepositoryFile> {
    const repo = await this.getAuthorized(repoId, principal);
    const verdict = evaluateArchiveEntryPath(relativePath);
    if (!verdict.allowed) {
      throw validationError(verdict.reason ?? 'Path rejected by SensitiveFilePolicy.');
    }

    const fileMap = this.filesByRepo.get(repoId) ?? new Map<string, RepositoryFile>();
    const existing = fileMap.get(verdict.normalizedPath);
    const buf = Buffer.from(afterContent, 'utf8');
    const now = new Date().toISOString();

    const updated: RepositoryFile = {
      id: existing?.id ?? `file_${crypto.randomBytes(5).toString('hex')}`,
      repoId,
      workspaceId: repo.workspaceId,
      relativePath: verdict.normalizedPath,
      language: detectLanguage(verdict.normalizedPath),
      sizeBytes: buf.byteLength,
      sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      content: afterContent,
      imports: extractImports(afterContent),
      updatedAt: now,
    };

    fileMap.set(updated.relativePath, updated);
    this.filesByRepo.set(repoId, fileMap);

    const fileList = Array.from(fileMap.values());
    repo.fileCount = fileList.length;
    repo.analysis = analyzeRepositoryFiles(repoId, fileList, repo.excludedFiles.length);
    repo.updatedAt = now;
    return updated;
  }

  public async search(
    repoId: string,
    options: {
      query: string;
      isRegex: boolean;
      caseSensitive: boolean;
      pathPrefix?: string;
      maxResults: number;
    },
    principal: Principal,
  ): Promise<{ strategy: 'KEYWORD'; matches: RepoSearchMatch[] }> {
    await this.getAuthorized(repoId, principal);
    const fileMap = this.filesByRepo.get(repoId) ?? new Map<string, RepositoryFile>();
    const matches: RepoSearchMatch[] = [];

    let matcher: ((line: string) => boolean) | null = null;
    if (options.isRegex) {
      // Guard against catastrophic backtracking (ReDoS): reject nested quantifiers, quantified alternations, and backreferences
      if (
        /(\([^)]*[+*][^)]*\)[+*{]|\([^)]*\|[^)]*\)[+*{]|\.\*\.\*|\\[1-9])/.test(
          options.query,
        )
      ) {
        throw validationError('Unsafe nested regex quantifier rejected.');
      }
      try {
        const re = new RegExp(options.query, options.caseSensitive ? '' : 'i');
        matcher = (line) => re.test(line);
      } catch {
        throw validationError('Invalid regular expression syntax.');
      }
    } else {
      const needle = options.caseSensitive
        ? options.query
        : options.query.toLowerCase();
      matcher = (line) =>
        (options.caseSensitive ? line : line.toLowerCase()).includes(needle);
    }

    for (const file of fileMap.values()) {
      if (options.pathPrefix && !file.relativePath.startsWith(options.pathPrefix)) {
        continue;
      }
      const lines = file.content.split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        if (matcher(lines[i])) {
          const isSymbolDecl = /\b(export|function|class|interface|type|const)\b/.test(
            lines[i],
          );
          matches.push({
            relativePath: file.relativePath,
            lineNumber: i + 1,
            lineText: lines[i].slice(0, 240),
            contextBefore: lines.slice(Math.max(0, i - 2), i),
            contextAfter: lines.slice(i + 1, Math.min(lines.length, i + 3)),
            score: isSymbolDecl ? 1.0 : 0.7,
          });
        }
      }
    }

    matches.sort((a, b) => b.score - a.score);
    return { strategy: 'KEYWORD', matches: matches.slice(0, options.maxResults) };
  }

  public getInternalFiles(repoId: string): RepositoryFile[] {
    return Array.from(this.filesByRepo.get(repoId)?.values() ?? []);
  }
}
