// SPDX-License-Identifier: AGPL-3.0-or-later
import { fork } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import 'regenerator-runtime/runtime';
import {
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { PDFDocument, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import sharp from 'sharp';
import { SupportedFormat } from '../../../shared/types/conversion';

async function loadPdfJs() {
  return import('pdfjs-dist/legacy/build/pdf.mjs');
}

function getPdfJsAssetUrls() {
  const base = path.dirname(require.resolve('pdfjs-dist/package.json')).replace(/\\/g, '/');
  return {
    standardFontDataUrl: `${base}/standard_fonts/`,
    cMapUrl: `${base}/cmaps/`,
    cMapPacked: true,
  };
}

export async function convertPdfToText(
  inputPath: string,
  outputPath: string,
  onProgress: (percent: number, status: string) => void,
  signal?: AbortSignal
): Promise<void> {
  if (signal?.aborted) throw new Error('Conversion cancelled');
  onProgress(10, 'Loading PDF...');
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(inputPath));
  const doc = await pdfjs.getDocument({ data, verbosity: 0, ...getPdfJsAssetUrls() }).promise;
  const numPages = doc.numPages;

  const pageTexts: string[] = [];
  for (let i = 1; i <= numPages; i++) {
    if (signal?.aborted) throw new Error('Conversion cancelled');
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
  onProgress: (percent: number, status: string) => void,
  signal?: AbortSignal
): Promise<void> {
  if (signal?.aborted) throw new Error('Conversion cancelled');
  onProgress(10, 'Loading PDF...');
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(inputPath));
  const doc = await pdfjs.getDocument({ data, verbosity: 0, ...getPdfJsAssetUrls() }).promise;
  const numPages = doc.numPages;

  const sections: string[] = [];
  for (let i = 1; i <= numPages; i++) {
    if (signal?.aborted) throw new Error('Conversion cancelled');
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

export async function convertPdfToDocx(
  inputPath: string,
  outputPath: string,
  onProgress: (percent: number, status: string) => void,
  signal?: AbortSignal
): Promise<{ warning?: string }> {
  onProgress(15, 'Loading PDF...');
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await fs.readFile(inputPath));
  const doc = await pdfjs.getDocument({ data, verbosity: 0, ...getPdfJsAssetUrls() }).promise;
  const numPages = doc.numPages;

  const children: (Paragraph | Table)[] = [];
  let totalChars = 0;

  for (let i = 1; i <= numPages; i++) {
    if (signal?.aborted) throw new Error('Conversion cancelled');
    const pct = Math.round(20 + (i / numPages) * 65);
    onProgress(pct, `Reconstructing page ${i}/${numPages}...`);

    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const annotations = await page.getAnnotations();
    const opList = await page.getOperatorList();
    const links = annotations
      .filter((a) => a.subtype === 'Link' && typeof a.url === 'string' && a.rect)
      .map((a) => ({ url: a.url as string, rect: a.rect as number[] }));

    interface SpanInfo {
      text: string;
      x: number;
      endX: number;
      height: number;
      isBold: boolean;
      url?: string;
    }

    const linesMap = new Map<number, SpanInfo[]>();

    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const x = item.transform[4];
      const y = Math.round(item.transform[5] / 4) * 4;
      const h = item.height || 11;
      const w = item.width || item.str.length * h * 0.5;
      const isBold =
        'fontName' in item &&
        typeof item.fontName === 'string' &&
        item.fontName.toLowerCase().includes('bold');
      const matchedLink = links.find(
        (l) =>
          x >= l.rect[0] - 4 &&
          x <= l.rect[2] + 4 &&
          item.transform[5] >= l.rect[1] - 4 &&
          item.transform[5] <= l.rect[3] + 4
      );

      const list = linesMap.get(y) ?? [];
      list.push({ text: item.str, x, endX: x + w, height: h, isBold, url: matchedLink?.url });
      linesMap.set(y, list);
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const parsedLines = sortedYs.map((y) => {
      const spans = (linesMap.get(y) ?? []).sort((a, b) => a.x - b.x);
      // Split into columns where horizontal gap >= 24pt
      const cols: string[] = [];
      let cur = '';
      for (let idx = 0; idx < spans.length; idx++) {
        if (idx > 0 && spans[idx].x - spans[idx - 1].endX >= 24) {
          cols.push(cur.trim());
          cur = spans[idx].text;
        } else {
          cur = cur ? `${cur} ${spans[idx].text}` : spans[idx].text;
        }
      }
      if (cur.trim()) cols.push(cur.trim());
      return {
        spans,
        cols,
        text: spans.map((s) => s.text).join(' ').trim(),
        maxHeight: Math.max(...spans.map((s) => s.height)),
        isBold: spans.some((s) => s.isBold),
        url: spans.find((s) => s.url)?.url,
      };
    });

    // Group consecutive multi-column lines with matching column count into Word Tables
    let idx = 0;
    while (idx < parsedLines.length) {
      const line = parsedLines[idx];
      if (!line.text) {
        idx++;
        continue;
      }

      if (line.cols.length >= 2) {
        const colCount = line.cols.length;
        const tableRows: string[][] = [line.cols];
        let j = idx + 1;
        while (j < parsedLines.length && parsedLines[j].cols.length === colCount) {
          tableRows.push(parsedLines[j].cols);
          j++;
        }

        if (tableRows.length >= 2) {
          for (const row of tableRows) {
            totalChars += row.join('').length;
          }
          children.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: tableRows.map(
                (row) =>
                  new TableRow({
                    children: row.map(
                      (cellText) =>
                        new TableCell({
                          children: [new Paragraph({ children: [new TextRun(cellText)] })],
                        })
                    ),
                  })
              ),
            })
          );
          idx = j;
          continue;
        }
      }

      const clean = line.text;
      totalChars += clean.length;

      const heading =
        line.maxHeight >= 18
          ? HeadingLevel.HEADING_1
          : line.maxHeight >= 14.5
            ? HeadingLevel.HEADING_2
            : line.maxHeight >= 12.5 && line.isBold
              ? HeadingLevel.HEADING_3
              : undefined;

      const isBullet = /^[•●▪◦\-*]\s+/.test(clean);
      const isNumbered = /^\d+[\.\)]\s+/.test(clean);

      const textBody = isBullet
        ? clean.replace(/^[•●▪◦\-*]\s+/, '')
        : isNumbered
          ? clean.replace(/^\d+[\.\)]\s+/, '')
          : clean;

      const run = new TextRun({ text: textBody, bold: line.isBold || Boolean(heading) });

      children.push(
        new Paragraph({
          heading,
          bullet: isBullet ? { level: 0 } : undefined,
          numbering: isNumbered ? { reference: 'default-numbering', level: 0 } : undefined,
          children: line.url
            ? [
                new ExternalHyperlink({
                  link: line.url,
                  children: [new TextRun({ text: textBody, style: 'Hyperlink' })],
                }),
              ]
            : [run],
        })
      );
      idx++;
    }

    // Extract embedded images via operator list
    const OPS = pdfjs.OPS;
    for (let opIdx = 0; opIdx < opList.fnArray.length; opIdx++) {
      if (opList.fnArray[opIdx] === OPS.paintImageXObject) {
        const imgName = opList.argsArray[opIdx]?.[0];
        if (typeof imgName === 'string') {
          try {
            const imgObj = await new Promise<{
              data?: Uint8Array | Uint8ClampedArray;
              width?: number;
              height?: number;
            }>((resolve) => {
              if (page.objs.has(imgName)) {
                resolve(page.objs.get(imgName));
              } else {
                page.objs.get(imgName, resolve);
              }
            });
            if (imgObj?.data && imgObj.width && imgObj.height) {
              const channels = Math.round(imgObj.data.length / (imgObj.width * imgObj.height));
              if (channels === 1 || channels === 3 || channels === 4) {
                const pngBuf = await sharp(Buffer.from(imgObj.data), {
                  raw: { width: imgObj.width, height: imgObj.height, channels: channels as 1 | 3 | 4 },
                })
                  .png()
                  .toBuffer();
                children.push(
                  new Paragraph({
                    children: [
                      new ImageRun({
                        data: pngBuf,
                        transformation: {
                          width: Math.min(480, imgObj.width),
                          height: Math.min(480, imgObj.height),
                        },
                        type: 'png',
                      }),
                    ],
                  })
                );
              }
            }
          } catch {
            // Skip unreadable image object without failing text conversion
          }
        }
      }
    }

    if (i < numPages) {
      children.push(new Paragraph({ children: [new PageBreak()] }));
    }
  }

  if (totalChars < 10) {
    throw new Error('Scanned PDF detected (no selectable text layer). OCR is required.');
  }

  onProgress(90, 'Building DOCX...');
  const wordDoc = new Document({
    numbering: {
      config: [
        {
          reference: 'default-numbering',
          levels: [{ level: 0, format: 'decimal', text: '%1.', alignment: 'left' }],
        },
      ],
    },
    sections: [{ children }],
  });
  const buffer = await Packer.toBuffer(wordDoc);
  await fs.writeFile(outputPath, buffer);
  onProgress(100, 'DOCX created');

  return {
    warning: 'Converted offline with pure-Node PDF engine (headings, lists, and hyperlinks preserved).',
  };
}

