#!/usr/bin/env node
/**
 * Pre-commit privacy & secret guard for the public SJ Cad repository.
 * Inspects staged filenames and added diff lines (`git diff --cached`) and
 * refuses commits containing secrets, credential files, home-network IPs,
 * or hardcoded local user home paths.
 *
 * Usage:
 *   node scripts/check-staged-privacy.mjs           # check staged changes
 *   node scripts/check-staged-privacy.mjs --self-test
 */

import { execFileSync } from 'node:child_process';

const FORBIDDEN_FILENAMES = [
  /(?:^|\/)\.env(?:\..+)?$/i,
  /\.(?:pem|key|p12|pfx|jks|kdbx|ovpn)$/i,
  /(?:^|\/)(?:id_rsa|id_ed25519|id_ecdsa|authorized_keys)(?:\.|$)/i,
  /(?:^|\/).*credentials.*\.json$/i,
  /(?:^|\/).*service[-_]?account.*\.json$/i,
];

const ALLOWED_FILENAMES = [/(?:^|\/)\.env\.example$/i];

// Construct token prefixes via concatenation so this script never matches itself.
const SECRET_RULES = [
  {
    name: 'GitHub token',
    regex: new RegExp(`\\b(?:gh[pousr]_|github_${'pat'}_)[A-Za-z0-9_]{20,}`),
  },
  {
    name: 'AWS access key',
    regex: new RegExp(`\\b(?:AK${'IA'}|AS${'IA'})[0-9A-Z]{16}\\b`),
  },
  {
    name: 'Google / Gemini API key',
    regex: new RegExp(`\\bAI${'za'}[0-9A-Za-z_-]{35}\\b`),
  },
  {
    name: 'OpenAI / Anthropic API key',
    regex: new RegExp(`\\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}`),
  },
  {
    name: 'Slack token',
    regex: new RegExp(`\\bxox[baprs]-[A-Za-z0-9-]{10,}`),
  },
  {
    name: 'Private key block',
    regex: new RegExp(`-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE ${'KEY'}-----`),
  },
  {
    name: 'Database connection string with credentials',
    regex: /(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis|amqps?):\/\/[^/\s'"]+:[^@\s'"]+@[^\s'"]+/i,
  },
  {
    name: 'Service-account JSON private_key_id',
    regex: /"private_key_id"\s*:\s*"[a-f0-9]{16,}"/i,
  },
];

// RFC 1918 home/private IPv4 ranges: 10.x.x.x, 192.168.x.x, 172.16-31.x.x
const OCTET = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const PRIVATE_IP_REGEX = new RegExp(
  `(?<![0-9.])(?:10\\.${OCTET}\\.${OCTET}\\.${OCTET}|192\\.168\\.${OCTET}\\.${OCTET}|172\\.(?:1[6-9]|2\\d|3[01])\\.${OCTET}\\.${OCTET})(?![0-9.])`,
);

// Hardcoded local OS user paths (ignore documentation placeholders like <user>)
const USER_HOME_PATH_REGEX =
  /(?:\/home\/(?!<)[a-zA-Z0-9._-]{2,}|\/Users\/(?!<)[a-zA-Z0-9._-]{2,}|C:\\Users\\(?!<)[a-zA-Z0-9._-]{2,})/;

export function scanFilename(filePath) {
  if (ALLOWED_FILENAMES.some((re) => re.test(filePath))) return [];
  for (const re of FORBIDDEN_FILENAMES) {
    if (re.test(filePath)) {
      return [`Forbidden secret/credential filename: ${filePath}`];
    }
  }
  return [];
}

