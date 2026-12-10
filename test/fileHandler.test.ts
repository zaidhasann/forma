// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { detectFile, generateUniqueOutputPath } from '../src/main/fileHandler';

describe('fileHandler magic-byte detection', () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-detect-'));
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const cases: Array<{ name: string; bytes: Buffer; expected: string | null; verified: boolean }> = [
    { name: 'a.pdf', bytes: Buffer.from('%PDF-1.7\n'), expected: 'pdf', verified: true },
    { name: 'a.png', bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), expected: 'png', verified: true },
    { name: 'a.jpg', bytes: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), expected: 'jpg', verified: true },
    { name: 'a.gif', bytes: Buffer.from('GIF89a\x01\x00'), expected: 'gif', verified: true },
    { name: 'a.tiff', bytes: Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00]), expected: 'tiff', verified: true },
    { name: 'a.bmp', bytes: Buffer.from([0x42, 0x4d, 0x10, 0x00]), expected: 'bmp', verified: true },
    { name: 'a.flac', bytes: Buffer.from('fLaC\x00\x00\x00\x22'), expected: 'flac', verified: true },
    { name: 'a.ogg', bytes: Buffer.from('OggS\x00\x02vorbis'), expected: 'ogg', verified: true },
    { name: 'a.opus', bytes: Buffer.from('OggS\x00\x02OpusHead'), expected: 'opus', verified: true },
    { name: 'a.aac', bytes: Buffer.from([0xff, 0xf1, 0x50, 0x80]), expected: 'aac', verified: true },
    { name: 'a.mp3', bytes: Buffer.from('ID3\x03\x00\x00'), expected: 'mp3', verified: true },
    { name: 'a.rtf', bytes: Buffer.from('{\\rtf1\\ansi'), expected: 'rtf', verified: true },
    { name: 'a.heic', bytes: Buffer.from('\x00\x00\x00\x18ftypheic\x00\x00\x00\x00'), expected: null, verified: false },
    { name: 'a.txt', bytes: Buffer.from('Hello UTF-8'), expected: 'txt', verified: true },
  ];

  for (const c of cases) {
    it(`detects ${c.name}`, async () => {
      const p = path.join(tmpDir, c.name);
      fs.writeFileSync(p, c.bytes);
      const res = await detectFile(p);
      expect(res.detectedFormat).toBe(c.expected);
      expect(res.signatureVerified).toBe(c.verified);
    });
  }

  it('never overwrites existing output filenames', async () => {
    const input = path.join(tmpDir, 'doc.pdf');
    fs.writeFileSync(input, '%PDF-1.7');
    fs.writeFileSync(path.join(tmpDir, 'doc_converted.png'), 'existing');
    const unique = await generateUniqueOutputPath(input, 'png');
    expect(unique.outputName).toBe('doc_converted_1.png');
  });
});
