import fs from 'fs';
import path from 'path';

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

const md = [
  '# Third-Party Licenses',
  '',
  `Total packages scanned: **${entries.length}**`,
  '',
  '## Non-Permissive / Copyleft / Other Licenses',
  '',
  '| Package | Version | License |',
  '|---|---|---|',
  ...nonPermissive.map((e) => `| ${e.name} | ${e.version} | ${e.license} |`),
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
