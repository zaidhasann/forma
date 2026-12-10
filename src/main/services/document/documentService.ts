// SPDX-License-Identifier: AGPL-3.0-or-later
import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import mammoth from 'mammoth';
import { findLibreOfficePath } from '../../conversionRegistry';
import { SupportedFormat } from '../../../shared/types/conversion';

const execFileAsync = promisify(execFile);

export async function convertDocument(
  inputPath: string,
  outputPath: string,
  sourceFormat: SupportedFormat,
  targetFormat: SupportedFormat,
  onProgress: (percent: number, status: string) => void,
  signal?: AbortSignal
): Promise<void> {
  if (signal?.aborted) throw new Error('Conversion cancelled');
  onProgress(20, 'Reading document...');

  if (sourceFormat === 'docx' && targetFormat === 'html') {
    const result = await mammoth.convertToHtml({ path: inputPath });
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Converted Document</title></head><body>${result.value}</body></html>`;
    await fs.writeFile(outputPath, html, 'utf8');
    onProgress(100, 'Document converted');
    return;
  }

  if (sourceFormat === 'docx' && targetFormat === 'txt') {
    const result = await mammoth.extractRawText({ path: inputPath });
    await fs.writeFile(outputPath, result.value, 'utf8');
    onProgress(100, 'Document converted');
    return;
  }

  if (sourceFormat === 'txt' && targetFormat === 'docx') {
    const text = await fs.readFile(inputPath, 'utf8');
    const lines = text.replace(/\r\n/g, '\n').split('\n');
    const doc = new Document({
      sections: [
        {
          children: lines.map(
            (line) =>
              new Paragraph({
                children: [new TextRun(line)],
              })
          ),
        },
      ],
    });
    onProgress(65, 'Building DOCX...');
    const buffer = await Packer.toBuffer(doc);
    await fs.writeFile(outputPath, buffer);
    onProgress(100, 'Document converted');
    return;
  }

  if (sourceFormat === 'txt' && targetFormat === 'html') {
    const text = await fs.readFile(inputPath, 'utf8');
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre>${escaped}</pre></body></html>`;
    await fs.writeFile(outputPath, html, 'utf8');
    onProgress(100, 'Document converted');
    return;
  }

  if (sourceFormat === 'html' && targetFormat === 'txt') {
    const html = await fs.readFile(inputPath, 'utf8');
    const stripped = html
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    await fs.writeFile(outputPath, stripped, 'utf8');
    onProgress(100, 'Document converted');
    return;
  }

  throw new Error(`Unsupported document conversion: ${sourceFormat} -> ${targetFormat}`);
}

export async function convertWithLibreOffice(
  inputPath: string,
  outputPath: string,
  targetFormat: SupportedFormat,
  onProgress: (percent: number, status: string) => void,
  signal?: AbortSignal
): Promise<void> {
  if (signal?.aborted) throw new Error('Conversion cancelled');
  const soffice = findLibreOfficePath();
  if (!soffice) {
    throw new Error('LibreOffice is not installed on this system.');
  }

  onProgress(20, 'Starting LibreOffice...');
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'forma-lo-'));

  try {
    onProgress(50, `Converting to ${targetFormat.toUpperCase()}...`);
    await execFileAsync(
      soffice,
      ['--headless', '--convert-to', targetFormat, '--outdir', tempDir, inputPath],
      { timeout: 60_000, signal }
    );

    const baseName = path.basename(inputPath, path.extname(inputPath));
    const generated = path.join(tempDir, `${baseName}.${targetFormat}`);
    const stat = await fs.stat(generated);
    if (!stat.isFile() || stat.size === 0) {
      throw new Error(`LibreOffice produced an empty ${targetFormat.toUpperCase()} file.`);
    }
    await fs.copyFile(generated, outputPath);
    onProgress(100, 'Conversion complete');
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
