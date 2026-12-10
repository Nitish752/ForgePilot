# ForgePilot — Repository Intelligence Architecture

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable K (Modules A & B — Repository Access Abstraction, Safe Ingestion, Analysis, Extensible Retrieval)

---

## 1. Repository Access Abstraction (`RepositoryAdapter`)

No component in ForgePilot assumes direct browser filesystem access or unrestricted server disk access. All repository operations flow through a single typed port:

```ts
export interface RepositoryAdapter {
  readonly sourceType: 'SAMPLE' | 'ZIP_ARCHIVE' | 'GITHUB_FUTURE' | 'LOCAL_BRIDGE_FUTURE';
  listTree(repoId: string, options?: TreeOptions): Promise<RepositoryTreeNode[]>;
  readFile(repoId: string, relativePath: string, maxBytes?: number): Promise<RepositoryFileContent>;
  search(repoId: string, query: RepoSearchQuery): Promise<RepoSearchMatch[]>;
  getMetadata(repoId: string): Promise<RepositoryMetadata>;
  applyStagedPatch(repoId: string, patchId: string): Promise<PatchApplyResult>;
}
```

### Supported Onboarding Channels
1. **Bundled Sample Repository (Phase 3):** A realistic, self-contained TypeScript + Express + React sample project (`forgepilot-sample-ledger`) containing intentional bugs, missing tests, a doc drift issue, and clean architectural modules so every agent workflow can be tested immediately.
2. **Validated ZIP Archive Upload (Phase 3):** Users upload a `.zip` archive (max `15 MB` compressed, max `50 MB` uncompressed, max `1,500` files, max compression ratio `50:1` to prevent ZIP bombs).
3. **Future Adapters (Interfaces only in AI Studio):** `GitHubRepositoryAdapter` (OAuth/API) and `LocalFsBridgeAdapter` (for Antigravity/WSL local repositories).

---

## 2. Safe Ingestion & Sensitive-File Exclusion Engine

Every ingested file is checked against `SensitiveFilePolicy` **before** storage or indexing. Excluded files are never stored in memory/Firestore; instead, an `ExcludedFileRecord` (`{ relativePath, reason }`) is logged so users have full transparency.

### Default Exclusion Rules
- **Secrets & Env:** `.env`, `.env.*` (except `.env.example`), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`, `id_rsa*`, `id_ed25519*`, `*credentials*.json`, `*service-account*.json`, `.npmrc`, `.pypirc`, `.netrc`.
- **VCS & Build Artifacts:** `.git/**`, `node_modules/**`, `dist/**`, `build/**`, `.next/**`, `coverage/**`, `__pycache__/**`, `*.lock` (optional metadata-only flag).
- **Binary & Oversized Files:** Files `> 512 KB` per single text file, or detected binary MIME/null-byte content.
- **Path Traversal Guard (ZIP Slip):** Every archive entry path is normalized and verified not to contain `..`, leading `/`, Windows drive letters, or symlinks.

---

## 3. Repository Intelligence Pipeline (Module B)

Upon onboarding, `RepositoryIntelligenceService` executes deterministic static analysis:
1. **Tree Builder:** Hierarchical directory tree with file counts, byte sizes, and excluded-file indicators.
2. **Language Identifier:** Extension + shebang mapping calculating byte & file percentages across TypeScript, JavaScript, JSON, Markdown, CSS, HTML, Python, Go, Rust, SQL, YAML, etc.
3. **Framework & Tooling Detector:** Inspects `package.json`, `tsconfig.json`, `vite.config.*`, `next.config.*`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `Dockerfile` to infer frameworks (React, Express, Vite, Tailwind, Vitest, etc.).
4. **Dependency Inventory:** Extracts direct `dependencies` and `devDependencies` with version specifiers and flags known missing/unpinned patterns.
5. **Entry-Point & Architecture Mapper:** Identifies entry files (`index.html`, `src/main.*`, `server.*`, `main` in `package.json`), parses `README.md` headings and `docs/*.md`, and extracts static import/export edges (`import ... from '...'`) for file relationship mapping.
6. **Repository Summary Generator:** Produces a structured `RepositorySummary` (clearly tagged as static deterministic analysis).

---

## 4. Extensible Retrieval Abstraction

```ts
export interface RetrievalAdapter {
  readonly strategy: 'KEYWORD' | 'STRUCTURAL' | 'EMBEDDING' | 'HYBRID';
  retrieve(repoId: string, request: RetrievalRequest): Promise<RetrievalResult>;
}
```
- **Implemented in Phase 3:** `KeywordContextRetriever` supporting case-sensitive/insensitive substring, regex (ReDoS-protected via safe length/timeout guards), path glob filters, symbol-pattern matching (`function|class|interface|export const`), and surrounding line-window extraction (`±5 lines`) with deterministic relevance scoring.
- **Reserved Future Contracts:** `StructuralAstRetriever`, `EmbeddingRetriever`, and `HybridRerankRetriever` (explicitly marked `NOT IMPLEMENTED` until local/API embeddings are enabled—never falsely claimed as semantic search).
