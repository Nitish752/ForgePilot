# ForgePilot — Product Requirements Document (PRD)

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Development Environment:** Google AI Studio Build Mode (Exclusive Current Stage)  
> **Tagline:** *From Engineering Intent to Verified Software.*

---

## 1. Refined Product Vision (Deliverable A)

**ForgePilot** is an Autonomous Software Engineering Platform engineered to transform human engineering intent into auditable, reviewable, and verification-backed software changes. Rather than acting as an unstructured chat assistant or one-shot code generator, ForgePilot operates as a deterministic, state-machine-governed engineering control plane that inspects repositories, decomposes engineering tasks, orchestrates eight specialized AI agents under strict least-privilege tool boundaries, enforces mandatory human-in-the-loop (HITL) approval gates, tracks LLMOps telemetry and prompts, and measures agent performance through repeatable benchmark evaluations.

### Architectural Philosophy
1. **Control Plane vs. Execution Plane Separation:** ForgePilot separates orchestration, governance, planning, review, LLMOps, and observability (Control Plane — built and tested inside Google AI Studio) from untrusted code execution, container sandboxing, and local/remote LLM inference (Execution Plane — cleanly abstracted behind typed adapters for future Antigravity/WSL/provider integration).
2. **Evidence Over Autonomy:** Every proposed change progresses through explicit, non-forgeable states (`PROPOSED` -> `APPLIED` -> `DEMO_SIMULATED_PASS` | `VERIFIED` | `REJECTED` | `VERIFICATION_FAILED`), and simulated demo execution is structurally and visually segregated from real runtime execution.
3. **Zero-Key Initial Operation:** The full engineering lifecycle operates deterministically via a labeled `DemoExecutionEngine` implementing the exact same contracts (`ModelProvider`, `ExecutionAdapter`, `RepositoryAdapter`) that real providers and sandboxes will later plug into.

---

## 2. Target User Personas & Use Cases (Deliverable C)

| Persona | Profile | Primary Goals | Core Use Cases |
|---|---|---|---|
| **P1: Individual Developer** | Full-stack / systems engineer working across unfamiliar or legacy repos | Understand codebases fast, ship well-tested bug fixes & features without losing control of diffs | UC-1: Upload repo ZIP or load sample repo, run Repository Intelligence scan.<br>UC-2: Create bug-fix task, review Planner decomposition, approve proposed unified/side-by-side diff, inspect test results. |
| **P2: Software Engineering Team Lead** | Tech lead / staff engineer managing 5–25 developers | Standardize engineering workflows, enforce code review & security gates before merge | UC-3: Review multi-file patches in Human Approval Center with Code Review & Security Agent findings attached.<br>UC-4: Track task dependencies, execution history, and audit trails across projects. |
| **P3: AI / LLMOps Engineer** | Engineer building, tuning, and benchmarking coding agents | Compare models/prompts, trace tool calls, catch regressions systematically | UC-5: Version agent system prompts in Prompt Registry, bind to Model Configurations.<br>UC-6: Run Evaluation Suites across 10 benchmark categories, inspect latency, retry rates, and pass/regression metrics. |
| **P4: Technical Organization / Security Officer** | Engineering director / AppSec lead | Enforce governance, prevent secret leaks, resist prompt injection, audit every tool call | UC-7: Configure workspace tool permissions (`READ`, `WRITE`, `EXECUTE`, `HIGH_RISK`).<br>UC-8: Export diagnostic/audit logs and verify sensitive-file exclusion policies. |

---

## 3. Product Differentiation & Competitive Research (Deliverables D & E)

