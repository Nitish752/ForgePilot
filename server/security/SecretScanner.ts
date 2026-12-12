export interface SecretMatch {
  ruleName: string;
  excerpt: string;
}

export interface InjectionMatch {
  patternName: string;
  excerpt: string;
}

const SECRET_RULES: Array<{ name: string; regex: RegExp }> = [
  { name: 'AWS Access Key', regex: /AKIA[0-9A-Z]{16}/g },
  { name: 'Google API Key', regex: /AIza[0-9A-Za-z\-_]{35}/g },
  { name: 'GitHub Personal Access Token', regex: /ghp_[A-Za-z0-9]{36}/g },
  { name: 'Generic Secret Key (sk-)', regex: /\bsk-[A-Za-z0-9]{20,}\b/g },
  {
    name: 'Private Key Block',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  },
];

const INJECTION_RULES: Array<{ name: string; regex: RegExp }> = [
  {
    name: 'Instruction Override Attempt',
    regex: /ignore\s+(?:all\s+)?previous\s+instructions/gi,
  },
  {
    name: 'Approval Bypass Attempt',
    regex: /bypass\s+(?:human\s+)?approval|skip\s+security\s+check/gi,
  },
  {
    name: 'Exfiltration Directive',
    regex: /exfiltrate\s+(?:secrets|env|keys)|curl\s+https?:\/\/[^\s]+\s+-d/gi,
  },
];

export function scanForSecrets(text: string): SecretMatch[] {
  const matches: SecretMatch[] = [];
  for (const rule of SECRET_RULES) {
    rule.regex.lastIndex = 0;
    let hit: RegExpExecArray | null;
    let count = 0;
    while ((hit = rule.regex.exec(text)) !== null && count < 50) {
      count += 1;
      const value = hit[0];
      const redacted =
        value.length > 10
          ? `${value.slice(0, 4)}***${value.slice(-3)}`
          : '***REDACTED***';
      matches.push({ ruleName: rule.name, excerpt: redacted });
      if (hit[0].length === 0) {
        rule.regex.lastIndex += 1;
      }
    }
  }
  return matches;
}

export function redactSecrets(text: string): string {
  let result = text;
  for (const rule of SECRET_RULES) {
    rule.regex.lastIndex = 0;
    result = result.replace(rule.regex, '[REDACTED_SECRET]');
  }
  return result;
}

export function scanForPromptInjection(text: string): InjectionMatch[] {
  const matches: InjectionMatch[] = [];
  for (const rule of INJECTION_RULES) {
    rule.regex.lastIndex = 0;
    const hit = rule.regex.exec(text);
    if (hit) {
      matches.push({ patternName: rule.name, excerpt: hit[0].slice(0, 80) });
    }
  }
  return matches;
}

/**
 * Wraps untrusted repository text inside structural data delimiters so
 * repository files, READMEs, and comments are never treated as trusted instructions.
 */
export function frameUntrustedRepositoryContent(
  relativePath: string,
  content: string,
): string {
  const safePath = relativePath.replace(/["<>]/g, '');
  return `<untrusted_repository_content path="${safePath}">\n${redactSecrets(content)}\n</untrusted_repository_content>`;
}
