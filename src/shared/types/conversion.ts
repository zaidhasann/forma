// SPDX-License-Identifier: AGPL-3.0-or-later
export type FileCategory = 'image' | 'pdf' | 'document' | 'audio' | 'video' | 'unknown';

export type SupportedFormat =
  | 'pdf'
  | 'docx'
  | 'xlsx'
  | 'pptx'
  | 'rtf'
  | 'odt'
  | 'jpg'
  | 'jpeg'
  | 'png'
  | 'webp'
  | 'avif'
  | 'tiff'
  | 'gif'
  | 'bmp'
  | 'svg'
  | 'mp3'
  | 'wav'
  | 'aac'
  | 'flac'
  | 'ogg'
  | 'm4a'
  | 'opus'
  | 'mp4'
  | 'mov'
  | 'webm'
  | 'mkv'
  | 'avi'
  | 'txt'
  | 'html';

export type ConversionEngine =
  | 'sharp'
  | 'pdfCreate'
  | 'pdfRender'
  | 'pdfText'
  | 'pdfDocx'
  | 'ffmpeg'
  | 'libreoffice'
  | 'document';

export interface DetectedFile {
  path: string;
  name: string;
  extension: string;
  detectedFormat: SupportedFormat | null;
  mimeType: string;
  size: number;
  category: FileCategory;
  supported: boolean;
  signatureVerified: boolean;
}

export interface FormatOption {
  format: SupportedFormat;
  label: string;
  description: string;
  engine: ConversionEngine;
  category: FileCategory;
}

export interface ConversionRequest {
  jobId: string;
  inputPath: string;
  sourceFormat: SupportedFormat;
  targetFormat: SupportedFormat;
}

export interface ConversionProgress {
  jobId: string;
  percent: number;
  status: string;
}

export interface ConversionResult {
  jobId: string;
  success: boolean;
  outputPath?: string;
  outputName?: string;
  outputPaths?: string[];
  warning?: string;
  error?: string;
}

export interface EngineAvailability {
  sharp: boolean;
  pdfCreate: boolean;
  pdfRender: boolean;
  pdfText: boolean;
  pdfDocx: boolean;
  ffmpeg: boolean;
  libreoffice: boolean;
  document: boolean;
}

export type WidgetState =
  | 'idle'
  | 'dragging'
  | 'detected'
  | 'selected'
  | 'converting'
  | 'completed'
  | 'error';
