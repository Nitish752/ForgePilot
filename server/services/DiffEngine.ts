export interface ComputedDiff {
  unifiedDiff: string;
  additions: number;
  deletions: number;
}

/**
 * Computes a clean, deterministic unified diff between two text snapshots
 * along with exact addition and deletion counts.
 */
export function computeUnifiedDiff(
  relativePath: string,
  beforeContent: string,
  afterContent: string,
): ComputedDiff {
  const beforeLines = beforeContent.length > 0 ? beforeContent.split('\n') : [];
  const afterLines = afterContent.length > 0 ? afterContent.split('\n') : [];

  const m = beforeLines.length;
  const n = afterLines.length;

  // LCS matrix for accurate minimal line diffs (bounded for text files)
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (beforeLines[i] === afterLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const diffLines: string[] = [
    `--- a/${relativePath}`,
    `+++ b/${relativePath}`,
    `@@ -1,${m} +1,${n} @@`,
  ];

  let i = 0;
  let j = 0;
  let additions = 0;
  let deletions = 0;

  while (i < m && j < n) {
    if (beforeLines[i] === afterLines[j]) {
      diffLines.push(` ${beforeLines[i]}`);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diffLines.push(`-${beforeLines[i]}`);
      deletions += 1;
      i += 1;
    } else {
      diffLines.push(`+${afterLines[j]}`);
      additions += 1;
      j += 1;
    }
  }

  while (i < m) {
    diffLines.push(`-${beforeLines[i]}`);
    deletions += 1;
    i += 1;
  }
  while (j < n) {
    diffLines.push(`+${afterLines[j]}`);
    additions += 1;
    j += 1;
  }

  return {
    unifiedDiff: diffLines.join('\n'),
    additions,
    deletions,
  };
}
