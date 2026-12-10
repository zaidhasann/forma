// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { convertImage } from '../src/main/services/image/imageService';
import {
  convertPdfToDocx,
  convertPdfToHtml,
  convertPdfToImage,
  convertPdfToText,
} from '../src/main/services/pdf/pdfService';
import { convertDocument } from '../src/main/services/document/documentService';

const FIXTURES = path.resolve('test/fixtures');

describe('AbortSignal cancellation across engines', () => {
  let tmpDir: string;

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-cancel-'));
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('cancels sharp image conversion with no partial file', async () => {
    const ac = new AbortController();
    ac.abort();
    const out = path.join(tmpDir, 'c.webp');
    await expect(
      convertImage(path.join(FIXTURES, 'sample.png'), out, 'webp', () => {}, ac.signal)
    ).rejects.toThrow('cancelled');
    expect(fs.existsSync(out)).toBe(false);
  });

  it('cancels PDF->TXT with no partial file', async () => {
    const ac = new AbortController();
    ac.abort();
    const out = path.join(tmpDir, 'c.txt');
    await expect(
      convertPdfToText(path.join(FIXTURES, 'sample.pdf'), out, () => {}, ac.signal)
    ).rejects.toThrow('cancelled');
    expect(fs.existsSync(out)).toBe(false);
  });

  it('cancels PDF->HTML with no partial file', async () => {
    const ac = new AbortController();
    ac.abort();
    const out = path.join(tmpDir, 'c.html');
    await expect(
      convertPdfToHtml(path.join(FIXTURES, 'sample.pdf'), out, () => {}, ac.signal)
    ).rejects.toThrow('cancelled');
    expect(fs.existsSync(out)).toBe(false);
  });

  it('cancels PDF->Image and cleans up _pages folder', async () => {
    const ac = new AbortController();
    ac.abort();
    const out = path.join(tmpDir, 'sample_converted.png');
    await expect(
      convertPdfToImage(path.join(FIXTURES, 'sample.pdf'), out, 'png', () => {}, {}, ac.signal)
    ).rejects.toThrow('cancelled');
    expect(fs.existsSync(path.join(tmpDir, 'sample_pages'))).toBe(false);
  });

  it('cancels PDF->DOCX with no partial file', async () => {
    const ac = new AbortController();
    ac.abort();
    const out = path.join(tmpDir, 'c.docx');
    await expect(
      convertPdfToDocx(path.join(FIXTURES, 'sample.pdf'), out, () => {}, ac.signal)
    ).rejects.toThrow('cancelled');
    expect(fs.existsSync(out)).toBe(false);
  });

  it('cancels document conversion with no partial file', async () => {
    const ac = new AbortController();
    ac.abort();
    const out = path.join(tmpDir, 'doc_c.html');
    await expect(
      convertDocument(path.join(FIXTURES, 'sample.docx'), out, 'docx', 'html', () => {}, ac.signal)
    ).rejects.toThrow('cancelled');
    expect(fs.existsSync(out)).toBe(false);
  });

  it('survives when pdfRenderWorker child process is killed mid-render', async () => {
    const { fork } = await import('child_process');
    const workerPath = path.resolve('dist-electron/main/services/pdf/pdfRenderWorker.js');
    const out = path.join(tmpDir, 'killed_render.png');
    const exitPromise = new Promise<{ code: number | null; signal: string | null }>((resolve) => {
      const child = fork(workerPath, [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
      child.on('exit', (code, signal) => resolve({ code, signal }));
      child.send({
        inputPath: path.join(FIXTURES, 'sample.pdf'),
        outputPath: out,
        targetFormat: 'png',
      });
      setTimeout(() => child.kill('SIGKILL'), 20);
    });
    const res = await exitPromise;
    expect(res.code !== 0 || res.signal !== null).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, 'sample_pages'))).toBe(false);
  });
});
