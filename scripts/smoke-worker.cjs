// SPDX-License-Identifier: AGPL-3.0-or-later
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');

const resourcesDir = path.resolve('release', 'win-unpacked', 'resources');
const asarDir = path.join(resourcesDir, 'app.asar');
const unpackedDir = path.join(resourcesDir, 'app.asar.unpacked');

function findFirst(dir, predicate) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFirst(full, predicate);
      if (found) return found;
    } else if (predicate(entry.name, full)) {
      return full;
    }
  }
  return null;
}

function verifyResourcePaths() {
  const ffmpegPath = findFirst(
    path.join(unpackedDir, 'node_modules', 'ffmpeg-static'),
    (name) => name === 'ffmpeg.exe',
  );
  const sharpNodePath = findFirst(
    path.join(unpackedDir, 'node_modules', '@img'),
    (name) => name.endsWith('.node'),
  );
  const mupdfWasmPath = findFirst(
    path.join(unpackedDir, 'node_modules', 'mupdf'),
    (name) => name.endsWith('.wasm'),
  );
  const fontsDir = path.join(resourcesDir, 'fonts');
  const fontsOk = fs.existsSync(fontsDir) && fs.readdirSync(fontsDir).length > 0;

  console.log('Unpacked resource paths:');
  console.log(`- ffmpeg.exe: ${ffmpegPath || 'MISSING'}`);
  console.log(`- sharp .node: ${sharpNodePath || 'MISSING'}`);
  console.log(`- mupdf wasm: ${mupdfWasmPath || 'MISSING'}`);
  console.log(`- fonts dir: ${fontsOk ? fontsDir : 'MISSING'}`);

  if (!ffmpegPath || !sharpNodePath || !mupdfWasmPath || !fontsOk) {
    throw new Error('One or more required unpacked resources are missing');
  }
  return { ffmpegPath };
}

async function main() {
  const { ffmpegPath } = verifyResourcePaths();

  const { getCompatibleFormats } = require(path.join(asarDir, 'dist-electron', 'main', 'conversionRegistry.js'));
  const pdfFormats = getCompatibleFormats('pdf');
  if (!Array.isArray(pdfFormats) || pdfFormats.length === 0) {
    throw new Error('getCompatibleFormats("pdf") returned empty in packaged app');
  }
  console.log(`Registry check: pdf has ${pdfFormats.length} compatible formats`);

  const distMain = path.join(asarDir, 'dist-electron', 'main', 'services');
  const { convertImage } = require(path.join(distMain, 'image', 'imageService.js'));
  const { convertMedia } = require(path.join(distMain, 'audio', 'mediaService.js'));
  const { convertPdfToImageInChild, convertPdfToDocx, convertToPdf } = require(
    path.join(distMain, 'pdf', 'pdfService.js'),
  );
  const { convertDocument } = require(path.join(distMain, 'document', 'documentService.js'));

  const sharp = require(path.join(asarDir, 'node_modules', 'sharp'));
  const AdmZip = require('adm-zip');
  const pdfjsLib = await import(
    'file:///' +
      path.join(asarDir, 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.mjs').replace(/\\/g, '/')
  );

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'forma-smoke-'));
  const noop = () => {};
  let failed = 0;

  function report(name, ok, detail) {
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`);
    if (!ok) failed++;
  }

  try {
    // 1. sharp: png -> webp
    try {
      const outWebp = path.join(tmpDir, 'out.webp');
      await convertImage(path.resolve('test/fixtures/sample.png'), outWebp, 'webp', noop);
      const meta = await sharp(outWebp).metadata();
      const ok = (meta.width || 0) > 0 && (meta.height || 0) > 0;
      report('sharp (png->webp)', ok, `${meta.width}x${meta.height}, ${fs.statSync(outWebp).size}B`);
    } catch (e) {
      report('sharp (png->webp)', false, e.message);
    }

    // 2. ffmpeg: wav -> mp3
    try {
      const outMp3 = path.join(tmpDir, 'out.mp3');
      await convertMedia(path.resolve('test/fixtures/sample.wav'), outMp3, 'mp3', noop, noop);
      const probe = spawnSync(ffmpegPath, ['-i', outMp3], { encoding: 'utf8' });
      const match = (probe.stderr || '').match(/Duration:\s*([0-9:.]+)/);
      const ok = Boolean(match && match[1] !== '00:00:00.00');
      report('ffmpeg (wav->mp3)', ok, `duration=${match ? match[1] : 'unknown'}, ${fs.statSync(outMp3).size}B`);
    } catch (e) {
      report('ffmpeg (wav->mp3)', false, e.message);
    }

    // 3. PDF -> image (child worker)
    try {
      const outPages = path.join(tmpDir, 'out.png');
      const res = await convertPdfToImageInChild(
        path.resolve('test/fixtures/structured.pdf'),
        outPages,
        'png',
        noop,
      );
      const firstPage =
        (res && res.outputPath && fs.existsSync(res.outputPath) ? res.outputPath : null) ||
        findFirst(tmpDir, (n) => n.endsWith('.png'));
      if (!firstPage) throw new Error(`png not found (res=${JSON.stringify(res)})`);
      const meta = await sharp(firstPage).metadata();
      const pageCount = Array.isArray(res?.outputFiles) ? res.outputFiles.length : 1;
      const ok = pageCount > 0 && (meta.width || 0) > 0 && (meta.height || 0) > 0;
      report('pdf->image (child)', ok, `pages=${pageCount}, page-001=${meta.width}x${meta.height}`);
    } catch (e) {
      report('pdf->image (child)', false, e.message);
    }

    // 4. PDF -> DOCX
    try {
      const outDocx = path.join(tmpDir, 'out.docx');
      await convertPdfToDocx(path.resolve('test/fixtures/structured.pdf'), outDocx, noop);
      const zip = new AdmZip(outDocx);
      const xml = zip.readAsText('word/document.xml');
      const pCount = (xml.match(/<w:p[\s>]/g) || []).length;
      const tblCount = (xml.match(/<w:tbl[\s>]/g) || []).length;
      const ok = pCount > 0 && tblCount > 0;
      report('pdf->docx', ok, `w:p=${pCount}, w:tbl=${tblCount}`);
    } catch (e) {
      report('pdf->docx', false, e.message);
    }

    // 5. TXT -> PDF (Hindi)
    try {
      const hindiTxt = path.join(tmpDir, 'hindi.txt');
      fs.writeFileSync(hindiTxt, 'Hello Forma\nनमस्ते दुनिया\n', 'utf8');
      const outPdf = path.join(tmpDir, 'hindi.pdf');
      await convertToPdf(hindiTxt, outPdf, 'txt', noop);
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(fs.readFileSync(outPdf)) }).promise;
      const page = await doc.getPage(1);
      const content = await page.getTextContent();
      const text = content.items.map((i) => i.str || '').join('');
      const ok = text.includes('नम') && !text.includes('?');
      report('txt->pdf (Hindi)', ok, `pages=${doc.numPages}, hindi_ok=${ok}`);
    } catch (e) {
      report('txt->pdf (Hindi)', false, e.message);
    }

    // 6. DOCX -> TXT
    try {
      const outTxt = path.join(tmpDir, 'out.txt');
      await convertDocument(path.resolve('test/fixtures/sample.docx'), outTxt, 'docx', 'txt', noop);
      const txt = fs.readFileSync(outTxt, 'utf8').trim();
      const ok = txt.length > 0;
      report('docx->txt', ok, `chars=${txt.length}`);
    } catch (e) {
      report('docx->txt', false, e.message);
    }
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error('Smoke worker fatal error:', err);
  process.exit(1);
});