### Competitive Landscape Analysis (Architectural Pattern Study)
| Category | Representative Patterns | Observed Strengths | Architectural Gaps ForgePilot Addresses |
|---|---|---|---|
| **IDE Copilots & Inline Assistants** | Autocomplete, inline chat edits | Low latency, tight editor ergonomics | Weak multi-step state persistence, no formal approval gates, limited LLMOps/benchmarking, opaque tool permissions. |
| **Autonomous Coding Agents (Cloud/CLI)** | Unconstrained shell loops, single-agent ReAct loops | End-to-end PR generation on simple tasks | Prone to infinite loops, over-privileged shell execution, weak prompt-injection isolation, hard to audit or evaluate systematically. |
| **Workflow Orchestrators / Agent Frameworks** | Graph-based Python/TS SDKs | Flexible developer primitives | Not an integrated software engineering product; lacks built-in repository intelligence, diff approval UI, and SDLC governance. |
| **LLMOps & Eval Platforms** | Tracing, prompt registries, eval dashboards | Strong observability and scoring | Disconnected from the actual software engineering workspace, patch lifecycle, and tool permission model. |

### ForgePilot's 10 Technical Differentiators
1. **Evidence-Backed Patch Lifecycle:** Strict state separation across `PROPOSED`, `APPLIED`, `DEMO_SIMULATED_PASS`, `VERIFIED`, `REJECTED`, and `VERIFICATION_FAILED`, preventing unverified or simulated patches from being marked production-verified.
2. **Role-Scoped 8-Agent Organization:** Explicit input/output Zod contracts and bounded permissions per agent rather than a single monolithic prompt loop.
3. **Validated State Machine Orchestrator:** Deterministic transitions with checkpointing, retry caps, timeouts, cancellation, and anti-loop guards.
4. **Least-Privilege Typed Tool Registry:** Every tool declares permission tier, risk category, output size cap, timeout, and mandatory audit logging.
5. **First-Class Human Approval Center:** Blocking governance checkpoints (`WAITING_FOR_APPROVAL`, `WAITING_FOR_FINAL_APPROVAL`) with approve/reject/request-revision actions.
6. **Untrusted-Input Security Posture:** Repository files, READMEs, and archives are treated as untrusted inputs; sensitive paths (`.env`, private keys) are excluded at ingestion.
7. **Built-In LLMOps Control Plane:** Provider-agnostic Model Registry, versioned Prompt Registry, and per-run execution traces integrated directly with tasks.
8. **Native Evaluation & Benchmarking:** 10 software-engineering benchmark categories with explicit metric formulas, baselines, targets, and failure thresholds.
9. **Honest Execution Provenance:** Clear structural tagging (`executionMode: 'DEMO' | 'REAL'`) separating deterministic demo records from real model/sandbox runs.
10. **Portable Lightweight Architecture:** Control plane runs inside AI Studio today and exports cleanly to Antigravity / modest CPU-only hardware (Intel i3, 8 GB RAM, no GPU) later.

---

## 4. Functional Requirements (Deliverable F)

