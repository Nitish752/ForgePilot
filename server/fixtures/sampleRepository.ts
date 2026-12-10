export interface SampleRepoFileSpec {
  relativePath: string;
  content: string;
}

export const SAMPLE_REPOSITORY_NAME = 'forgepilot-sample-ledger';

export const SAMPLE_REPOSITORY_FILES: readonly SampleRepoFileSpec[] = [
  {
    relativePath: 'package.json',
    content: JSON.stringify(
      {
        name: 'forgepilot-sample-ledger',
        version: '1.2.0',
        type: 'module',
        main: 'src/index.ts',
        scripts: {
          dev: 'tsx src/index.ts',
          test: 'vitest run',
          lint: 'tsc --noEmit',
        },
        dependencies: {
          express: '^4.21.2',
          zod: '^3.24.0',
        },
        devDependencies: {
          typescript: '^5.8.0',
          vitest: '^3.0.0',
        },
      },
      null,
      2,
    ),
  },
  {
    relativePath: 'README.md',
    content: `# ForgePilot Sample Ledger

Lightweight TypeScript multi-currency billing ledger service bundled as ForgePilot's deterministic sample repository.

## Architecture
- \`src/index.ts\`: Express API server entrypoint
- \`src/settlement/aggregator.ts\`: Multi-currency settlement summation (contains intentional floating-point rounding bug for demo bug-fix workflows)
- \`src/routes/entries.ts\`: Ledger posting endpoints (candidate for Idempotency-Key validation)
- \`tests/aggregator.test.ts\`: Unit test suite

## Running Verification
- Tests: \`vitest run\`
- Typecheck: \`tsc --noEmit\`
`,
  },
  {
    relativePath: 'docs/ARCHITECTURE.md',
    content: `# Ledger Architecture Notes

All ledger entries must balance to zero minor units per batch.
Settlement totals should be computed in integer cents to prevent IEEE-754 floating-point drift.
`,
  },
  {
    relativePath: 'src/index.ts',
    content: `import express from 'express';
import { createEntriesRouter } from './routes/entries';

export function createLedgerServer() {
  const app = express();
  app.use(express.json());
  app.use('/api/entries', createEntriesRouter());
  return app;
}
`,
  },
  {
    relativePath: 'src/settlement/aggregator.ts',
    content: `export interface LedgerLine {
  id: string;
  currency: 'USD' | 'EUR';
  amountDecimal: number;
}

/**
 * Known defect: accumulates floating-point decimals directly, causing 0.01 drift
 * on batch invoices (e.g. 0.1 + 0.2 === 0.30000000000000004).
 */
export function sumSettlementTotal(lines: LedgerLine[]): string {
  let total = 0;
  for (const line of lines) {
    total += line.amountDecimal;
  }
  return total.toFixed(2);
}
`,
  },
  {
    relativePath: 'src/routes/entries.ts',
    content: `import { Router } from 'express';
import { sumSettlementTotal, type LedgerLine } from '../settlement/aggregator';

export function createEntriesRouter(): Router {
  const router = Router();
  const ledger: LedgerLine[] = [];

  router.post('/', (req, res) => {
    const entry = req.body as LedgerLine;
    ledger.push(entry);
    res.status(201).json({
      count: ledger.length,
      total: sumSettlementTotal(ledger),
    });
  });

  return router;
}
`,
  },
  {
    relativePath: 'tests/aggregator.test.ts',
    content: `import { describe, expect, it } from 'vitest';
import { sumSettlementTotal } from '../src/settlement/aggregator';

describe('sumSettlementTotal', () => {
  it('sums decimal line items accurately', () => {
    const total = sumSettlementTotal([
      { id: 'l1', currency: 'USD', amountDecimal: 0.1 },
      { id: 'l2', currency: 'USD', amountDecimal: 0.2 },
    ]);
    expect(total).toBe('0.30');
  });
});
`,
  },
];
