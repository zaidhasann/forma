// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const unpackedRoot = path.resolve('release/win-unpacked/resources');
const usePackaged = fs.existsSync(path.join(unpackedRoot, 'app.asar'));
const baseDir = usePackaged
  ? path.join(unpackedRoot, 'app.asar', 'dist-electron', 'main', 'services')
  : path.resolve('dist-electron/main/services');

console.log('Smoke target:', baseDir);

if (usePackaged) {
  const unpackedModules = path.join(unpackedRoot, 'app.asar.unpacked', 'node_modules');
  console.log('Unpacked ffmpeg:', fs.existsSync(path.join(unpackedModules, 'ffmpeg-static', 'ffmpeg.exe')));
  console.log('Unpacked sharp:', fs.existsSync(path.join(unpackedModules, 'sharp')));
  console.log('Unpacked mupdf:', fs.existsSync(path.join(unpackedModules, 'mupdf')));
}

const { convertImage } = require(path.join(baseDir, 'image/imageService.js'));
const { convertMedia } = require(path.join(baseDir, 'audio/mediaService.js'));
const {
  convertPdfToImageInChild,
  convertPdfToDocx,
  convertToPdf,
} = require(path.join(baseDir, 'pdf/pdfService.js'));
const { convertDocument } = require(path.join(baseDir, 'document/documentService.js'));
const sharp = require('sharp');
const AdmZip = require('adm-zip');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-smoke-'));
const fixtures = path.resolve('test/fixtures');

try {
  const pngOut = path.join(tmp, 'smoke.webp');
  await convertImage(path.join(fixtures, 'sample.png'), pngOut, 'webp', () => {});
  const imgMeta = await sharp(pngOut).metadata();
  if (!imgMeta.width) throw new Error('sharp metadata missing width');

  const mp3Out = path.join(tmp, 'smoke.wav');
  await convertMedia(path.join(fixtures, 'sample.mp3'), mp3Out, 'wav', () => {}, () => {});
  if (fs.statSync(mp3Out).size === 0) throw new Error('ffmpeg smoke failed');

  const pdfImgOuts = await convertPdfToImageInChild(
    path.join(fixtures, 'sample.pdf'),
    path.join(tmp, 'smoke.png'),
    'png',
    () => {}
  );
  if (pdfImgOuts.length !== 2) throw new Error('pdf->image page count mismatch');

  const pdfDocxOut = path.join(tmp, 'smoke.docx');
  await convertPdfToDocx(path.join(fixtures, 'sample.pdf'), pdfDocxOut, () => {});
  const docxXml = new AdmZip(pdfDocxOut).readAsText('word/document.xml');
  if (!docxXml.includes('<w:p>')) throw new Error('docx missing w:p');

  const txtPdfOut = path.join(tmp, 'smoke.pdf');
  await convertToPdf(path.join(fixtures, 'sample.txt'), txtPdfOut, 'txt', () => {});
  if (fs.statSync(txtPdfOut).size === 0) throw new Error('txt->pdf smoke failed');

  const docxTxtOut = path.join(tmp, 'smoke.txt');
  await convertDocument(path.join(fixtures, 'sample.docx'), docxTxtOut, 'docx', 'txt', () => {});
  if (fs.statSync(docxTxtOut).size === 0) throw new Error('docx->txt smoke failed');

  console.log('SMOKE_PACKAGED_OK: all 6 engines verified.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
