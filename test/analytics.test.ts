// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const FORBIDDEN = ['analytics', 'telemetry', 'plausible', 'umami', 'gtag', 'posthog'];

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe('Desktop app has zero analytics or telemetry', () => {
  it('src/ contains no analytics/telemetry/tracker strings', () => {
    const files = walkFiles(path.resolve('src'));
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8').toLowerCase();
      for (const word of FORBIDDEN) {
        expect(content, `${file} contains ${word}`).not.toContain(word);
      }
    }
  });
});
