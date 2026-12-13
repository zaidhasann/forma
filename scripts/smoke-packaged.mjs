// SPDX-License-Identifier: AGPL-3.0-or-later
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const exePath = path.resolve('release', 'win-unpacked', 'Forma.exe');
const workerPath = path.resolve('scripts', 'smoke-worker.cjs');

if (!fs.existsSync(exePath)) {
  console.error(`Packaged executable not found: ${exePath}`);
  process.exit(1);
}

console.log(`Launching packaged smoke worker via ${exePath} (ELECTRON_RUN_AS_NODE=1)`);
const res = spawnSync(exePath, [workerPath], {
  stdio: 'inherit',
  env: {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
  },
});

if (res.error) {
  console.error('Failed to launch Forma.exe:', res.error);
  process.exit(1);
}

process.exit(res.status ?? 1);
