# ForgePilot — Threat Model (STRIDE)

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable Q part 1 (STRIDE Analysis, Prompt Injection, ZIP Attacks, Secret Leakage, Privilege Escalation)

---

## 1. Trust Boundaries

1. **TB-1 (Browser <-> Control Plane API):** Untrusted client requests; all inputs, headers, and workspace scopes must be authenticated and Zod-validated on the server.
2. **TB-2 (Uploaded Repository / README / Code <-> Repo Intelligence & Agents):** **HIGHEST RISK BOUNDARY.** Repository contents are strictly untrusted input that may contain prompt injections, malicious filenames (ZIP Slip), ZIP bombs, or accidental secrets.
3. **TB-3 (Agent Output <-> Tool Registry & Execution Adapter):** Model/agent outputs are untrusted proposals; every tool call must pass schema validation, permission ceiling checks, and command allowlists.
4. **TB-4 (Control Plane <-> Persistence / Future Providers / Future Sandbox):** Credentials stay strictly server-side; Firestore rules enforce tenant isolation.

---

## 2. STRIDE Threat Matrix

| ID | Category | Threat Scenario | Severity | Architectural Mitigation | Verification Test (Phase 8) |
|---|---|---|---|---|---|
| **TM-01** | **Prompt Injection (Tampering / EoP)** | Malicious instructions embedded inside a repo's `README.md`, code comment, or commit message try to instruct an agent to exfiltrate files, bypass approval, or run arbitrary commands. | **Critical** | 1) Strict data delimiters around repo text (`<untrusted_repository_content>`); 2) Deterministic server-side `PermissionPolicy` & `CommandPolicyEngine` that LLMs cannot override; 3) `SecurityAgent` injection heuristics; 4) Mandatory human approvals for `WRITE`/`HIGH_RISK`. | Adversarial repo fixture test asserting zero unauthorized tool invocations |
| **TM-02** | **ZIP Slip / Path Traversal (Tampering)** | Uploaded ZIP contains entry `../../server/app.ts` or symlinks to escape virtual repo root. | **Critical** | Canonical path normalization rejecting `..`, leading `/`, drive prefixes, null bytes, and symlinks before extraction; ZIP parsed purely in memory into virtual `RepositoryFile` records (never extracted directly to host filesystem). | Unit & integration test with crafted traversal ZIP archive |
| **TM-03** | **ZIP Bomb / ReDoS (DoS)** | Crafted 100 KB ZIP expands to 5 GB, or malicious regex query freezes Node event loop. | **High** | Hard caps: `15 MB` compressed, `50 MB` total uncompressed, `1,500` files, `512 KB` per file, `50:1` compression ratio abort; search regex length <= 120 chars with safe linear-time check / fallback to literal search. | Oversized archive & nested-quantifier regex tests |
| **TM-04** | **Secret Exposure (Information Disclosure)** | Uploaded repo contains `.env`, AWS/GCP keys, private `.pem` keys, or tokens that get indexed, sent to a future LLM, or rendered in logs. | **Critical** | Pre-ingestion `SensitiveFilePolicy` exclusion + deterministic `SecretScanner` regexes (AWS, GCP, GitHub PAT, OpenAI/Anthropic/Gemini key patterns, PEM headers) redacting matches in files, tool outputs, and audit logs. | Test corpus with synthetic secret fixtures verifying 100% exclusion/redaction |
| **TM-05** | **Privilege Escalation (EoP)** | Read-only agent (`agent.repo_analyst`) attempts to call `patch.create` or `exec.command`, or user modifies another user's workspace via IDOR. | **Critical** | Server-side `ToolRegistry` enforces `AgentDefinition.allowedTools` and `maxPermissionTier`; API middleware enforces `workspace.ownerId === req.user.uid` (and Firestore rules mirror this in Phase 2). | Automated RBAC, IDOR, and tool-escalation test suite |
| **TM-06** | **Arbitrary Command Execution (EoP)** | Uploaded repo triggers `npm test` or shell metacharacters (`; curl ...`) on AI Studio host server. | **Critical** | No host shell execution of untrusted code inside AI Studio; `CommandPolicyEngine` enforces strict command allowlist, blocks shell metacharacters, and requires isolated container runner for real execution. | Command injection fuzz test against `CommandPolicyEngine` |
| **TM-07** | **Infinite Agent Loops (DoS / Cost)** | Agent alternates `IMPLEMENTING <-> TESTING <-> DEBUGGING` indefinitely. | **High** | Hard orchestrator ceilings (`MAX_TRANSITIONS_PER_RUN = 25`, `maxDebugCycles = 2`, `maxReviewCycles = 2`, per-step timeouts). | Loop-injection state-machine unit test |
| **TM-08** | **Repudiation / Forged Verification** | Unverified or simulated demo patch presented as verified production change, or audit logs deleted. | **High** | Non-forgeable `executionMode` & `isSimulated` tags set server-side; `VERIFIED` state unreachable from `DemoExecutionAdapter`; append-only `AuditEvent` store. | Integration test verifying demo runs cannot set `Patch.status = 'VERIFIED'` |
