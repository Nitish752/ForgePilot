import crypto from 'crypto';
import type { ExecutionCommandType, TestRun } from '../../../shared/types/domain.ts';

export interface CommandPolicyEvaluation {
  allowed: boolean;
  reason: string;
}

const ALLOWLIST_BY_TYPE: Record<ExecutionCommandType, readonly string[]> = {
  TEST: ['vitest', 'npm', 'npx'],
  LINT: ['eslint', 'npm', 'npx'],
  TYPECHECK: ['tsc', 'npm', 'npx'],
  CUSTOM_ALLOWLISTED: ['vitest', 'tsc', 'eslint'],
};

const DENIED_COMMANDS = new Set([
  'rm',
  'rmdir',
  'curl',
  'wget',
  'nc',
  'netcat',
  'ssh',
  'scp',
  'sudo',
  'su',
  'chmod',
  'chown',
  'env',
  'printenv',
  'cat',
  'bash',
  'sh',
  'zsh',
  'powershell',
  'cmd',
  'node',
  'python',
  'python3',
]);

const SHELL_METACHAR_REGEX = /[;&|`$<>()\n\r\\]/;

/**
 * Deterministic security policy evaluated BEFORE any execution adapter is invoked.
 */
export function evaluateCommandPolicy(params: {
  commandType: ExecutionCommandType;
  command: string;
  args: string[];
  timeoutMs: number;
}): CommandPolicyEvaluation {
  const cmd = params.command.trim();
  const baseCmd = cmd.split(/\s+/)[0]?.toLowerCase() ?? '';

  if (!baseCmd) {
    return { allowed: false, reason: 'Empty command rejected.' };
  }

  if (SHELL_METACHAR_REGEX.test(cmd)) {
    return {
      allowed: false,
      reason: 'Shell metacharacters rejected in command string.',
    };
  }

  for (const arg of params.args) {
    if (SHELL_METACHAR_REGEX.test(arg)) {
      return {
        allowed: false,
        reason: `Shell metacharacters rejected in argument: ${arg.slice(0, 40)}`,
      };
    }
    if (arg === '-e' || arg === '--eval' || arg === '-c') {
      return {
        allowed: false,
        reason: `Inline code evaluation flag '${arg}' is prohibited.`,
      };
    }
  }

  if (DENIED_COMMANDS.has(baseCmd)) {
    return {
      allowed: false,
      reason: `Command '${baseCmd}' is explicitly denied by CommandPolicyEngine.`,
    };
  }

  const allowlist = ALLOWLIST_BY_TYPE[params.commandType] ?? [];
  if (!allowlist.includes(baseCmd)) {
    return {
      allowed: false,
      reason: `Command '${baseCmd}' is not in the allowlist for ${params.commandType}.`,
    };
  }

  if (params.timeoutMs < 1_000 || params.timeoutMs > 120_000) {
    return {
      allowed: false,
      reason: 'Execution timeout must be between 1,000 ms and 120,000 ms.',
    };
  }

  return {
    allowed: true,
    reason: `Allowed under ${params.commandType} policy (network disabled, timeout ${params.timeoutMs} ms).`,
  };
}

export interface ExecutionAdapterRequest {
  workspaceId: string;
  taskId: string;
  patchId?: string | null;
  commandType: ExecutionCommandType;
  command: string;
  args: string[];
  timeoutMs: number;
  simulateFailure?: boolean;
}

/**
 * Deterministic Demo Execution Adapter.
 * NEVER spawns a real host shell process against untrusted user code inside AI Studio.
 * Permanently stamps executionMode: 'DEMO' and isSimulated: true.
 */
export class DemoExecutionAdapter {
  public readonly runnerId = 'demo-deterministic-runner-v1';

  public async execute(req: ExecutionAdapterRequest): Promise<TestRun> {
    const startedAt = new Date().toISOString();
    const policy = evaluateCommandPolicy({
      commandType: req.commandType,
      command: req.command,
      args: req.args,
      timeoutMs: req.timeoutMs,
    });

    if (!policy.allowed) {
      return {
        id: `trun_${crypto.randomBytes(6).toString('hex')}`,
        workspaceId: req.workspaceId,
        taskId: req.taskId,
        patchId: req.patchId ?? null,
        commandType: req.commandType,
        command: req.command,
        args: req.args,
        policyVerdict: 'DENIED',
        policyReason: policy.reason,
        exitCode: null,
        timedOut: false,
        stdout: '',
        stderr: `[POLICY DENIED] ${policy.reason}`,
        durationMs: 2,
        runnerId: this.runnerId,
        executionMode: 'DEMO',
        isSimulated: true,
        startedAt,
        completedAt: new Date().toISOString(),
      };
    }

    const simulatedFail = Boolean(req.simulateFailure);
    const durationMs =
      req.commandType === 'TEST' ? 184 : req.commandType === 'TYPECHECK' ? 112 : 76;

    const stdout = simulatedFail
      ? `[DEMO SIMULATED — NOT REAL SHELL EXECUTION]\nCommand: ${req.command} ${req.args.join(' ')}\nFAIL tests/aggregator.test.ts\n  Expected '0.30', received '0.30000000000000004'\n1 failed, 0 passed (simulated demo fixture)`
      : `[DEMO SIMULATED — NOT REAL SHELL EXECUTION]\nCommand: ${req.command} ${req.args.join(' ')}\nPASS ${req.commandType} checks completed cleanly.\nNote: Real verification requires an isolated Antigravity/WSL Docker sandbox.`;

    const stderr = simulatedFail
      ? '[DEMO SIMULATED] AssertionError: Floating-point precision mismatch detected.'
      : '';

    return {
      id: `trun_${crypto.randomBytes(6).toString('hex')}`,
      workspaceId: req.workspaceId,
      taskId: req.taskId,
      patchId: req.patchId ?? null,
      commandType: req.commandType,
      command: req.command,
      args: req.args,
      policyVerdict: 'ALLOWED',
      policyReason: policy.reason,
      exitCode: simulatedFail ? 1 : 0,
      timedOut: false,
      stdout,
      stderr,
      durationMs,
      runnerId: this.runnerId,
      executionMode: 'DEMO',
      isSimulated: true,
      startedAt,
      completedAt: new Date().toISOString(),
    };
  }
}
