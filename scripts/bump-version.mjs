// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs';
import path from 'path';

const version = process.argv[2];
if (!version || !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(version)) {
  console.error('Usage: node scripts/bump-version.mjs <semver>');
  process.exit(1);
}

for (const rel of ['package.json', 'website/package.json']) {
  const full = path.resolve(rel);
  const pkg = JSON.parse(fs.readFileSync(full, 'utf8'));
  pkg.version = version;
  fs.writeFileSync(full, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
  console.log(`Updated ${rel} to ${version}`);
}

console.log(`Next: git add package.json website/package.json && git commit -m "chore: release v${version}" && git tag v${version}`);