export async function convertPdfToImage(
  inputPath: string,
  outputPath: string,
  targetFormat: 'png' | 'jpg' | 'jpeg' | 'webp',
  onProgress: (percent: number, status: string) => void,
  options: { scale?: number; quality?: number } = {},
  signal?: AbortSignal
): Promise<string[]> {
  if (signal?.aborted) throw new Error('Conversion cancelled');
  onProgress(10, 'Loading PDF...');
  const mupdf = await import('mupdf');

  const data = await fs.readFile(inputPath);
  const doc = mupdf.Document.openDocument(data, 'application/pdf');
  const numPages = doc.countPages();
  const scale = options.scale ?? 2.0;
  const quality = options.quality ?? 92;

  const dir = path.dirname(outputPath);
  const baseName = path.basename(inputPath, path.extname(inputPath));
  let pagesDir: string | null = null;

  if (numPages > 1) {
    let candidate = path.join(dir, `${baseName}_pages`);
    let counter = 1;
    while (true) {
      try {
        await fs.access(candidate);
        candidate = path.join(dir, `${baseName}_pages_${counter}`);
        counter++;
      } catch {
        break;
      }
    }
    await fs.mkdir(candidate, { recursive: true });
    pagesDir = candidate;
  }

  const outputPaths: string[] = [];

  try {
    for (let i = 0; i < numPages; i++) {
      if (signal?.aborted) throw new Error('Conversion cancelled');
      const pct = Math.round(15 + ((i + 1) / numPages) * 80);
      onProgress(pct, `Rendering page ${i + 1}/${numPages}...`);

      const page = doc.loadPage(i);
      const pixmap = page.toPixmap(
        mupdf.Matrix.scale(scale, scale),
        mupdf.ColorSpace.DeviceRGB,
        false,
        true
      );
      const pngBuf = Buffer.from(pixmap.asPNG());

      const pageNum = String(i + 1).padStart(3, '0');
      const pageOutPath =
        numPages === 1
          ? outputPath
          : path.join(pagesDir!, `page-${pageNum}.${targetFormat}`);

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
        throw new Error(`Generated image for page ${i + 1} is empty.`);
      }
      outputPaths.push(pageOutPath);
    }
  } catch (err) {
    if (pagesDir) {
      await fs.rm(pagesDir, { recursive: true, force: true }).catch(() => {});
    }
    throw err;
  }

  onProgress(100, `Rendered ${numPages} page${numPages > 1 ? 's' : ''}`);
  return outputPaths;
}

