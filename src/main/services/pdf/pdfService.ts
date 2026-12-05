import { execFile } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { promisify } from 'util';
import {
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import sharp from 'sharp';
import { SupportedFormat } from '../../../shared/types/conversion';

async function loadPdfJs() {
  const canvasMod = await import('@napi-rs/canvas');
  const g = globalThis as Record<string, unknown>;
  if (!g.Path2D) {
    g.Path2D = canvasMod.Path2D;
  }
  return import('pdfjs-dist/legacy/build/pdf.mjs');
}

export async function convertPdfToText(
  inputPath: string,
  outputPath: string,
  onProgress: (percent: number, status: string) => void
): Promise<void> {
  onProgress(10, 'Loading PDF...');
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(inputPath));
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const numPages = doc.numPages;

  const pageTexts: string[] = [];
  for (let i = 1; i <= numPages; i++) {
    const pct = Math.round(15 + (i / numPages) * 75);
    onProgress(pct, `Extracting text (page ${i}/${numPages})...`);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pageTexts.push(strings.join(' '));
  }

  const separator = numPages > 1 ? '\n\n--- Page Break ---\n\n' : '';
  await fs.writeFile(outputPath, pageTexts.join(separator), 'utf8');
  onProgress(100, 'Text extracted');
}

export async function convertPdfToHtml(
  inputPath: string,
  outputPath: string,
  onProgress: (percent: number, status: string) => void
): Promise<void> {
  onProgress(10, 'Loading PDF...');
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(inputPath));
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const numPages = doc.numPages;

  const sections: string[] = [];
  for (let i = 1; i <= numPages; i++) {
    const pct = Math.round(15 + (i / numPages) * 75);
    onProgress(pct, `Extracting page ${i}/${numPages}...`);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean)
      .join(' ')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    sections.push(`<section data-page="${i}"><p>${text}</p></section>`);
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>${path.basename(inputPath, '.pdf')}</title></head>
<body>
${sections.join('\n<hr />\n')}
</body>
</html>`;
  await fs.writeFile(outputPath, html, 'utf8');
  onProgress(100, 'HTML created');
}

const execFileAsync = promisify(execFile);

function getPdfToDocxScriptPath(): string {
  return path.resolve(__dirname, '../../../../scripts/pdf_to_docx.py').replace('app.asar', 'app.asar.unpacked');
}

export async function convertPdfToDocx(
  inputPath: string,
  outputPath: string,
  onProgress: (percent: number, status: string) => void
): Promise<{ warning?: string }> {
  onProgress(15, 'Converting PDF to editable DOCX...');
  const scriptPath = getPdfToDocxScriptPath();

  try {
    await execFileAsync('python', [scriptPath, inputPath, outputPath], {
      timeout: 120_000,
    });
    const stat = await fs.stat(outputPath);
    if (stat.isFile() && stat.size > 0) {
      onProgress(100, 'DOCX created');
      return {
        warning: 'Converted with pdf2docx (editable paragraphs, tables, and extracted diagrams).',
      };
    }
  } catch {
    // Fall back to Node.js structured text extraction if Python/pdf2docx is unavailable
  }

  onProgress(25, 'Extracting structured text...');
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(inputPath));
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const numPages = doc.numPages;

  const children: Paragraph[] = [];
  let totalChars = 0;

  for (let i = 1; i <= numPages; i++) {
    const pct = Math.round(30 + (i / numPages) * 55);
    onProgress(pct, `Reconstructing page ${i}/${numPages}...`);
    const page = await doc.getPage(i);
    const content = await page.getTextContent();

    const linesMap = new Map<
      number,
      { text: string; maxHeight: number; isBold: boolean }
    >();

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 4) * 4;
      const h = item.height || 11;
      const isBold =
        'fontName' in item &&
        typeof item.fontName === 'string' &&
        item.fontName.toLowerCase().includes('bold');

      const existing = linesMap.get(y);
      if (existing) {
        existing.text += ' ' + item.str;
        existing.maxHeight = Math.max(existing.maxHeight, h);
        existing.isBold = existing.isBold || isBold;
      } else {
        linesMap.set(y, { text: item.str, maxHeight: h, isBold });
      }
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const line = linesMap.get(y);
      if (!line || !line.text.trim()) continue;
      const clean = line.text.trim();
      totalChars += clean.length;

      const heading =
        line.maxHeight >= 18
          ? HeadingLevel.HEADING_1
          : line.maxHeight >= 14
            ? HeadingLevel.HEADING_2
            : undefined;

      children.push(
        new Paragraph({
          heading,
          children: [
            new TextRun({
              text: clean,
              bold: line.isBold || Boolean(heading),
            }),
          ],
        })
      );
    }

    if (i < numPages) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  if (totalChars < 10) {
    throw new Error(
      'This PDF appears to be scanned or image-only (no selectable text found). OCR is required to convert it to an editable DOCX.'
    );
  }

  onProgress(90, 'Building DOCX...');
  const wordDoc = new Document({
    sections: [{ children }],
  });
  const buffer = await Packer.toBuffer(wordDoc);
  await fs.writeFile(outputPath, buffer);
  onProgress(100, 'DOCX created');

  return {
    warning: 'Converted using structured text fallback (Python pdf2docx not detected).',
  };
}

export async function convertPdfToImage(
  inputPath: string,
  outputPath: string,
  targetFormat: 'png' | 'jpg' | 'jpeg' | 'webp',
  onProgress: (percent: number, status: string) => void,
  options: { scale?: number; quality?: number } = {}
): Promise<string[]> {
  onProgress(10, 'Loading PDF...');
  const pdfjs = await loadPdfJs();
  const canvasMod = await import('@napi-rs/canvas');
  const g = globalThis as Record<string, unknown>;
  if (!g.Path2D) {
    g.Path2D = canvasMod.Path2D;
  }

  const data = new Uint8Array(await fs.readFile(inputPath));
  const doc = await pdfjs.getDocument({ data, verbosity: 0 }).promise;
  const numPages = doc.numPages;
  const scale = options.scale ?? 2.0;
  const quality = options.quality ?? 92;

  const dir = path.dirname(outputPath);
  const baseName = path.basename(inputPath, path.extname(inputPath));
  const outputPaths: string[] = [];

  for (let i = 1; i <= numPages; i++) {
    const pct = Math.round(15 + (i / numPages) * 80);
    onProgress(pct, `Rendering page ${i}/${numPages}...`);

    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale });
    const width = Math.ceil(viewport.width);
    const height = Math.ceil(viewport.height);

    const canvas = canvasMod.createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    await page.render({
      canvasContext: ctx as never,
      viewport,
      canvas: canvas as never,
    }).promise;

    const pngBuf = canvas.toBuffer('image/png');
    const pageOutPath =
      numPages === 1
        ? outputPath
        : path.join(dir, `${baseName}_page_${i}.${targetFormat}`);

    const pipeline = sharp(pngBuf);
    if (targetFormat === 'jpg' || targetFormat === 'jpeg') {
      await pipeline.flatten({ background: '#ffffff' }).jpeg({ quality }).toFile(pageOutPath);
    } else if (targetFormat === 'webp') {
      await pipeline.webp({ quality }).toFile(pageOutPath);
    } else {
      await pipeline.png({ compressionLevel: 6 }).toFile(pageOutPath);
    }

    const stat = await fs.stat(pageOutPath);
    if (!stat.isFile() || stat.size === 0) {
      throw new Error(`Generated image for page ${i} is empty.`);
    }
    outputPaths.push(pageOutPath);
  }

  onProgress(100, `Rendered ${numPages} page${numPages > 1 ? 's' : ''}`);
  return outputPaths;
}

export async function convertToPdf(
  inputPath: string,
  outputPath: string,
  sourceFormat: SupportedFormat,
  onProgress: (percent: number, status: string) => void
): Promise<void> {
  onProgress(20, 'Creating PDF document...');
  const pdfDoc = await PDFDocument.create();

  if (sourceFormat === 'txt') {
    const text = await fs.readFile(inputPath, 'utf8');
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontSize = 11;
    const margin = 48;
    const pageWidth = 595.28; // A4
    const pageHeight = 841.89;
    const maxWidth = pageWidth - margin * 2;
    const lineHeight = fontSize * 1.45;

    onProgress(50, 'Laying out text...');
    const rawLines = text.replace(/\r\n/g, '\n').split('\n');
    const wrappedLines: string[] = [];

    for (const rawLine of rawLines) {
      if (rawLine.trim() === '') {
        wrappedLines.push('');
        continue;
      }
      const words = rawLine.split(' ');
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (font.widthOfTextAtSize(test, fontSize) <= maxWidth) {
          current = test;
        } else {
          if (current) wrappedLines.push(current);
          current = word;
        }
      }
      if (current) wrappedLines.push(current);
    }

    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    for (const line of wrappedLines) {
      if (y < margin + lineHeight) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }
      if (line) {
        page.drawText(line, {
          x: margin,
          y,
          size: fontSize,
          font,
          color: rgb(0.1, 0.1, 0.1),
        });
      }
      y -= lineHeight;
    }
  } else {
    onProgress(45, 'Processing image for PDF...');
    const pngBuffer = await sharp(inputPath).png().toBuffer();
    const image = await pdfDoc.embedPng(pngBuffer);
    const page = pdfDoc.addPage([image.width, image.height]);
    page.drawImage(image, {
      x: 0,
      y: 0,
      width: image.width,
      height: image.height,
    });
  }

  onProgress(85, 'Saving PDF...');
  const pdfBytes = await pdfDoc.save();
  await fs.writeFile(outputPath, pdfBytes);
  onProgress(100, 'PDF created');
}
