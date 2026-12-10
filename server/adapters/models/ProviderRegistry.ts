import { ForgePilotError } from '../../../shared/errors/ForgePilotError.ts';
import type {
  ModelCapabilities,
  ModelProviderInfo,
} from '../../../shared/types/domain.ts';

export interface ModelRequest {
  requestId: string;
  taskId: string;
  agentId: string;
  modelId: string;
  promptVersionId: string;
  systemPrompt: string;
  userPrompt: string;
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
  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    totalTokens: number | null;
    estimatedCostUsd: number | null;
  };
  latencyMs: number;
  finishReason: 'STOP' | 'LENGTH' | 'ERROR';
}

export interface ModelProvider {
  readonly info: ModelProviderInfo;
  invoke(request: ModelRequest): Promise<ModelResponse>;
}

export class DemoModelProvider implements ModelProvider {
  public readonly info: ModelProviderInfo = {
    providerId: 'demo-deterministic',
    displayName: 'Demo Deterministic Engine',
    adapterType: 'DEMO',
    status: 'ACTIVE_DEMO',
    isDemo: true,
    models: ['demo-v1.0', 'demo-fast-v1.0'],
    capabilities: {
      structuredJsonOutput: true,
      toolCalling: true,
      streaming: false,
      maxContextTokens: 32_000,
      maxOutputTokens: 4_096,
      supportsLocalCpu: true,
    },
    healthMessage:
      'Active deterministic simulator. Produces clearly labeled DEMO outputs without external API keys.',
  };

  public async invoke(request: ModelRequest): Promise<ModelResponse> {
    return {
      requestId: request.requestId,
      providerId: this.info.providerId,
      modelId: request.modelId,
      executionMode: 'DEMO',
      isSimulated: true,
      content: `[DEMO SIMULATED RESPONSE] Agent ${request.agentId} processed task ${request.taskId} using ${request.promptVersionId}.`,
      usage: {
        inputTokens: null,
        outputTokens: null,
        totalTokens: null,
        estimatedCostUsd: null,
      },
      latencyMs: 24,
      finishReason: 'STOP',
    };
  }
}

class UnconfiguredExternalProvider implements ModelProvider {
  public readonly info: ModelProviderInfo;

  constructor(
    providerId: string,
    displayName: string,
    adapterType: ModelProviderInfo['adapterType'],
    models: string[],
    capabilities: ModelCapabilities,
    envVarName: string,
  ) {
    this.info = {
      providerId,
      displayName,
      adapterType,
      status: 'UNCONFIGURED_DISABLED',
      isDemo: false,
      models,
      capabilities,
      healthMessage: `Disabled during AI Studio stage. Configure server-side ${envVarName} after Antigravity export.`,
    };
  }

  public async invoke(): Promise<ModelResponse> {
    throw new ForgePilotError(
      'FORBIDDEN',
      `Provider '${this.info.providerId}' is UNCONFIGURED_DISABLED. External runtime API keys are postponed until Antigravity stage.`,
      503,
    );
  }
}

export class ProviderRegistry {
  private providers = new Map<string, ModelProvider>();

  constructor() {
    this.register(new DemoModelProvider());
    this.register(
      new UnconfiguredExternalProvider(
        'gemini',
        'Google Gemini',
        'GEMINI',
        ['gemini-2.5-flash', 'gemini-2.5-pro'],
        {
          structuredJsonOutput: true,
          toolCalling: true,
          streaming: true,
          maxContextTokens: 1_000_000,
          maxOutputTokens: 8_192,
          supportsLocalCpu: false,
        },
        'GEMINI_API_KEY',
      ),
    );
    this.register(
      new UnconfiguredExternalProvider(
        'openai',
        'OpenAI',
        'OPENAI',
        ['gpt-4.1-mini', 'gpt-4.1'],
        {
          structuredJsonOutput: true,
          toolCalling: true,
          streaming: true,
          maxContextTokens: 128_000,
          maxOutputTokens: 16_384,
          supportsLocalCpu: false,
        },
        'OPENAI_API_KEY',
      ),
    );
    this.register(
      new UnconfiguredExternalProvider(
        'anthropic',
        'Anthropic Claude',
        'ANTHROPIC',
        ['claude-sonnet-4', 'claude-haiku-3.5'],
        {
          structuredJsonOutput: true,
          toolCalling: true,
          streaming: true,
          maxContextTokens: 200_000,
          maxOutputTokens: 8_192,
          supportsLocalCpu: false,
        },
        'ANTHROPIC_API_KEY',
      ),
    );
    this.register(
      new UnconfiguredExternalProvider(
        'ollama',
        'Ollama (Local CPU)',
        'OLLAMA',
        ['qwen2.5-coder:3b-instruct-q4_K_M', 'llama3.2:3b'],
        {
          structuredJsonOutput: true,
          toolCalling: true,
          streaming: true,
          maxContextTokens: 16_384,
          maxOutputTokens: 4_096,
          supportsLocalCpu: true,
        },
        'OLLAMA_BASE_URL',
      ),
    );
    this.register(
      new UnconfiguredExternalProvider(
        'custom',
        'Custom Provider Adapter',
        'CUSTOM',
        ['custom-endpoint-model'],
        {
          structuredJsonOutput: true,
          toolCalling: false,
          streaming: false,
          maxContextTokens: 32_000,
          maxOutputTokens: 4_096,
          supportsLocalCpu: true,
        },
        'CUSTOM_LLM_ENDPOINT',
      ),
    );
  }

  public register(provider: ModelProvider): void {
    this.providers.set(provider.info.providerId, provider);
  }

  public listProviders(): ModelProviderInfo[] {
    return Array.from(this.providers.values()).map((p) => p.info);
  }

  public getProvider(providerId: string): ModelProvider | undefined {
    return this.providers.get(providerId);
  }
}
