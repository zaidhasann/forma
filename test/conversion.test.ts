import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import sharp from 'sharp';
import mammoth from 'mammoth';
import { TOOLS_MANIFEST } from '../src/shared/tools/manifest';
import { detectFile } from '../src/main/fileHandler';
import { convertImage } from '../src/main/services/image/imageService';
import {
  convertPdfToDocx,
  convertPdfToHtml,
  convertPdfToImageInChild,
  convertPdfToText,
  convertToPdf,
} from '../src/main/services/pdf/pdfService';
import { convertMedia } from '../src/main/services/audio/mediaService';
import { convertDocument } from '../src/main/services/document/documentService';

const FIXTURES_DIR = path.resolve('test/fixtures');

describe('Data-driven conversion suite over TOOLS_MANIFEST', () => {
  let tmpDir: string;

  const passedIds = new Set<string>();

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-conv-suite-'));
  });

  afterAll(() => {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // ignore Windows EBUSY on temp cleanup
    }
    const outDir = path.resolve('test-results');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
      path.join(outDir, 'tools.json'),
      JSON.stringify({ passedIds: Array.from(passedIds) }, null, 2)
    );
  });

  for (const tool of TOOLS_MANIFEST) {
    const inputExt = tool.inputs[0];
    it(`${tool.id} (${tool.engine})`, async () => {
      const inputPath = path.join(FIXTURES_DIR, `sample.${inputExt}`);
      expect(fs.existsSync(inputPath)).toBe(true);

      const outPath = path.join(tmpDir, `${tool.id}.${tool.output}`);

      if (tool.engine === 'sharp') {
        await convertImage(inputPath, outPath, tool.output, () => {});
        const meta = await sharp(outPath).metadata();
        expect(meta.width).toBeGreaterThan(0);
      } else if (tool.engine === 'pdfCreate') {
        await convertToPdf(inputPath, outPath, inputExt, () => {});
        const det = await detectFile(outPath);
        expect(det.detectedFormat).toBe('pdf');
        expect(det.signatureVerified).toBe(true);
      } else if (tool.engine === 'pdfRender') {
        const outs = await convertPdfToImageInChild(
          inputPath,
          outPath,
          tool.output as 'png' | 'jpg' | 'webp',
          () => {}
        );
        expect(outs.length).toBe(2);
        const meta = await sharp(outs[0]).metadata();
        expect(meta.width).toBeGreaterThan(0);
      } else if (tool.engine === 'pdfText') {
        if (tool.output === 'html') {
          await convertPdfToHtml(inputPath, outPath, () => {});
        } else {
          await convertPdfToText(inputPath, outPath, () => {});
        }
        const txt = fs.readFileSync(outPath, 'utf8');
        expect(txt.length).toBeGreaterThan(0);
      } else if (tool.engine === 'pdfDocx') {
        await convertPdfToDocx(inputPath, outPath, () => {});
        const extracted = await mammoth.extractRawText({ path: outPath });
        expect(extracted.value.length).toBeGreaterThan(0);
      } else if (tool.engine === 'document') {
        await convertDocument(inputPath, outPath, inputExt, tool.output, () => {});
        expect(fs.statSync(outPath).size).toBeGreaterThan(0);
      } else if (tool.engine === 'ffmpeg') {
        await convertMedia(inputPath, outPath, tool.output, () => {}, () => {});
        expect(fs.statSync(outPath).size).toBeGreaterThan(0);
      }
      passedIds.add(tool.id);
      const outDir = path.resolve('test-results');
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(
        path.join(outDir, 'tools.json'),
        JSON.stringify({ passedIds: Array.from(passedIds) }, null, 2)
      );
    }, 30000);
  }

  it('cancellation aborts PDF->DOCX cleanly', async () => {
    const controller = new AbortController();
    controller.abort();
    const outPath = path.join(tmpDir, 'cancelled.docx');
    await expect(
      convertPdfToDocx(path.join(FIXTURES_DIR, 'sample.pdf'), outPath, () => {}, controller.signal)
    ).rejects.toThrow('cancelled');
    expect(fs.existsSync(outPath)).toBe(false);
  });
});