export function scanAddedLine(filePath, lineText) {
  const hits = [];
  for (const rule of SECRET_RULES) {
    if (rule.regex.test(lineText)) {
      hits.push(`${filePath}: matched ${rule.name}`);
    }
  }
  const ipMatch = lineText.match(PRIVATE_IP_REGEX);
  if (ipMatch) {
    hits.push(`${filePath}: home/private network IP address (${ipMatch[0]})`);
  }
  const homeMatch = lineText.match(USER_HOME_PATH_REGEX);
  if (homeMatch) {
    hits.push(`${filePath}: hardcoded local user path (${homeMatch[0]})`);
  }
  return hits;
}

function runSelfTest() {
  const fakeGh = `${'ghp'}_${'A'.repeat(24)}`;
  const fakeHome = `/${'home'}/alice/projects/sjcad`;
  const fakeIp = ['192', '168', '1', '42'].join('.');
  const fakeIp10 = ['10', '0', '0', '15'].join('.');
  const fakeIp172 = ['172', '20', '5', '9'].join('.');

  const mustBlock = [
    ['.env filename', scanFilename('.env.local')],
    ['PEM key filename', scanFilename('certs/server.pem')],
    ['GitHub token', scanAddedLine('a.ts', `const t = "${fakeGh}";`)],
    ['192.168.x.x IP', scanAddedLine('a.ts', `const host = "${fakeIp}";`)],
    ['10.x.x.x IP', scanAddedLine('a.ts', `const host = "${fakeIp10}";`)],
    ['172.16-31.x.x IP', scanAddedLine('a.ts', `const host = "${fakeIp172}";`)],
    ['local user path', scanAddedLine('a.md', `cd ${fakeHome}`)],
  ];

  const mustAllow = [
    ['.env.example', scanFilename('.env.example')],
    ['placeholder path', scanAddedLine('a.md', 'cd /home/<user>/projects/sjcad')],
    ['localhost IP', scanAddedLine('a.ts', 'http://127.0.0.1:4173/')],
    ['normal TS code', scanAddedLine('a.ts', 'export const tol = 1e-6;')],
  ];

  let failed = false;
  for (const [label, res] of mustBlock) {
    if (res.length === 0) {
      console.error(`FAIL self-test (expected block): ${label}`);
      failed = true;
    }
  }
  for (const [label, res] of mustAllow) {
    if (res.length > 0) {
      console.error(`FAIL self-test (expected allow): ${label} -> ${res.join('; ')}`);
      failed = true;
    }
  }
  if (failed) process.exit(1);
  console.log('PASS check-staged-privacy self-test (7 block checks + 4 allow checks).');
}

function scanStaged() {
  const namesRaw = execFileSync(
    'git',
    ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
    { encoding: 'utf8' },
  );
  const stagedFiles = namesRaw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);

  if (stagedFiles.length === 0) {
    return [];
  }

  const violations = [];
  for (const file of stagedFiles) {
    violations.push(...scanFilename(file));
  }

  const diffRaw = execFileSync(
    'git',
    ['diff', '--cached', '--unified=0', '--no-color', '--diff-filter=ACMR'],
    { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 },
  );

  let currentFile = '';
  for (const line of diffRaw.split('\n')) {
    if (line.startsWith('+++ b/')) {
      currentFile = line.slice(6).trim();
      continue;
    }
    if (!line.startsWith('+') || line.startsWith('+++')) continue;
    if (!currentFile) continue;
    const addedText = line.slice(1);
    violations.push(...scanAddedLine(currentFile, addedText));
  }
  return violations;
}

if (process.argv.includes('--self-test')) {
  runSelfTest();
} else {
  const violations = scanStaged();
  if (violations.length > 0) {
    console.error('\n[privacy-guard] Commit blocked — sensitive content detected in staged changes:');
    for (const v of violations.slice(0, 30)) {
      console.error(`  - ${v}`);
    }
    if (violations.length > 30) {
      console.error(`  ... and ${violations.length - 30} more violation(s).`);
    }
    console.error(
      '\nRemove the secret, private IP, or local path before committing (or move private docs to sjcad-private).\n',
    );
    process.exit(1);
  }
}
