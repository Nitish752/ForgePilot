# ForgePilot — Autonomous Software Engineering Platform

> **From Engineering Intent to Verified Software.**

ForgePilot is a TypeScript modular-monolith software engineering control plane uniting workspace governance, deterministic repository intelligence, 8-agent 16-state orchestration, human-in-the-loop approvals, unified/side-by-side diff review, command-policy verification, LLMOps registries, and a 10-category evaluation harness.

---

## Current Runtime Mode & Honest Capabilities

| Capability | Current Status | Notes |
|---|---|---|
| **26-Screen Control Plane UI** | Implemented & Verified | React 19 + Vite 8 + Tailwind CSS v4 (Light & Dark themes) |
| **Express REST API (`/api/v1/*`)** | Implemented & Verified | Zod validation, structured error envelopes, rate limiting, workspace scoping |
| **Repository Intelligence** | Implemented & Verified | Bundled sample repo, `fflate` ZIP upload with ZIP-Slip & `.env`/key exclusions, static analysis, ReDoS-safe search |
| **Multi-Agent Orchestration** | Implemented & Verified (`DEMO`) | 8 agents, 16-state workflow machine, checkpoints, bounded debug loops (`max 2`), cooperative cancel, recovery |
| **Human Approval & Diff Governance** | Implemented & Verified | Plan & final-completion approval gates, Code Editor patch stager, Unified & Side-by-Side Diff Viewer |
| **Command Verification** | Simulated (`DemoExecutionAdapter`) | Enforces real `CommandPolicyEngine` allowlist & metacharacter blocker; **zero untrusted host shell execution**; never promotes patches to `VERIFIED` |
| **LLMOps & Evaluations** | Implemented & Verified (`DEMO_HARNESS`) | Immutable prompt versions, 6 provider adapter contracts (`DemoModelProvider` active, 5 external disabled), 10 benchmark categories |
| **Persistence & Auth** | Ephemeral Preview (`MEMORY_PREVIEW`) | Phase 2 Firebase Firestore & Auth remain cleanly decoupled behind `PersistenceAdapter`, awaiting explicit owner provisioning approval |
| **External LLM API Keys** | Disabled by Policy | Zero runtime external keys configured during AI Studio Build Mode |

---

## Architecture Overview

- **Frontend (`/src`)**: Modular React 19 SPA with progressive client routing (`RouterContext`), dual theme (`ThemeContext`), centralized workspace context (`AppDataContext`), reusable UI primitives, `FileTree`, and `DiffViewer`.
- **Shared Kernel (`/shared`)**: Canonical TypeScript domain types (`domain.ts`), Zod request schemas (`schemas/index.ts`), typed errors (`ForgePilotError.ts`), and 26-screen navigation registry (`navigation.ts`).
- **Backend (`/server`)**: Express 4 server (`server.ts` on port `3000`) with strict adapter ports:
  - `PersistenceAdapter` (`MemoryPreviewAdapter` active; Firestore adapter ready for Phase 2)
  - `ModelProvider` / `ProviderRegistry` (`DemoModelProvider` active; Gemini, OpenAI, Anthropic, Ollama, Custom stubs disabled)
  - `CommandPolicyEngine` & `DemoExecutionAdapter`
  - `SensitiveFilePolicy` & `SecretScanner`

---

## Local Scripts

```bash
npm install          # Install dependencies
npm run dev          # Start unified Express + Vite server on port 3000
npm test             # Run Vitest unit, security, and API lifecycle test suites
npm run lint         # Run TypeScript typechecking (tsc --noEmit)
npm run build        # Build production Vite client bundle
npm start            # Start server in production mode
```

---

## Documentation Index (`/docs`)

Complete architecture, security, threat model, API specification, data model, evaluation framework, roadmap, and decision records live under `/docs/`:

- `/docs/PRD.md` · `/docs/PRODUCT_ARCHITECTURE.md` · `/docs/SYSTEM_ARCHITECTURE.md`
- `/docs/AGENT_ARCHITECTURE.md` · `/docs/ORCHESTRATION.md` · `/docs/REPOSITORY_INTELLIGENCE.md`
- `/docs/TOOL_SYSTEM.md` · `/docs/EXECUTION_SECURITY.md` · `/docs/LLMOPS.md` · `/docs/EVALUATION.md`
- `/docs/DATA_MODEL.md` · `/docs/API_SPECIFICATION.md` · `/docs/THREAT_MODEL.md` · `/docs/SECURITY.md`
- `/docs/TESTING_STRATEGY.md` · `/docs/ACCEPTANCE_CRITERIA.md` · `/docs/DECISION_LOG.md`
- `/docs/ROADMAP.md` · `/docs/RISK_REGISTER.md` · `/docs/EXECUTION_TRACKER.md`

---

## Future Portability & Next Gates

ForgePilot is structured as a lightweight TypeScript modular monolith (`< 150 MB` typical heap, zero Docker/Python runtime dependencies in preview) ready for future export to local Windows 11 / Intel i3-1125G4 / 8 GB RAM hardware or Antigravity IDE workflows when authorized by the owner.

Pending explicit owner-authorization gates:
1. **Phase 2 Cloud Persistence**: Approve Firebase Firestore & Auth provisioning.
2. **Runtime Model Credentials**: Configure server-side provider keys if real model inference is desired.
3. **Public Deployment**: Authorize publishing after reviewing release readiness.
