// Smoke test for the static site. No dependencies: runs on plain Node 22.
// Checks that site/index.html exists and has a non-empty <title>, that every JavaScript file under site/, worker/
// and tools/ parses (node --check), and that no login credential sits next to its hash.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const failures = [];

const page = join('site', 'index.html');
if (!existsSync(page)) {
  failures.push(`${page} is missing`);
} else {
  const html = readFileSync(page, 'utf8');
  if (!html.startsWith('<!DOCTYPE html>')) failures.push(`${page} does not start with <!DOCTYPE html>`);
  const title = html.match(/<title>([^<]*)<\/title>/);
  if (!title || !title[1].trim()) failures.push(`${page} has no <title>`);
  if (/\{\{/.test(html)) failures.push(`${page} still has a {{placeholder}}`);
}

function jsFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : jsFiles(path);
    return /\.(m?js)$/.test(name) ? [path] : [];
  });
}

const scripts = [...jsFiles('site'), ...jsFiles('worker'), ...jsFiles('tools')];
for (const file of scripts) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (error) {
    failures.push(`${file} does not parse:\n${error.stderr}`);
  }
}

const config = readFileSync(join('site', 'js', 'config.js'), 'utf8');
if (!/salt: '[0-9a-f]{32}'/.test(config) || !/hash: '[0-9a-f]{64}'/.test(config)) failures.push('site/js/config.js has no salted LOGIN hash');
if (/\b(user|password|pass)\s*:/i.test(config)) failures.push('site/js/config.js names a user or a password: only the hash belongs there');

if (failures.length) {
  console.error(`Smoke test failed (${failures.length}):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Smoke test passed: ${page} and ${scripts.length} script file(s) checked.`);
