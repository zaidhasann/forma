// SPDX-License-Identifier: AGPL-3.0-or-later
import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import { SupportedFormat } from '../../../shared/types/conversion';

if (ffmpegStatic) {
  const resolvedPath = ffmpegStatic.replace('app.asar', 'app.asar.unpacked');
  ffmpeg.setFfmpegPath(resolvedPath);
}

interface FfmpegPreset {
  noVideo?: boolean;
  videoCodec?: string;
  audioCodec?: string;
  audioBitrate?: string;
  format?: string;
  outputOptions?: string[];
}

const FFMPEG_PRESETS: Partial<Record<SupportedFormat, FfmpegPreset>> = {
  mp3: { noVideo: true, audioCodec: 'libmp3lame', audioBitrate: '192k' },
  wav: { noVideo: true, audioCodec: 'pcm_s16le' },
  aac: { noVideo: true, audioCodec: 'aac', audioBitrate: '192k' },
  m4a: { noVideo: true, audioCodec: 'aac', audioBitrate: '192k' },
  flac: { noVideo: true, audioCodec: 'flac' },
  ogg: { noVideo: true, audioCodec: 'libvorbis' },
  opus: { noVideo: true, audioCodec: 'libopus', audioBitrate: '128k' },
  mp4: { videoCodec: 'libx264', audioCodec: 'aac', outputOptions: ['-crf 23', '-preset medium'] },
  mov: { videoCodec: 'libx264', audioCodec: 'aac', format: 'mov', outputOptions: ['-crf 23'] },
  webm: { videoCodec: 'libvpx-vp9', audioCodec: 'libopus', outputOptions: ['-crf 30', '-b:v 0'] },
  mkv: { videoCodec: 'libx264', audioCodec: 'aac', format: 'matroska' },
  avi: { videoCodec: 'mpeg4', audioCodec: 'libmp3lame', format: 'avi' },
  gif: { outputOptions: ['-vf', 'fps=12,scale=480:-1:flags=lanczos'] },
};

export function convertMedia(
  inputPath: string,
  outputPath: string,
  targetFormat: SupportedFormat,
  onProgress: (percent: number, status: string) => void,
  registerCancel: (cancelFn: () => void) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const preset = FFMPEG_PRESETS[targetFormat];
    if (!preset) {
      reject(new Error(`Unsupported media target: ${targetFormat}`));
      return;
    }

    onProgress(5, 'Initializing FFmpeg...');
    const command = ffmpeg(inputPath).output(outputPath);

    if (preset.noVideo) command.noVideo();
    if (preset.videoCodec) command.videoCodec(preset.videoCodec);
    if (preset.audioCodec) command.audioCodec(preset.audioCodec);
    if (preset.audioBitrate) command.audioBitrate(preset.audioBitrate);
    if (preset.format) command.format(preset.format);
    if (preset.outputOptions) command.outputOptions(preset.outputOptions);

    let cancelled = false;
    registerCancel(() => {
      cancelled = true;
      command.kill('SIGKILL');
    });

    command
      .on('progress', (progress) => {
        const pct = Math.min(99, Math.max(5, Math.round(progress.percent ?? 10)));
        onProgress(pct, `Converting to ${targetFormat.toUpperCase()}...`);
      })
      .on('end', () => {
        if (!cancelled) {
          onProgress(100, 'Media converted');
          resolve();
        }
      })
      .on('error', (err) => {
        if (cancelled) {
          reject(new Error('Conversion cancelled'));
        } else {
          reject(err);
        }
      })
      .run();
  });
}