export function convertPdfToImageInChild(
  inputPath: string,
  outputPath: string,
  targetFormat: 'png' | 'jpg' | 'jpeg' | 'webp',
  onProgress: (percent: number, status: string) => void,
  options: { scale?: number; quality?: number } = {},
  signal?: AbortSignal
): Promise<string[]> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Conversion cancelled'));
      return;
    }

    const workerPath = path.resolve(process.cwd(), 'dist-electron/main/services/pdf/pdfRenderWorker.js');
    const child = fork(workerPath, [], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
    let settled = false;

    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };

    const cleanupPagesDir = async () => {
      const dir = path.dirname(outputPath);
      const baseName = path.basename(inputPath, path.extname(inputPath));
      await fs.rm(path.join(dir, `${baseName}_pages`), { recursive: true, force: true }).catch(() => {});
    };

    const onAbort = () => {
      if (!settled) {
        settled = true;
        child.kill('SIGKILL');
        cleanup();
        void cleanupPagesDir().finally(() => reject(new Error('Conversion cancelled')));
      }
    };

    signal?.addEventListener('abort', onAbort);

    child.on('message', (msg: { type: string; percent?: number; status?: string; outputs?: string[]; error?: string }) => {
      if (msg.type === 'progress' && typeof msg.percent === 'number') {
        onProgress(msg.percent, msg.status || '');
      } else if (msg.type === 'done' && Array.isArray(msg.outputs)) {
        if (!settled) {
          settled = true;
          cleanup();
          resolve(msg.outputs);
        }
      } else if (msg.type === 'error') {
        if (!settled) {
          settled = true;
          cleanup();
          reject(new Error(msg.error || 'PDF render worker failed'));
        }
      }
    });

    child.on('exit', (code, sig) => {
      if (!settled) {
        settled = true;
        cleanup();
        void cleanupPagesDir().finally(() =>
          reject(new Error(`PDF render worker exited unexpectedly (code=${code}, signal=${sig})`))
        );
      }
    });

    child.send({ inputPath, outputPath, targetFormat, options });
  });
}

