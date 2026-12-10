// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const pkgJson = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
const runtimeDeps = new Set(Object.keys(pkgJson.dependencies || {}));

const nmDir = path.resolve('node_modules');
const entries = [];

function readPkg(pkgPath) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const license =
      typeof pkg.license === 'string'
        ? pkg.license
        : pkg.license?.type || 'UNKNOWN';
    entries.push({ name: pkg.name, version: pkg.version, license });
  } catch {
    // ignore
  }
}

for (const item of fs.readdirSync(nmDir)) {
  if (item.startsWith('.')) continue;
  const full = path.join(nmDir, item);
  if (item.startsWith('@')) {
    for (const sub of fs.readdirSync(full)) {
      readPkg(path.join(full, sub, 'package.json'));
    }
  } else {
    readPkg(path.join(full, 'package.json'));
  }
}

entries.sort((a, b) => a.name.localeCompare(b.name));

const permissiveRe = /^(MIT|ISC|BSD(-[23]-Clause)?|Apache-2\.0|0BSD|CC0-1\.0|Unlicense)$/i;
const nonPermissive = entries.filter((e) => !permissiveRe.test(e.license));

let ffmpegVersion = 'unavailable';
let ffmpegBuildconf = 'unavailable';
try {
  const ffmpegStatic = require('ffmpeg-static');
  if (ffmpegStatic && fs.existsSync(ffmpegStatic)) {
    ffmpegVersion = execFileSync(ffmpegStatic, ['-version'], { encoding: 'utf8' }).trim();
    ffmpegBuildconf = execFileSync(ffmpegStatic, ['-buildconf'], { encoding: 'utf8' }).trim();
  }
} catch {
  // ignore
}

const runtimeEntries = entries.filter((e) => runtimeDeps.has(e.name));
const ALLOWLIST = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'Apache-2.0',
  'OFL-1.1',
  'Apache-2.0 AND LGPL-3.0-or-later',
  'GPL-3.0-or-later',
  'AGPL-3.0-or-later',
  'MPL-2.0',
  '0BSD',
  'CC0-1.0',
  'Unlicense',
  'Python-2.0',
  'BlueOak-1.0.0',
]);
const disallowed = runtimeEntries.filter((e) => !ALLOWLIST.has(e.license));
if (disallowed.length > 0) {
  console.error('Disallowed runtime licenses:', disallowed);
  process.exit(1);
}

const md = [
  '# Third-Party Licenses',
  '',
  `Total packages scanned: **${entries.length}** (Runtime dependencies: **${runtimeEntries.length}**)`,
  '',
  '## Runtime Dependencies',
  '',
  '| Package | Version | License |',
  '|---|---|---|',
  ...runtimeEntries.map((e) => `| ${e.name} | ${e.version} | ${e.license} |`),
  '',
  '## Non-Permissive / Copyleft / Other Licenses',
  '',
  '| Package | Version | License |',
  '|---|---|---|',
  ...nonPermissive.map((e) => `| ${e.name} | ${e.version} | ${e.license} |`),
  '',
  '## Bundled FFmpeg (`ffmpeg-static`)',
  '',
  '```',
  ffmpegVersion,
  '```',
  '',
  '### FFmpeg Build Configuration',
  '',
  '```',
  ffmpegBuildconf,
  '```',
  '',
  '## All Packages',
  '',
  '| Package | Version | License |',
  '|---|---|---|',
  ...entries.map((e) => `| ${e.name} | ${e.version} | ${e.license} |`),
  '',
];

fs.mkdirSync(path.resolve('docs'), { recursive: true });
fs.writeFileSync(path.resolve('docs/THIRD_PARTY_LICENSES.md'), md.join('\n'));

console.log('Non-MIT/ISC/BSD/Apache packages:');
for (const e of nonPermissive) {
  console.log(`- ${e.name}@${e.version}: ${e.license}`);
}
