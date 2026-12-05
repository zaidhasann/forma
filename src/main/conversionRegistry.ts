import fs from 'fs';
import path from 'path';
import {
  FORMAT_CATEGORIES,
  FORMAT_DESCRIPTIONS,
  FORMAT_LABELS,
} from '../shared/constants/formats';
import {
  ConversionEngine,
  EngineAvailability,
  FormatOption,
  SupportedFormat,
} from '../shared/types/conversion';

interface ConversionRule {
  target: SupportedFormat;
  engine: ConversionEngine;
}

const IMAGE_TARGETS: SupportedFormat[] = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'tiff', 'gif'];
const AUDIO_TARGETS: SupportedFormat[] = ['mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a'];
const VIDEO_TARGETS: SupportedFormat[] = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'gif', 'mp3', 'wav'];

function imageRules(source: SupportedFormat): ConversionRule[] {
  return [
    ...IMAGE_TARGETS.filter((t) => t !== source).map((target) => ({
      target,
      engine: 'sharp' as ConversionEngine,
    })),
    { target: 'pdf', engine: 'pdfCreate' },
  ];
}

function audioRules(source: SupportedFormat): ConversionRule[] {
  return AUDIO_TARGETS.filter((t) => t !== source).map((target) => ({
    target,
    engine: 'ffmpeg' as ConversionEngine,
  }));
}

function videoRules(source: SupportedFormat): ConversionRule[] {
  return VIDEO_TARGETS.filter((t) => t !== source).map((target) => ({
    target,
    engine: 'ffmpeg' as ConversionEngine,
  }));
}

const CONVERSION_MAP: Partial<Record<SupportedFormat, ConversionRule[]>> = {
  jpg: imageRules('jpg'),
  jpeg: imageRules('jpeg'),
  png: imageRules('png'),
  webp: imageRules('webp'),
  avif: imageRules('avif'),
  tiff: imageRules('tiff'),
  gif: imageRules('gif'),
  svg: imageRules('svg'),
  pdf: [
    { target: 'docx', engine: 'pdfDocx' },
    { target: 'jpg', engine: 'pdfRender' },
    { target: 'png', engine: 'pdfRender' },
    { target: 'webp', engine: 'pdfRender' },
    { target: 'txt', engine: 'pdfText' },
    { target: 'html', engine: 'pdfText' },
  ],
  docx: [
    { target: 'pdf', engine: 'libreoffice' },
    { target: 'txt', engine: 'document' },
    { target: 'html', engine: 'document' },
    { target: 'rtf', engine: 'libreoffice' },
    { target: 'odt', engine: 'libreoffice' },
  ],
  xlsx: [
    { target: 'pdf', engine: 'libreoffice' },
    { target: 'html', engine: 'libreoffice' },
  ],
  pptx: [{ target: 'pdf', engine: 'libreoffice' }],
  rtf: [
    { target: 'pdf', engine: 'libreoffice' },
    { target: 'docx', engine: 'libreoffice' },
    { target: 'txt', engine: 'libreoffice' },
  ],
  odt: [
    { target: 'pdf', engine: 'libreoffice' },
    { target: 'docx', engine: 'libreoffice' },
    { target: 'txt', engine: 'libreoffice' },
  ],
  txt: [
    { target: 'pdf', engine: 'pdfCreate' },
    { target: 'docx', engine: 'document' },
    { target: 'html', engine: 'document' },
  ],
  html: [
    { target: 'txt', engine: 'document' },
    { target: 'pdf', engine: 'libreoffice' },
    { target: 'docx', engine: 'libreoffice' },
  ],
  mp3: audioRules('mp3'),
  wav: audioRules('wav'),
  aac: audioRules('aac'),
  flac: audioRules('flac'),
  ogg: audioRules('ogg'),
  m4a: audioRules('m4a'),
  mp4: videoRules('mp4'),
  mov: videoRules('mov'),
  webm: videoRules('webm'),
  mkv: videoRules('mkv'),
  avi: videoRules('avi'),
};

export function findLibreOfficePath(): string | null {
  const envPath = process.env.LIBREOFFICE_PATH;
  if (envPath && fs.existsSync(envPath)) {
    return envPath;
  }

  const candidates = [
    'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
    'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Programs', 'LibreOffice', 'program', 'soffice.exe'),
  ];
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }

  const pathDirs = (process.env.PATH || '').split(path.delimiter);
  for (const dir of pathDirs) {
    const exe = path.join(dir, 'soffice.exe');
    if (fs.existsSync(exe)) {
      return exe;
    }
  }
  return null;
}

export function getEngineAvailability(): EngineAvailability {
  let ffmpegAvailable = false;
  try {
    const ffmpegStatic = require('ffmpeg-static');
    ffmpegAvailable = Boolean(ffmpegStatic && fs.existsSync(ffmpegStatic));
  } catch {
    ffmpegAvailable = false;
  }

  let pdfjsAvailable = false;
  try {
    require.resolve('pdfjs-dist/legacy/build/pdf.mjs');
    pdfjsAvailable = true;
  } catch {
    pdfjsAvailable = false;
  }

  let canvasAvailable = false;
  try {
    require.resolve('@napi-rs/canvas');
    canvasAvailable = true;
  } catch {
    canvasAvailable = false;
  }

  let docxAvailable = false;
  try {
    require.resolve('docx');
    docxAvailable = true;
  } catch {
    docxAvailable = false;
  }

  return {
    sharp: true,
    pdfCreate: true,
    pdfRender: pdfjsAvailable && canvasAvailable,
    pdfText: pdfjsAvailable,
    pdfDocx: pdfjsAvailable && docxAvailable,
    document: true,
    ffmpeg: ffmpegAvailable,
    libreoffice: findLibreOfficePath() !== null,
  };
}

export function getCompatibleFormats(sourceFormat: SupportedFormat): FormatOption[] {
  const rules = CONVERSION_MAP[sourceFormat] || [];
  const availability = getEngineAvailability();

  return rules
    .filter((rule) => availability[rule.engine])
    .map((rule) => ({
      format: rule.target,
      label: FORMAT_LABELS[rule.target],
      description: FORMAT_DESCRIPTIONS[rule.target],
      engine: rule.engine,
      category: FORMAT_CATEGORIES[rule.target],
    }));
}

export function getConversionEngine(
  sourceFormat: SupportedFormat,
  targetFormat: SupportedFormat
): ConversionEngine | null {
  const rules = CONVERSION_MAP[sourceFormat] || [];
  const match = rules.find((r) => r.target === targetFormat);
  if (!match) return null;
  const availability = getEngineAvailability();
  return availability[match.engine] ? match.engine : null;
}