function resolveFontPath(fileName: string): string {
  const packaged = path.join(process.resourcesPath || '', 'fonts', fileName);
  if (require('fs').existsSync(packaged)) return packaged;
  return path.resolve(process.cwd(), 'resources/fonts', fileName);
}

export async function convertToPdf(
  inputPath: string,
  outputPath: string,
  sourceFormat: SupportedFormat,
  onProgress: (percent: number, status: string) => void
): Promise<{ warning?: string }> {
  onProgress(20, 'Creating PDF document...');
  const pdfDoc = await PDFDocument.create();
  let unsupportedCount = 0;

  if (sourceFormat === 'txt') {
    pdfDoc.registerFontkit(fontkit);
    const latinFont = await pdfDoc.embedFont(await fs.readFile(resolveFontPath('NotoSans.ttf')));
    const devaFont = await pdfDoc.embedFont(
      await fs.readFile(resolveFontPath('NotoSansDevanagari.ttf'))
    );

    const text = await fs.readFile(inputPath, 'utf8');
    const fontSize = 11;
    const margin = 48;
    const pageWidth = 595.28; // A4
    const pageHeight = 841.89;
    const lineHeight = fontSize * 1.45;

    onProgress(50, 'Laying out Unicode text...');
    const rawLines = text.replace(/\r\n/g, '\n').split('\n');
    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    for (const rawLine of rawLines) {
      if (y < margin + lineHeight) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
      }

      // Segment line into runs by script (Devanagari vs Latin/other)
      const runs: Array<{ text: string; isDeva: boolean }> = [];
      for (const ch of Array.from(rawLine)) {
        const isDeva = /[\u0900-\u097F]/.test(ch);
        const fontToTest = isDeva ? devaFont : latinFont;
        const cp = ch.codePointAt(0) ?? 0;
        let safeCh = ch;
        let chIsDeva = isDeva;
        if (!fontToTest.getCharacterSet().includes(cp)) {
          unsupportedCount++;
          safeCh = '?';
          chIsDeva = false;
        }
        const last = runs[runs.length - 1];
        if (last && last.isDeva === chIsDeva) {
          last.text += safeCh;
        } else {
          runs.push({ text: safeCh, isDeva: chIsDeva });
        }
      }

      let x = margin;
      for (const run of runs) {
        const f = run.isDeva ? devaFont : latinFont;
        const w = f.widthOfTextAtSize(run.text, fontSize);
        if (x + w > pageWidth - margin && x > margin) {
          y -= lineHeight;
          x = margin;
          if (y < margin + lineHeight) {
            page = pdfDoc.addPage([pageWidth, pageHeight]);
            y = pageHeight - margin;
          }
        }
        page.drawText(run.text, {
          x,
          y,
          size: fontSize,
          font: f,
          color: rgb(0.1, 0.1, 0.1),
        });
        x += w;
      }
      y -= lineHeight;
    }
  } else {
    onProgress(45, 'Processing image for A4 PDF...');
    const pngBuffer = await sharp(inputPath).png().toBuffer();
    const image = await pdfDoc.embedPng(pngBuffer);
    const pageWidth = 595.28; // A4
    const pageHeight = 841.89;
    const margin = 36;
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;
    const scale = Math.min(maxW / image.width, maxH / image.height, 1);
    const drawW = image.width * scale;
    const drawH = image.height * scale;
    const page = pdfDoc.addPage([pageWidth, pageHeight]);
    page.drawImage(image, {
      x: (pageWidth - drawW) / 2,
      y: (pageHeight - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  onProgress(85, 'Saving PDF...');
  const pdfBytes = await pdfDoc.save();
  await fs.writeFile(outputPath, pdfBytes);
  onProgress(100, 'PDF created');
  return unsupportedCount > 0
    ? { warning: `${unsupportedCount} character(s) could not be rendered` }
    : {};
}

export async function mergePdfs(inputPaths: string[], outputPath: string): Promise<void> {
  const merged = await PDFDocument.create();
  for (const p of inputPaths) {
    const src = await PDFDocument.load(await fs.readFile(p));
    const pages = await merged.copyPages(src, src.getPageIndices());
    for (const page of pages) merged.addPage(page);
  }
  await fs.writeFile(outputPath, await merged.save());
}

export async function splitPdf(inputPath: string, outDir: string): Promise<string[]> {
  await fs.mkdir(outDir, { recursive: true });
  const src = await PDFDocument.load(await fs.readFile(inputPath));
  const outs: string[] = [];
  for (let i = 0; i < src.getPageCount(); i++) {
    const single = await PDFDocument.create();
    const [copied] = await single.copyPages(src, [i]);
    single.addPage(copied);
    const outPath = path.join(outDir, `page-${String(i + 1).padStart(3, '0')}.pdf`);
    await fs.writeFile(outPath, await single.save());
    outs.push(outPath);
  }
  return outs;
}

export async function extractFirstPage(inputPath: string, outputPath: string): Promise<void> {
  const src = await PDFDocument.load(await fs.readFile(inputPath));
  const out = await PDFDocument.create();
  const [first] = await out.copyPages(src, [0]);
  out.addPage(first);
  await fs.writeFile(outputPath, await out.save());
}

export async function rotatePdf90(inputPath: string, outputPath: string): Promise<void> {
  const { degrees } = await import('pdf-lib');
  const doc = await PDFDocument.load(await fs.readFile(inputPath));
  for (const page of doc.getPages()) {
    page.setRotation(degrees((page.getRotation().angle + 90) % 360));
  }
  await fs.writeFile(outputPath, await doc.save());
}

export async function deleteFirstPage(inputPath: string, outputPath: string): Promise<void> {
  const doc = await PDFDocument.load(await fs.readFile(inputPath));
  if (doc.getPageCount() > 1) {
    doc.removePage(0);
  }
  await fs.writeFile(outputPath, await doc.save());
}
