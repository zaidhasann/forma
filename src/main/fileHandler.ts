// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs/promises';
import path from 'path';
import { FORMAT_CATEGORIES, MIME_TYPES } from '../shared/constants/formats';
import { DetectedFile, SupportedFormat } from '../shared/types/conversion';

const SUPPORTED_EXTENSIONS = new Set<SupportedFormat>([
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'rtf',
  'odt',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'avif',
  'tiff',
  'gif',
  'svg',
  'mp3',
  'wav',
  'aac',
  'flac',
  'ogg',
  'm4a',
  'opus',
  'mp4',
  'mov',
  'webm',
  'mkv',
  'avi',
  'txt',
  'html',
]);

interface SignatureMatch {
  format: SupportedFormat | null;
  verified: boolean;
  rejected?: boolean;
}

function isValidUtf8NoNul(buf: Buffer): boolean {
  if (buf.length === 0) return false;
  if (buf.includes(0x00)) return false;
  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(buf);
    return decoded.length > 0;
  } catch {
    return false;
  }
}

function matchMagicBytes(buf: Buffer, ext: string): SignatureMatch | null {
  if (buf.length < 4) {
    if (isValidUtf8NoNul(buf) && ext === 'txt') {
      return { format: 'txt', verified: true };
    }
    return null;
  }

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

  // GIF: GIF87a / GIF89a
  const head6 = buf.subarray(0, 6).toString('ascii');
  if (head6 === 'GIF87a' || head6 === 'GIF89a') {
    return { format: 'gif', verified: true };
  }

  // TIFF: II*\0 or MM\0*
  if (
    (buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0x00) ||
    (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0x00 && buf[3] === 0x2a)
  ) {
    return { format: 'tiff', verified: true };
  }

  // BMP: BM
  if (buf[0] === 0x42 && buf[1] === 0x4d) {
    return { format: 'bmp', verified: true };
  }

  // RIFF containers: WEBP, WAVE, AVI
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
    const sub = buf.subarray(8, 12).toString('ascii');
    if (sub === 'WEBP') return { format: 'webp', verified: true };
    if (sub === 'WAVE') return { format: 'wav', verified: true };
    if (sub === 'AVI ') return { format: 'avi', verified: true };
  }

  // FLAC: fLaC
  if (buf.subarray(0, 4).toString('ascii') === 'fLaC') {
    return { format: 'flac', verified: true };
  }

  // OGG / OPUS: OggS
  if (buf.subarray(0, 4).toString('ascii') === 'OggS') {
    const ascii = buf.toString('latin1', 0, Math.min(buf.length, 128));
    if (ascii.includes('OpusHead')) {
      return { format: 'opus', verified: true };
    }
    return { format: 'ogg', verified: true };
  }

  // AAC ADTS: FF F1 or FF F9
  if (buf[0] === 0xff && (buf[1] === 0xf1 || buf[1] === 0xf9)) {
    return { format: 'aac', verified: true };
  }

  // MP3: ID3 or MPEG frame sync
  if (
    buf.subarray(0, 3).toString('ascii') === 'ID3' ||
    (buf[0] === 0xff && (buf[1] === 0xfb || buf[1] === 0xf3 || buf[1] === 0xf2))
  ) {
    return { format: 'mp3', verified: true };
  }

  // EBML (WebM vs MKV): 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    const ebmlStr = buf.toString('latin1', 0, Math.min(buf.length, 256)).toLowerCase();
    if (ebmlStr.includes('webm')) return { format: 'webm', verified: true };
    if (ebmlStr.includes('matroska')) return { format: 'mkv', verified: true };
    return { format: ext === 'mkv' ? 'mkv' : 'webm', verified: true };
  }

  // ISO Base Media (ftyp): AVIF, M4A, MOV, MP4, reject HEIC/HEIF
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii').toLowerCase();
    if (brand.startsWith('heic') || brand.startsWith('heix') || brand.startsWith('mif1')) {
      return { format: null, verified: false, rejected: true };
    }
    if (brand.startsWith('avif') || brand.startsWith('avis')) {
      return { format: 'avif', verified: true };
    }
    if (brand.startsWith('m4a')) {
      return { format: 'm4a', verified: true };
    }
    if (brand.startsWith('qt')) {
      return { format: 'mov', verified: true };
    }
    return { format: ext === 'mov' ? 'mov' : 'mp4', verified: true };
  }

  // ZIP-based Office / OpenDocument formats: PK\x03\x04
  if (buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04) {
    const zipText = buf.toString('latin1', 0, Math.min(buf.length, 4096));
    if (zipText.includes('application/vnd.oasis.opendocument.text')) {
      return { format: 'odt', verified: true };
    }
    if (zipText.includes('word/')) return { format: 'docx', verified: true };
    if (zipText.includes('xl/')) return { format: 'xlsx', verified: true };
    if (zipText.includes('ppt/')) return { format: 'pptx', verified: true };
    if (ext === 'docx' || ext === 'xlsx' || ext === 'pptx' || ext === 'odt') {
      return { format: ext, verified: true };
    }
  }

  // RTF: {\rtf
  if (buf.subarray(0, 5).toString('ascii') === '{\\rtf') {
    return { format: 'rtf', verified: true };
  }

  // Text-based formats (SVG, HTML, TXT)
  if (isValidUtf8NoNul(buf)) {
    const headText = buf.toString('utf8', 0, Math.min(buf.length, 512)).trimStart().toLowerCase();
    if (headText.includes('<svg') || (headText.startsWith('<?xml') && ext === 'svg')) {
      return { format: 'svg', verified: true };
    }
    if (headText.startsWith('<!doctype html') || headText.startsWith('<html')) {
      return { format: 'html', verified: true };
    }
    if (ext === 'txt') {
      return { format: 'txt', verified: true };
    }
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
  const buffer = Buffer.alloc(4096);
  try {
    const { bytesRead } = await handle.read(buffer, 0, 4096, 0);
    const slice = buffer.subarray(0, bytesRead);
    const sig = matchMagicBytes(slice, ext);

    let detectedFormat: SupportedFormat | null = sig?.format ?? null;
    const signatureVerified = Boolean(sig?.verified);

    if (!sig?.rejected && !detectedFormat && SUPPORTED_EXTENSIONS.has(ext as SupportedFormat)) {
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
