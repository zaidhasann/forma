// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs';
import path from 'path';
import {
  FORMAT_CATEGORIES,
  FORMAT_DESCRIPTIONS,
  FORMAT_LABELS,
} from '../shared/constants/formats';
import { TOOLS_MANIFEST } from '../shared/tools/manifest';
import {
  ConversionEngine,
  EngineAvailability,
  FormatOption,
  SupportedFormat,
} from '../shared/types/conversion';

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

  let mupdfAvailable = false;
  try {
    require.resolve('mupdf');
    mupdfAvailable = true;
  } catch {
    mupdfAvailable = false;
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
    pdfRender: mupdfAvailable,
    pdfText: pdfjsAvailable,
    pdfDocx: pdfjsAvailable && docxAvailable,
    document: true,
    ffmpeg: ffmpegAvailable,
    libreoffice: findLibreOfficePath() !== null,
  };
}

function getPassedToolIds(): Set<string> {
  const candidates = [
    path.resolve(__dirname, '../shared/tools/verified.generated.json'),
    path.resolve(process.cwd(), 'src/shared/tools/verified.generated.json'),
    path.resolve(process.resourcesPath || '', 'app.asar/src/shared/tools/verified.generated.json'),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const ids = JSON.parse(fs.readFileSync(candidate, 'utf8')) as string[];
        if (Array.isArray(ids) && ids.length > 0) {
          return new Set(ids);
        }
      }
    } catch {
      // try next candidate
    }
  }
  console.error('Failed to load verified.generated.json; exposing no tools.');
  return new Set();
}

export function getCompatibleFormats(sourceFormat: SupportedFormat): FormatOption[] {
  const availability = getEngineAvailability();
  const passed = getPassedToolIds();
  const normalizedSource = sourceFormat === 'jpeg' ? 'jpg' : sourceFormat;
  const seen = new Set<SupportedFormat>();
  const options: FormatOption[] = [];

  for (const tool of TOOLS_MANIFEST) {
    if (!passed.has(tool.id)) continue;
    if (!availability[tool.engine]) continue;
    if (!tool.inputs.includes(normalizedSource)) continue;
    if (seen.has(tool.output)) continue;
    seen.add(tool.output);
    options.push({
      format: tool.output,
      label: FORMAT_LABELS[tool.output],
      description: FORMAT_DESCRIPTIONS[tool.output],
      engine: tool.engine,
      category: FORMAT_CATEGORIES[tool.output],
    });
  }

  return options;
}

export function getConversionEngine(
  sourceFormat: SupportedFormat,
  targetFormat: SupportedFormat
): ConversionEngine | null {
  const availability = getEngineAvailability();
  const passed = getPassedToolIds();
  const normalizedSource = sourceFormat === 'jpeg' ? 'jpg' : sourceFormat;
  const match = TOOLS_MANIFEST.find(
    (t) =>
      passed.has(t.id) &&
      t.inputs.includes(normalizedSource) &&
      t.output === targetFormat &&
      availability[t.engine]
  );
  return match ? match.engine : null;
}
