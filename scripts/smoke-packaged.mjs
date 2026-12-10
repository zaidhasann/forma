// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { convertImage } = require('../dist-electron/main/services/image/imageService.js');
const { convertMedia } = require('../dist-electron/main/services/audio/mediaService.js');
const {
  convertPdfToImageInChild,
  convertPdfToDocx,
  convertToPdf,
} = require('../dist-electron/main/services/pdf/pdfService.js');
const { convertDocument } = require('../dist-electron/main/services/document/documentService.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-smoke-'));
const fixtures = path.resolve('test/fixtures');

try {
  const pngOut = path.join(tmp, 'smoke.webp');
  await convertImage(path.join(fixtures, 'sample.png'), pngOut, 'webp', () => {});
  if (!fs.existsSync(pngOut) || fs.statSync(pngOut).size === 0) throw new Error('sharp smoke failed');

  const mp3Out = path.join(tmp, 'smoke.wav');
  await convertMedia(path.join(fixtures, 'sample.mp3'), mp3Out, 'wav', () => {}, () => {});
  if (!fs.existsSync(mp3Out) || fs.statSync(mp3Out).size === 0) throw new Error('ffmpeg smoke failed');

  const pdfImgOuts = await convertPdfToImageInChild(
    path.join(fixtures, 'sample.pdf'),
    path.join(tmp, 'smoke.png'),
    'png',
    () => {}
  );
  if (pdfImgOuts.length === 0 || !fs.existsSync(pdfImgOuts[0])) throw new Error('pdf->image smoke failed');

  const pdfDocxOut = path.join(tmp, 'smoke.docx');
  await convertPdfToDocx(path.join(fixtures, 'sample.pdf'), pdfDocxOut, () => {});
  if (!fs.existsSync(pdfDocxOut) || fs.statSync(pdfDocxOut).size === 0) throw new Error('pdf->docx smoke failed');

  const txtPdfOut = path.join(tmp, 'smoke.pdf');
  await convertToPdf(path.join(fixtures, 'sample.txt'), txtPdfOut, 'txt', () => {});
  if (!fs.existsSync(txtPdfOut) || fs.statSync(txtPdfOut).size === 0) throw new Error('txt->pdf smoke failed');

  const docxTxtOut = path.join(tmp, 'smoke.txt');
  await convertDocument(path.join(fixtures, 'sample.docx'), docxTxtOut, 'docx', 'txt', () => {});
  if (!fs.existsSync(docxTxtOut) || fs.statSync(docxTxtOut).size === 0) throw new Error('docx->txt smoke failed');

  console.log('SMOKE_PACKAGED_OK: all 6 engines verified.');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
