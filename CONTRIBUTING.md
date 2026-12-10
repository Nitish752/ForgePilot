# Contributing to ForgePilot

Thank you for contributing to **ForgePilot**. Every change must uphold strict architectural discipline, security boundaries, and truthful capability reporting.

## Engineering Principles

1. **Contract-First Types & Validation**: Define shared domain types in `/shared/types/domain.ts` and Zod validation schemas in `/shared/schemas/index.ts` before adding API routes or UI controls.
2. **Honest Execution Provenance**: Simulated or demo runners must always stamp `executionMode: 'DEMO'` and `isSimulated: true`. Never mark a simulated run as `VERIFIED`.
3. **Least-Privilege Security**:
   - Never execute untrusted repository shell commands on the host server.
   - Never expose secrets or API keys to client bundles (`src/`).
   - Enforce workspace ownership checks (`workspaceService.getAuthorized`) on every workspace-scoped read or write.
4. **Progressive Navigation (`ADR-007`)**: Only expose navigation items that correspond to working, backend-wired screens.
5. **Verification Before Merge**:
   - `npm test` — all unit, security, and API lifecycle tests pass.
   - `npm run lint` — zero TypeScript errors.
   - `npm run build` — clean Vite production build.
   - `bun audit` — zero high/critical dependency vulnerabilities.
