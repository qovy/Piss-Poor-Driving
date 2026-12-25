// Scans every file git would publish for things that look like credentials.
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const RULES = [
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})/],
  ['AWS key', /\bAKIA[0-9A-Z]{16}\b/],
  ['API key', /\b(sk-[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{35}|xox[abpr]-[A-Za-z0-9-]{10,}|npm_[A-Za-z0-9]{36})/],
  ['assigned secret', /(password|passwd|secret|api_?key|access_?token)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i],
  ['login in URL', /https?:\/\/[^/\s:@"']+:[^/\s:@"']+@/],
  ['email address', /[A-Za-z0-9._%+-]+@(gmail|proton|protonmail|outlook|hotmail|yahoo|icloud)\.[a-z]+/i],
];
const BAD_NAMES = /(^|\/)(\.env(\..*)?|\.npmrc|id_[a-z0-9]+|.*\.(pem|key|p12|pfx))$/;

const files = execSync('git ls-files -co --exclude-standard', { encoding: 'utf8' }).split('\n').filter(Boolean);
const problems = [];
for (const f of files) {
  if (BAD_NAMES.test(f)) problems.push(`${f}: file type should never be committed`);
  let text;
  try { text = readFileSync(f, 'utf8'); } catch { continue; }
  for (const [name, re] of RULES) if (re.test(text)) problems.push(`${f}: possible ${name}`);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`No secrets found in ${files.length} files.`);
