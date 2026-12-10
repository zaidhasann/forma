// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const ffmpegStatic = require('ffmpeg-static');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { Document, Packer, Paragraph, TextRun } = require('docx');

const dir = path.resolve('test/fixtures');
fs.mkdirSync(dir, { recursive: true });

const basePng = await sharp({
  create: { width: 32, height: 32, channels: 4, background: { r: 56, g: 189, b: 248, alpha: 1 } },
})
  .png()
  .toBuffer();

fs.writeFileSync(path.join(dir, 'sample.png'), basePng);
await sharp(basePng).jpeg().toFile(path.join(dir, 'sample.jpg'));
await sharp(basePng).webp().toFile(path.join(dir, 'sample.webp'));
await sharp(basePng).avif().toFile(path.join(dir, 'sample.avif'));
await sharp(basePng).tiff().toFile(path.join(dir, 'sample.tiff'));
await sharp(basePng).gif().toFile(path.join(dir, 'sample.gif'));
fs.writeFileSync(
  path.join(dir, 'sample.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#38bdf8"/></svg>'
);

// Minimal 2x2 BMP
const bmp = Buffer.alloc(70);
bmp.write('BM', 0);
bmp.writeUInt32LE(70, 2);
bmp.writeUInt32LE(54, 10);
bmp.writeUInt32LE(40, 14);
bmp.writeInt32LE(2, 18);
bmp.writeInt32LE(2, 22);
bmp.writeUInt16LE(1, 26);
bmp.writeUInt16LE(24, 28);
fs.writeFileSync(path.join(dir, 'sample.bmp'), bmp);

// Audio fixtures
const audioTargets = ['wav', 'mp3', 'aac', 'flac', 'ogg', 'opus', 'm4a'];
for (const ext of audioTargets) {
  const codecArgs =
    ext === 'mp3'
      ? ['-c:a', 'libmp3lame']
      : ext === 'aac'
        ? ['-c:a', 'aac', '-f', 'adts']
        : ext === 'm4a'
          ? ['-c:a', 'aac']
          : ext === 'flac'
            ? ['-c:a', 'flac']
            : ext === 'ogg'
              ? ['-c:a', 'libvorbis']
              : ext === 'opus'
                ? ['-c:a', 'libopus']
                : ['-c:a', 'pcm_s16le'];
  execFileSync(
    ffmpegStatic,
    ['-y', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.4', ...codecArgs, path.join(dir, `sample.${ext}`)],
    { stdio: 'ignore' }
  );
}

// Video fixtures
const videoTargets = ['mp4', 'mov', 'webm', 'mkv', 'avi'];
for (const ext of videoTargets) {
  const vArgs =
    ext === 'webm'
      ? ['-c:v', 'libvpx-vp9', '-c:a', 'libopus']
      : ext === 'avi'
        ? ['-c:v', 'mpeg4', '-c:a', 'libmp3lame']
        : ['-c:v', 'libx264', '-c:a', 'aac'];
  execFileSync(
    ffmpegStatic,
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:s=64x64:d=0.4',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=0.4',
      ...vArgs,
      path.join(dir, `sample.${ext}`),
    ],
    { stdio: 'ignore' }
  );
}

// TXT (with Hindi), HTML, DOCX
fs.writeFileSync(path.join(dir, 'sample.txt'), 'Hello Forma\nनमस्ते दुनिया\nLine 3', 'utf8');
fs.writeFileSync(
  path.join(dir, 'sample.html'),
  '<!DOCTYPE html><html><body><h1>Forma</h1><p>Test HTML</p></body></html>',
  'utf8'
);
const docx = new Document({
  sections: [{ children: [new Paragraph({ children: [new TextRun('Forma DOCX Fixture')] })] }],
});
fs.writeFileSync(path.join(dir, 'sample.docx'), await Packer.toBuffer(docx));

// 2-page PDF
const pdfDoc = await PDFDocument.create();
const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
const img = await pdfDoc.embedPng(basePng);
const p1 = pdfDoc.addPage([500, 600]);
p1.drawText('Main Heading', { x: 40, y: 540, size: 20, font: bold });
p1.drawText('- Bullet item one', { x: 40, y: 500, size: 11, font });
p1.drawText('1. Numbered item', { x: 40, y: 480, size: 11, font });
p1.drawText('Visit Forma', { x: 40, y: 450, size: 11, font, color: rgb(0, 0, 1) });
p1.drawImage(img, { x: 40, y: 380, width: 32, height: 32 });
p1.drawRectangle({ x: 40, y: 300, width: 200, height: 40, borderWidth: 1, borderColor: rgb(0, 0, 0) });
p1.drawText('Col A', { x: 50, y: 320, size: 10, font });
p1.drawText('Col B', { x: 150, y: 320, size: 10, font });
const p2 = pdfDoc.addPage([500, 600]);
p2.drawText('Page Two Content', { x: 40, y: 540, size: 14, font: bold });
fs.writeFileSync(path.join(dir, 'sample.pdf'), await pdfDoc.save());

console.log('Generated fixtures:', fs.readdirSync(dir).length);
