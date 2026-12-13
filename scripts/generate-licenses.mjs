// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs';
import path from 'path';

const pkgJson = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
const runtimeDeps = new Set(Object.keys(pkgJson.dependencies || {}));

const nmDir = path.resolve('node_modules');
const entries = [];

const PLATFORM_OPTIONAL_RE =
  /^(@img\/sharp-|lightningcss-|@rolldown\/|@esbuild\/|@rollup\/|@tailwindcss\/oxide-|@emnapi\/runtime$|napi-windows-process-start-time$)/;

function resolveLicense(pkg) {
  if (typeof pkg.license === 'string' && pkg.license.trim()) {
    return pkg.license.trim();
  }
  if (pkg.license && typeof pkg.license.type === 'string' && pkg.license.type.trim()) {
    return pkg.license.type.trim();
  }
  if (Array.isArray(pkg.licenses) && pkg.licenses.length > 0) {
    const types = pkg.licenses
      .map((l) => (typeof l === 'string' ? l : l?.type))
      .filter(Boolean);
    if (types.length > 0) return types.join(' OR ');
  }
  return 'UNKNOWN';
}

function readPkg(pkgPath) {
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (!pkg.name || PLATFORM_OPTIONAL_RE.test(pkg.name)) return;
    entries.push({
      name: pkg.name,
      version: pkg.version,
      license: resolveLicense(pkg),
    });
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

// Locale-independent comparator for deterministic output on Windows and Linux
entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

const permissiveRe = /^(MIT|ISC|BSD(-[23]-Clause)?|Apache-2\.0|0BSD|CC0-1\.0|Unlicense)$/i;
const nonPermissive = entries.filter((e) => !permissiveRe.test(e.license));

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

const unknownRuntime = runtimeEntries.filter((e) => e.license === 'UNKNOWN');
if (unknownRuntime.length > 0) {
  console.error('Runtime dependencies with UNKNOWN license:', unknownRuntime);
  process.exit(1);
}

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
  '> Note: Platform-specific optional native packages (`@img/sharp-*`, `lightningcss-*`, `@rolldown/*`, `@esbuild/*`, `@rollup/*`, `@tailwindcss/oxide-*`) are omitted from the cross-platform table below. The Windows installer ships the `win32-x64` native binaries for `sharp` (`@img/sharp-win32-x64` / `libvips`, LGPL-3.0-or-later) and `ffmpeg-static` (GPL-3.0-or-later).',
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
  'The exact FFmpeg version and `-buildconf` output for the bundled Windows binary are recorded in [docs/FFMPEG_BUILDCONF.txt](./FFMPEG_BUILDCONF.txt).',
  '',
  '## All Packages',
  '',
  '| Package | Version | License |',
  '|---|---|---|',
  ...entries.map((e) => `| ${e.name} | ${e.version} | ${e.license} |`),
  '',
];

fs.mkdirSync(path.resolve('docs'), { recursive: true });
fs.writeFileSync(
  path.resolve('docs/THIRD_PARTY_LICENSES.md'),
  md.join('\n').replace(/\r\n/g, '\n'),
  'utf8',
);

console.log('Non-MIT/ISC/BSD/Apache packages:');
for (const e of nonPermissive) {
  console.log(`- ${e.name}@${e.version}: ${e.license}`);
}
