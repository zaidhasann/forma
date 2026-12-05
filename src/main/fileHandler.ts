import fs from 'fs/promises';
import path from 'path';
import {
  FORMAT_CATEGORIES,
  MIME_TYPES,
} from '../shared/constants/formats';
import { DetectedFile, SupportedFormat } from '../shared/types/conversion';

const SUPPORTED_EXTENSIONS = new Set<SupportedFormat>([
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'avif',
  'svg',
  'mp3',
  'wav',
  'mp4',
  'mov',
  'webm',
  'txt',
  'html',
]);

interface SignatureMatch {
  format: SupportedFormat;
  verified: boolean;
}

function matchMagicBytes(buf: Buffer, ext: string): SignatureMatch | null {
  if (buf.length < 4) return null;

  // PDF: %PDF-
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { format: 'pdf', verified: true };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { format: 'png', verified: true };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { format: ext === 'jpeg' ? 'jpeg' : 'jpg', verified: true };
  }

  // WEBP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { format: 'webp', verified: true };
  }

  // WAV: RIFF....WAVE
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return { format: 'wav', verified: true };
  }

  // MP3: ID3 or MPEG frame sync (FF FB / FF F3 / FF F2)
  if (
    buf.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return { format: 'mp3', verified: true };
  }

  // WebM: EBML header 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { format: 'webm', verified: true };
  }

  // ISO Base Media (MP4, MOV, AVIF): ....ftyp
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand.startsWith('avif') || brand.startsWith('avis')) {
      return { format: 'avif', verified: true };
    }
    if (brand.startsWith('qt')) {
      return { format: 'mov', verified: true };
    }
    return { format: ext === 'mov' ? 'mov' : 'mp4', verified: true };
  }

  // ZIP-based Office formats (DOCX, XLSX, PPTX): PK\x03\x04
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    if (ext === 'docx' || ext === 'xlsx' || ext === 'pptx') {
      return { format: ext, verified: true };
    }
  }

  // Text-based formats (SVG, HTML, TXT)
  const headText = buf.toString('utf8', 0, Math.min(buf.length, 512)).trimStart().toLowerCase();
  if (headText.includes('<svg') || (headText.startsWith('<?xml') && ext === 'svg')) {
    return { format: 'svg', verified: true };
  }
  if (headText.startsWith('<!doctype html') || headText.startsWith('<html')) {
    return { format: 'html', verified: true };
  }

  return null;
}

export async function detectFile(filePath: string): Promise<DetectedFile> {
  if (!filePath || typeof filePath !== 'string') {
    throw new Error('Invalid file path');
  }

  const resolved = path.resolve(filePath);
  const stat = await fs.stat(resolved);
  if (!stat.isFile()) {
    throw new Error('Dropped item is not a file');
  }

  const name = path.basename(resolved);
  const ext = path.extname(name).replace(/^\./, '').toLowerCase();

  const handle = await fs.open(resolved, 'r');
  const buffer = Buffer.alloc(512);
  try {
    const { bytesRead } = await handle.read(buffer, 0, 512, 0);
    const slice = buffer.subarray(0, bytesRead);
    const sig = matchMagicBytes(slice, ext);

    let detectedFormat: SupportedFormat | null = sig?.format ?? null;
    const signatureVerified = Boolean(sig?.verified);

    if (!detectedFormat && SUPPORTED_EXTENSIONS.has(ext as SupportedFormat)) {
      detectedFormat = ext as SupportedFormat;
    }

    const supported = detectedFormat !== null;
    const category = detectedFormat ? FORMAT_CATEGORIES[detectedFormat] : 'unknown';
    const mimeType = detectedFormat ? MIME_TYPES[detectedFormat] : 'application/octet-stream';

    return {
      path: resolved,
      name,
      extension: ext,
      detectedFormat,
      mimeType,
      size: stat.size,
      category,
      supported,
      signatureVerified,
    };
  } finally {
    await handle.close();
  }
}

export async function generateUniqueOutputPath(
  inputPath: string,
  targetFormat: SupportedFormat
): Promise<{ outputPath: string; outputName: string }> {
  const dir = path.dirname(inputPath);
  const baseName = path.basename(inputPath, path.extname(inputPath));
  let candidateName = `${baseName}_converted.${targetFormat}`;
  let candidatePath = path.join(dir, candidateName);
  let counter = 1;

  while (true) {
    try {
      await fs.access(candidatePath);
      candidateName = `${baseName}_converted_${counter}.${targetFormat}`;
      candidatePath = path.join(dir, candidateName);
      counter++;
    } catch {
      return { outputPath: candidatePath, outputName: candidateName };
    }
  }
}
