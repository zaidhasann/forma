import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import sharp from 'sharp';
import { PDFDocument, PDFName, PDFString, StandardFonts, rgb } from 'pdf-lib';
import { convertPdfToDocx } from '../src/main/services/pdf/pdfService';

describe('PDF -> DOCX structural assertions (unzipped XML)', () => {
  let tmpDir: string;
  const fixturePdf = path.resolve('test/fixtures/structured.pdf');

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-docx-xml-'));
    const pngBuf = await sharp({
      create: { width: 40, height: 40, channels: 4, background: { r: 56, g: 189, b: 248, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const img = await doc.embedPng(pngBuf);
    const page = doc.addPage([550, 700]);

    page.drawText('Document Heading', { x: 40, y: 640, size: 20, font: bold });
    page.drawText('- Bullet item one', { x: 40, y: 600, size: 11, font });
    page.drawText('Open Forma', { x: 40, y: 570, size: 11, font, color: rgb(0, 0, 1) });

    const linkAnnot = doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [38, 564, 120, 584],
      Border: [0, 0, 0],
      A: {
        Type: 'Action',
        S: 'URI',
        URI: PDFString.of('https://forma.example.com'),
      },
    });
    page.node.set(PDFName.of('Annots'), doc.context.obj([doc.context.register(linkAnnot)]));

    page.drawImage(img, { x: 40, y: 500, width: 40, height: 40 });

    const rows = [
      ['H1', 'H2', 'H3'],
      ['R1C1', 'R1C2', 'R1C3'],
      ['R2C1', 'R2C2', 'R2C3'],
    ];
    rows.forEach((row, rIdx) => {
      const y = 420 - rIdx * 24;
      row.forEach((cell, cIdx) => {
        page.drawText(cell, { x: 50 + cIdx * 120, y, size: 10, font });
      });
    });

    fs.writeFileSync(fixturePdf, await doc.save());
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('produces w:tbl (1 table, 9 w:tc), w:hyperlink, w:numPr, w:drawing, Heading1, and all cell texts', async () => {
    const outDocx = path.join(tmpDir, 'structured.docx');
    await convertPdfToDocx(fixturePdf, outDocx, () => {});

    const zipPath = path.join(tmpDir, 'structured.zip');
    fs.copyFileSync(outDocx, zipPath);
    const zipOut = path.join(tmpDir, 'unzipped');
    execFileSync('powershell', [
      '-NoProfile',
      '-Command',
      `Expand-Archive -Path '${zipPath}' -DestinationPath '${zipOut}' -Force`,
    ]);

    const xml = fs.readFileSync(path.join(zipOut, 'word/document.xml'), 'utf8');
    const tblCount = (xml.match(/<w:tbl>/g) || []).length;
    const tcCount = (xml.match(/<w:tc>/g) || []).length;

    expect(tblCount).toBe(1);
    expect(tcCount).toBe(9);
    expect(xml).toContain('<w:hyperlink');
    expect(xml).toContain('<w:numPr>');
    expect(xml).toContain('<w:drawing>');
    expect(xml).toContain('Heading1');

    for (const cell of ['H1', 'H2', 'H3', 'R1C1', 'R1C2', 'R1C3', 'R2C1', 'R2C2', 'R2C3']) {
      expect(xml).toContain(cell);
    }
  });
});
