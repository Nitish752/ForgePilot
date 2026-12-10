export const ARCHIVE_LIMITS = {
  maxCompressedBytes: 15 * 1024 * 1024, // 15 MB
  maxUncompressedBytes: 50 * 1024 * 1024, // 50 MB
  maxFiles: 1500,
  maxSingleFileBytes: 512 * 1024, // 512 KB
  maxCompressionRatio: 50,
} as const;

export interface PathExclusionVerdict {
  allowed: boolean;
  normalizedPath: string;
  reason?: string;
}

const EXCLUDED_DIR_SEGMENTS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.next',
  'coverage',
  '__pycache__',
  '.venv',
  'venv',
]);

const SENSITIVE_FILE_PATTERNS: Array<{ regex: RegExp; reason: string }> = [
  { regex: /(^|\/)\.env($|\.(?!example$|sample$|template$).+)/i, reason: 'Sensitive environment file (.env*)' },
  { regex: /\.(pem|key|p12|pfx|jks|keystore)$/i, reason: 'Private key or certificate material' },
  { regex: /(^|\/)(id_rsa|id_ed25519|id_dsa)(\.pub)?$/i, reason: 'SSH key material' },
  { regex: /(^|\/).*(credentials|service[-_]?account).*\.json$/i, reason: 'Cloud credential manifest' },
  { regex: /(^|\/)\.(npmrc|pypirc|netrc|dockercfg)$/i, reason: 'Package/registry credential file' },
];

/**
 * Normalizes archive entry paths and rejects ZIP Slip traversal, absolute paths,
 * drive letters, null bytes, and sensitive/excluded directories or secret files.
 */
export function evaluateArchiveEntryPath(rawPath: string): PathExclusionVerdict {
  if (!rawPath || rawPath.includes('\0')) {
    return {
      allowed: false,
      normalizedPath: rawPath,
      reason: 'Invalid path containing null byte or empty entry',
    };
  }

  const unified = rawPath.replace(/\\/g, '/').trim();

  if (unified.startsWith('/') || /^[a-zA-Z]:/.test(unified)) {
    return {
      allowed: false,
      normalizedPath: unified,
      reason: 'Path traversal blocked: absolute path or drive prefix',
    };
  }

  const segments = unified.split('/').filter((seg) => seg.length > 0 && seg !== '.');
  if (segments.length === 0) {
    return { allowed: false, normalizedPath: '', reason: 'Directory or empty entry' };
  }

  for (const segment of segments) {
    if (segment === '..') {
      return {
        allowed: false,
        normalizedPath: unified,
        reason: 'Path traversal blocked: parent directory reference (..)',
      };
    }
    if (EXCLUDED_DIR_SEGMENTS.has(segment)) {
      return {
        allowed: false,
        normalizedPath: segments.join('/'),
        reason: `Excluded directory (${segment}/)`,
      };
    }
  }

  const normalizedPath = segments.join('/');

  for (const rule of SENSITIVE_FILE_PATTERNS) {
    if (rule.regex.test(normalizedPath)) {
      return {
        allowed: false,
        normalizedPath,
        reason: rule.reason,
      };
    }
  }

  return { allowed: true, normalizedPath };
}

export function isLikelyBinaryBuffer(bytes: Uint8Array): boolean {
  const sampleLength = Math.min(bytes.length, 4096);
  let nonTextCount = 0;
  for (let i = 0; i < sampleLength; i += 1) {
    const b = bytes[i];
    if (b === 0) return true;
    if (b < 7 || (b > 14 && b < 32)) {
      nonTextCount += 1;
    }
  }
  return sampleLength > 0 && nonTextCount / sampleLength > 0.15;
}