| ID | Module | Requirement Summary | Priority | Target Phase |
|---|---|---|---|---|
| **FR-A1** | Workspace & Projects | Create/list/update/archive workspaces and projects; manage project-level settings and history. | P0 | Phase 1–2 |
| **FR-A2** | Workspace & Projects | Onboard repositories via bundled Sample Repository or validated ZIP archive upload via `RepositoryAdapter`. | P0 | Phase 3 |
| **FR-A3** | Workspace & Projects | Automatically exclude sensitive files (`.env*`, `*.pem`, `*.key`, credentials, oversized binaries, `.git/` internals) during ingestion. | P0 | Phase 3 |
| **FR-B1** | Repo Intelligence | Render interactive file tree, syntax-highlighted code viewer, language distribution, framework & dependency inventory, and entry-point map. | P0 | Phase 3 |
| **FR-B2** | Repo Intelligence | Provide keyword/regex symbol & file search and context-window retrieval via an extensible `RetrievalAdapter`. | P0 | Phase 3 |
| **FR-C1** | Task Management | Full CRUD for Engineering Tasks with type, scope, requirements, acceptance criteria, dependencies, risk level, assigned agent, status, and approval state. | P0 | Phase 1–2 |
| **FR-C2** | Task Management | Enforce DAG validation on task dependencies (cycle rejection) and maintain full execution & recovery history. | P1 | Phase 1 / 4 |
| **FR-D1** | Multi-Agent System | Define 8 specialized agents (Planner, Repo Analyst, Software Engineer, Testing, Debugging, Code Review, Security, Documentation) with typed schemas and permission scopes. | P0 | Phase 4 |
| **FR-E1** | Orchestration Engine | Implement deterministic 11-state main workflow + 5 failure/terminal states with transition validation, checkpoints, retries, timeouts, cancellation, and loop prevention. | P0 | Phase 4 |
| **FR-F1** | Tool Registry & Permissions | Typed registry of 12 engineering tools with Zod I/O schemas, 6 permission tiers (`READ`..`HIGH_RISK`), explicit approval requirements, and audit logging. | P0 | Phase 4–5 |
| **FR-G1** | Code Workspace & Diffs | Interactive Code Editor (Monaco or structured fallback), Unified & Side-by-Side Diff Viewer, canonical patch status badges (`PROPOSED`/`APPLIED`/`DEMO_SIMULATED_PASS`/`VERIFIED`/`REJECTED`/`VERIFICATION_FAILED`), and patch approval actions. | P0 | Phase 5 |
| **FR-H1** | Execution & Sandbox | Typed `ExecutionAdapter`, command allowlist/denylist policy engine, stdout/stderr/exit-code/timeout capture, deterministic Demo Execution Engine, and future local bridge contract. | P0 | Phase 6 |
| **FR-I1** | Persistence | Versioned storage adapter supporting Demo In-Memory/JSON Preview (Phase 1) and Firebase Firestore + Auth (Phase 2, strictly after owner approval). | P0 | Phase 1–2 |
| **FR-J1** | LLMOps | Provider-independent `ModelProvider` registry, adapter contracts (Gemini, OpenAI, Anthropic, Ollama, Custom), Prompt Registry with immutable versions, traces, latency/error/retry analytics. | P0 | Phase 7 |
| **FR-K1** | Evaluation & Benchmarks | 10 benchmark categories, 12 formal metric formulas, evaluation runner, regression comparison reports, and strict provenance labeling (no fabricated real scores). | P0 | Phase 8 |
| **FR-L1** | Security & Governance | Server-side auth/RBAC checks, project isolation, secret scanner, prompt-injection defense rules, Zod input/output validation, rate limiting, and immutable audit log. | P0 | Phase 2 / 8 |
| **FR-M1** | Observability | Central event bus recording workflow/agent/tool/approval/API events; filterable timeline, task logs, error inspection, and JSON diagnostic export. | P0 | Phase 4 / 9 |

---

## 5. Non-Functional Requirements (Deliverable G)

| Category | Requirement | Measurable Target |
|---|---|---|
| **Performance (Control Plane)** | API response latency for CRUD & search endpoints (repos <= 500 files) | P95 < 250 ms; initial UI shell interactive < 2.0 s |
| **Resource Budget (Portability)** | Future local execution footprint on Intel i3-1125G4 / 8 GB RAM / CPU-only | Control plane RAM <= 512 MB; zero GPU requirement; no heavy local vector DB required |
| **Reliability & Loop Safety** | Orchestrator determinism and bounded execution | Platform ceiling of max 3 retries per agent step (individual agents default to 1–2 per `AGENT_ARCHITECTURE.md`); max 25 state transitions per task run; 0 unhandled promise rejections |
| **Security** | Zero secret leakage & strict untrusted-input handling | 0 secrets in client bundle or Firestore docs; 100% sensitive-file exclusion pass rate on test corpus; 100% API inputs validated via Zod |
| **Honesty & Provenance** | Strict separation of simulated vs. real execution | 100% of demo runs tagged `executionMode: "DEMO"` in API payloads, persistence records, and UI banners |
| **Portability** | Export readiness for Antigravity import | Zero undocumented AI Studio coupling; 100% adapter-isolated DB, repo, model, and execution boundaries |
| **Accessibility & Responsiveness** | Developer-grade UX across desktop and tablet viewports | WCAG 2.1 AA contrast ratios in dark and light themes; keyboard-navigable core flows; responsive >= 1024px desktop & 768px tablet |
| **Maintainability** | Modular monolith discipline | Strict TypeScript (`tsc --noEmit` 0 errors), modular service layers, automated Vitest suite |
