# ForgePilot — LLMOps & Model Management Architecture

> **Document Status:** Phase 0 Specification (`PLANNED — NOT YET IMPLEMENTED`)  
> **Covers:** Deliverable M (Module J — Provider Abstraction, Registry, Prompt Versioning, Execution Traces, Zero-Key Policy)

---

## 1. Zero-Key & Provider-Independence Policy

During the Google AI Studio stage:
- **No external runtime API keys** (OpenAI, Anthropic, Ollama, or third-party credentials) are requested, configured, or stored.
- Real provider adapters (`GeminiProviderAdapter`, `OpenAIProviderAdapter`, `AnthropicProviderAdapter`, `OllamaProviderAdapter`, `CustomHttpProviderAdapter`) are registered in `ProviderRegistry` with status `UNCONFIGURED_DISABLED` and throw `ProviderNotConfiguredError` if invoked without server-side credentials.
- `DemoModelProvider` is the sole active default provider (`status: ACTIVE_DEMO`), implementing the exact same `ModelProvider` contract so switching to real models in Antigravity requires zero orchestrator or UI redesign.
- Future provider credentials will be read **strictly server-side** from `process.env` and never transmitted to the browser or saved in Firestore documents.

---

## 2. Core TypeScript Interfaces

```ts
export interface ModelCapabilities {
  structuredJsonOutput: boolean;
  toolCalling: boolean;
  streaming: boolean;
  maxContextTokens: number;
  maxOutputTokens: number;
  supportsLocalCpu: boolean;
}

export interface ModelRequest {
  requestId: string;
  taskId: string;
  agentId: string;
  modelConfigId: string;
  promptVersionId: string;
  systemPrompt: string;
  messages: Array<{ role: 'user' | 'assistant' | 'tool'; content: string }>;
  jsonSchema?: Record<string, unknown>;
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
}

export interface ModelResponse {
  requestId: string;
  providerId: string;
  modelId: string;
  executionMode: 'DEMO' | 'REAL';
  isSimulated: boolean;
  content: string;
  parsedJson?: unknown;
  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
    estimatedCostUsd: number | null; // Null when unavailable/demo
  };
  latencyMs: number;
  finishReason: 'STOP' | 'LENGTH' | 'TOOL_CALL' | 'ERROR';
}

export interface ProviderHealth {
  providerId: string;
  status: 'ACTIVE_DEMO' | 'READY' | 'UNCONFIGURED_DISABLED' | 'DEGRADED' | 'UNAVAILABLE';
  checkedAt: string;
  message: string;
}

export interface ModelProvider {
  readonly id: string;
  readonly displayName: string;
  readonly isDemo: boolean;
  getCapabilities(modelId: string): ModelCapabilities;
  healthCheck(): Promise<ProviderHealth>;
  invoke(request: ModelRequest): Promise<ModelResponse>;
}
```

---

## 3. Registered Provider Contracts

| Provider ID | Adapter Class | Current AI Studio Status | Future Antigravity Activation |
|---|---|---|---|
| `demo-deterministic` | `DemoModelProvider` | `ACTIVE_DEMO` | Optional test/offline mode |
| `gemini` | `GeminiProviderAdapter` | `UNCONFIGURED_DISABLED` (Contract ready) | Server env `GEMINI_API_KEY` |
| `openai` | `OpenAIProviderAdapter` | `UNCONFIGURED_DISABLED` (Contract ready) | Server env `OPENAI_API_KEY` |
| `anthropic` | `AnthropicProviderAdapter` | `UNCONFIGURED_DISABLED` (Contract ready) | Server env `ANTHROPIC_API_KEY` |
| `ollama` | `OllamaProviderAdapter` | `UNCONFIGURED_DISABLED` (Contract ready) | Server env `OLLAMA_BASE_URL` (CPU Q4 local models) |
| `custom` | `CustomProviderAdapter` | `UNCONFIGURED_DISABLED` (Contract ready) | Server env `CUSTOM_LLM_ENDPOINT` |

---

## 4. Prompt Registry & Versioning

- Every agent prompt is stored as a `PromptTemplate` with immutable child `PromptVersion` records (`v1.0.0`, `v1.1.0`, etc.).
- Editing a prompt creates a **new** `PromptVersion` rather than mutating historical versions so past `AgentRun` and `EvaluationRun` records remain 100% reproducible.
- Each `ModelConfiguration` binds `{ agentId, providerId, modelId, promptVersionId, temperature, maxTokens, timeoutMs, maxRetries }`.

---

## 5. Execution Traces & Telemetry

Every `ModelProvider.invoke` call writes a trace linked to `taskId`, `agentRunId`, `providerId`, `modelId`, and `promptVersionId`, capturing:
- Latency (ms), retry count, error class (`ModelExecutionError` codes: `TIMEOUT`, `SCHEMA_MISMATCH`, `RATE_LIMIT`, `PROVIDER_UNCONFIGURED`, `CONTEXT_OVERFLOW`), token counts (marked `N/A (Demo)` when simulated), and side-by-side comparison views across prompt or model versions.
