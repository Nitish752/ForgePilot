# ForgePilot — Security & Governance Architecture

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable Q part 2 (Module L — Auth/RBAC, Project Isolation, Secret Scanning, Prompt Injection Defense, Auditability)

---

## 1. Security Baseline & Non-Negotiables

1. **Zero Hardcoded Secrets:** No API keys, tokens, or service-account private keys in source code, client bundles, or Firestore documents. All future external credentials reside solely in server-side environment variables.
2. **Server-Side Enforcement Only:** Frontend permission hides/disables are UX conveniences only; every mutation and read is authorized server-side in Express middleware (and mirrored in `firestore.rules` once Firebase is provisioned in Phase 2).
3. **Untrusted Repository Content:** Every uploaded ZIP, file name, file body, comment, and `README.md` is treated as hostile untrusted input.
4. **Safe Error Handling:** Server errors map to typed `ForgePilotError` codes (`400`, `401`, `403`, `404`, `409`, `422`, `429`, `500`) without leaking stack traces, filesystem paths, or internal environment values.

---

## 2. Authentication & RBAC Model

| Role | Scope | Permissions |
|---|---|---|
| `OWNER` | Full workspace ownership | All project/task/repo operations, approve all gates, manage workspace policies & members, export diagnostics |
| `ADMIN` | Delegated workspace admin | Manage projects/tasks/repos, approve plans/patches, configure LLMOps prompts/evals |
| `ENGINEER` | Standard contributor | Create/edit tasks, inspect repos, start workflows, propose changes; high-risk approvals require `OWNER`/`ADMIN` |
| `VIEWER` | Read-only observer | View dashboards, diffs, reports, observability; zero write/approval privileges |

- **Phase 1 (Preview Mode):** Operates under an explicitly labeled `preview_local_owner` session (`authMode: 'PREVIEW_UNAUTHENTICATED'`) disclosed in the UI banner.
- **Phase 2+ (Post-Firebase Approval):** Firebase Authentication (Google Sign-In) with server-verified ID tokens (`uid`), strict `workspaceId` membership checks preventing cross-tenant IDOR.

---

## 3. Deterministic Secret & Injection Guardrails

- **Sensitive-File Exclusion:** Blocks `.env`, `.env.*` (except `.env.example`), `*.pem`, `*.key`, `*.p12`, `id_rsa*`, `*credentials*.json`, `.npmrc`, `.netrc`, `.git/**` at ZIP ingestion before indexing.
- **Content Secret Scanner (`SecretScannerService`):** Scans repository reads, proposed patches, tool outputs, and audit logs for high-confidence token signatures (`AKIA[0-9A-Z]{16}`, `AIza[0-9A-Za-z\-_]{35}`, `ghp_[A-Za-z0-9]{36}`, `sk-[A-Za-z0-9]{20,}`, `-----BEGIN (RSA|EC|OPENSSH)? PRIVATE KEY-----`) and redacts/flags them as blocking `SecurityFinding` records.
- **Prompt Injection Defense:**
  1. Structural XML-like data boundaries around untrusted repo snippets.
  2. Static detection of high-risk override patterns (`ignore previous instructions`, `bypass approval`, `exfiltrate`, `run curl`) surfaced as `SecurityFinding (category: INJECTION)`.
  3. Architectural immunity: tool permissions, approval gates, and command allowlists are enforced by deterministic TypeScript code outside the LLM's control plane.

---

## 4. Immutable Audit Logging

Every security-relevant action appends an immutable `AuditEvent`:
- Auth/session events, permission denials, tool executions, approval grants/rejections, patch applications, ZIP ingestion exclusions, policy edits, and state-machine recovery resets.
- Sensitive fields are redacted prior to write; no unnecessary PII is collected.
