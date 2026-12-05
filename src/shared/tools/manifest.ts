import { ConversionEngine, FileCategory, SupportedFormat } from '../types/conversion';

export interface ToolDefinition {
  id: string;
  category: FileCategory | 'tools';
  label: string;
  inputs: SupportedFormat[];
  output: SupportedFormat;
  engine: ConversionEngine;
  offline: true;
  tested: boolean;
  notes?: string;
}

const IMAGE_INPUTS: SupportedFormat[] = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'tiff', 'gif', 'svg'];
const IMAGE_OUTPUTS: SupportedFormat[] = ['jpg', 'png', 'webp', 'avif', 'tiff', 'gif'];

const AUDIO_FORMATS: SupportedFormat[] = ['mp3', 'wav', 'aac', 'flac', 'ogg', 'm4a', 'opus'];
const VIDEO_FORMATS: SupportedFormat[] = ['mp4', 'mov', 'webm', 'mkv', 'avi'];

function buildImageTools(): ToolDefinition[] {
  const tools: ToolDefinition[] = [];
  for (const input of IMAGE_INPUTS) {
    for (const output of IMAGE_OUTPUTS) {
      if (input === output || (input === 'jpeg' && output === 'jpg')) continue;
      tools.push({
        id: `${input}-to-${output}`,
        category: 'image',
        label: `${input.toUpperCase()} → ${output.toUpperCase()}`,
        inputs: [input],
        output,
        engine: 'sharp',
        offline: true,
        tested: input !== 'bmp',
      });
    }
    tools.push({
      id: `${input}-to-pdf`,
      category: 'pdf',
      label: `${input.toUpperCase()} → PDF`,
      inputs: [input],
      output: 'pdf',
      engine: 'pdfCreate',
      offline: true,
      tested: input !== 'bmp',
    });
  }
  return tools;
}

function buildAudioTools(): ToolDefinition[] {
  const tools: ToolDefinition[] = [];
  for (const input of AUDIO_FORMATS) {
    for (const output of AUDIO_FORMATS) {
      if (input === output) continue;
      tools.push({
        id: `${input}-to-${output}`,
        category: 'audio',
        label: `${input.toUpperCase()} → ${output.toUpperCase()}`,
        inputs: [input],
        output,
        engine: 'ffmpeg',
        offline: true,
        tested: true,
      });
    }
  }
  return tools;
}

function buildVideoTools(): ToolDefinition[] {
  const tools: ToolDefinition[] = [];
  for (const input of VIDEO_FORMATS) {
    for (const output of [...VIDEO_FORMATS, 'gif' as SupportedFormat]) {
      if (input === output) continue;
      tools.push({
        id: `${input}-to-${output}`,
        category: 'video',
        label: `${input.toUpperCase()} → ${output.toUpperCase()}`,
        inputs: [input],
        output,
        engine: 'ffmpeg',
        offline: true,
        tested: true,
      });
    }
    for (const audioOut of ['mp3', 'wav', 'aac', 'm4a', 'flac', 'ogg'] as SupportedFormat[]) {
      tools.push({
        id: `${input}-to-${audioOut}`,
        category: 'audio',
        label: `${input.toUpperCase()} → ${audioOut.toUpperCase()}`,
        inputs: [input],
        output: audioOut,
        engine: 'ffmpeg',
        offline: true,
        tested: true,
      });
    }
  }
  return tools;
}

export const TOOLS_MANIFEST: ToolDefinition[] = [
  ...buildImageTools(),
  ...buildAudioTools(),
  ...buildVideoTools(),
  // PDF & Document tools
  { id: 'pdf-to-docx', category: 'pdf', label: 'PDF → DOCX', inputs: ['pdf'], output: 'docx', engine: 'pdfDocx', offline: true, tested: true },
  { id: 'pdf-to-txt', category: 'pdf', label: 'PDF → TXT', inputs: ['pdf'], output: 'txt', engine: 'pdfText', offline: true, tested: true },
  { id: 'pdf-to-html', category: 'pdf', label: 'PDF → HTML', inputs: ['pdf'], output: 'html', engine: 'pdfText', offline: true, tested: true },
  { id: 'pdf-to-jpg', category: 'pdf', label: 'PDF → JPG', inputs: ['pdf'], output: 'jpg', engine: 'pdfRender', offline: true, tested: true },
  { id: 'pdf-to-png', category: 'pdf', label: 'PDF → PNG', inputs: ['pdf'], output: 'png', engine: 'pdfRender', offline: true, tested: true },
  { id: 'pdf-to-webp', category: 'pdf', label: 'PDF → WEBP', inputs: ['pdf'], output: 'webp', engine: 'pdfRender', offline: true, tested: true },
  { id: 'docx-to-txt', category: 'document', label: 'DOCX → TXT', inputs: ['docx'], output: 'txt', engine: 'document', offline: true, tested: true },
  { id: 'docx-to-html', category: 'document', label: 'DOCX → HTML', inputs: ['docx'], output: 'html', engine: 'document', offline: true, tested: true },
  { id: 'txt-to-pdf', category: 'document', label: 'TXT → PDF', inputs: ['txt'], output: 'pdf', engine: 'pdfCreate', offline: true, tested: true },
  { id: 'txt-to-docx', category: 'document', label: 'TXT → DOCX', inputs: ['txt'], output: 'docx', engine: 'document', offline: true, tested: true },
  { id: 'txt-to-html', category: 'document', label: 'TXT → HTML', inputs: ['txt'], output: 'html', engine: 'document', offline: true, tested: true },
  { id: 'html-to-txt', category: 'document', label: 'HTML → TXT', inputs: ['html'], output: 'txt', engine: 'document', offline: true, tested: true },
];
