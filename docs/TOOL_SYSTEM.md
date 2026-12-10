# ForgePilot — Typed Tool Registry & Permission System

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable L part 1 (Module F — Typed Tool Registry, 12 Tools, 6 Permission Categories, Least-Privilege Enforcement)

---

## 1. Permission Taxonomy (6 Tiers)

| Permission Tier | Scope | Default Policy | Human Approval Required? |
|---|---|---|---|
| `READ` | Read allowlisted repository structure, files, dependencies, and git metadata | Allowed for scoped agents | No |
| `WRITE` | Stage proposed file patches or apply patches to workspace repo snapshot | Allowed to propose; apply requires approval | Yes (to apply) |
| `EXECUTE` | Invoke allowlisted verification commands (test, lint, typecheck) via `ExecutionAdapter` | Policy-checked; demo mode or sandboxed runner only | Configurable / Yes for custom args |
| `NETWORK` | External HTTP/API access | **DENIED by default** | Explicit owner approval |
| `DESTRUCTIVE` | Delete files, force reset, wipe project/workspace state | **DENIED by default for agents** | Mandatory human approval |
| `HIGH_RISK` | Modify auth, permissions, security rules, CI/CD, or secret configs | **DENIED by default for agents** | Mandatory human approval + security review |

**Non-Escalation Guarantee:** Agents cannot mutate their own `allowedTools` or `allowedPermissionTiers`. Any request exceeding the agent's declared allowlist or workspace policy throws `PermissionDeniedError` and writes a `HIGH`-severity `AuditEvent`.

---

## 2. Typed Tool Contract

Every tool registered in `ToolRegistryService` conforms to:
- `toolId`: Unique dot-separated ID
- `description`: Purpose and side-effect declaration
- `inputSchema` / `outputSchema`: Zod schemas enforced at runtime before and after invocation
- `requiredPermission`: One of the 6 permission tiers
- `riskCategory`: `LOW` | `MEDIUM` | `HIGH` | `CRITICAL`
- `timeoutMs`: Wall-clock execution cap
- `maxOutputBytes`: Truncation guard (default `64 KB`)
- `requiresHumanApproval`: Boolean or policy predicate
- `auditMetadata`: Automatically logged as `ToolExecution` + `AuditEvent` (inputs redacted of secret patterns)

---

## 3. Initial Tool Catalog (12 Tools)

| Tool ID | Permission | Risk | Timeout | Max Output | Purpose |
|---|---|---|---|---|---|
| `repo.list` | `READ` | `LOW` | 5s | 64 KB | List repository tree nodes (sensitive paths excluded) |
| `repo.read` | `READ` | `LOW` | 5s | 128 KB | Read bounded line range of an allowlisted text file |
| `repo.search` | `READ` | `LOW` | 8s | 64 KB | Keyword/regex context search via `RetrievalAdapter` |
| `deps.inspect` | `READ` | `LOW` | 5s | 64 KB | Parse dependency manifests and return structured inventory |
| `git.status` | `READ` | `LOW` | 5s | 32 KB | Return virtual/adapter workspace modification status |
| `git.history` | `READ` | `LOW` | 5s | 64 KB | Return workspace change/commit history via adapter |
| `diff.generate` | `READ` | `LOW` | 5s | 128 KB | Generate unified and side-by-side diff hunks |
| `patch.create` | `WRITE` | `MEDIUM` | 10s | 128 KB | Create a staged `PROPOSED` patch (never auto-applies without approval) |
| `test.run` | `EXECUTE` | `MEDIUM` | 60s | 64 KB | Execute allowlisted test suite via `ExecutionAdapter` |
| `lint.run` | `EXECUTE` | `LOW` | 30s | 64 KB | Execute allowlisted linter via `ExecutionAdapter` |
| `typecheck.run` | `EXECUTE` | `LOW` | 30s | 64 KB | Execute allowlisted type checker via `ExecutionAdapter` |
| `exec.command` | `HIGH_RISK` | `HIGH` | 30s | 32 KB | Restricted command adapter gated strictly by `CommandPolicyEngine` and mandatory human approval |

---

## 4. Enforcement Pipeline

```
Agent Tool Request
  -> 1. Lookup ToolDefinition (reject unknown tools)
  -> 2. Verify Tool in Agent.allowedTools
  -> 3. Verify Tool.requiredPermission is explicitly included in Agent.allowedPermissionTiers (non-hierarchical set check)
  -> 4. Evaluate Workspace PermissionPolicy & Approval Gate
  -> 5. Validate Input via Zod inputSchema
  -> 6. Execute under AbortController timeout & output-byte cap
  -> 7. Validate Output via Zod outputSchema & run Secret Redactor
  -> 8. Persist ToolExecution + AuditEvent
```
