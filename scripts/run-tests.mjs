import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TEST_ROOTS = ['tests', 'src/apps/trackadvent/tests'];

function collectTests(relDir) {
  const absDir = path.join(ROOT, relDir);
  if (!fs.existsSync(absDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(absDir, { withFileTypes: true })) {
    const relPath = path.posix.join(relDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTests(relPath));
    } else if (entry.name.endsWith('.test.mjs')) {
      results.push(relPath);
    }
  }
  return results;
}

const files = TEST_ROOTS.flatMap(collectTests).sort();
if (files.length < 9) {
  console.error(`Expected at least 9 test files, found ${files.length}: ${files.join(', ')}`);
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ['--import', './scripts/ts-register.mjs', '--test', ...process.argv.slice(2), ...files],
  { cwd: ROOT, stdio: 'inherit' },
);

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
