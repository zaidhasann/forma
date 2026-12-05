import ffmpeg from 'fluent-ffmpeg';
import ffmpegStatic from 'ffmpeg-static';
import { SupportedFormat } from '../../../shared/types/conversion';

if (ffmpegStatic) {
  // Handle asar-unpacked path in packaged builds
  const resolvedPath = ffmpegStatic.replace('app.asar', 'app.asar.unpacked');
  ffmpeg.setFfmpegPath(resolvedPath);
}

export function convertMedia(
  inputPath: string,
  outputPath: string,
  targetFormat: SupportedFormat,
  onProgress: (percent: number, status: string) => void,
  registerCancel: (cancelFn: () => void) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    onProgress(5, 'Initializing FFmpeg...');

    const command = ffmpeg(inputPath).output(outputPath);

    if (targetFormat === 'mp3') {
      command.noVideo().audioCodec('libmp3lame').audioBitrate('192k');
    } else if (targetFormat === 'wav') {
      command.noVideo().audioCodec('pcm_s16le');
    } else if (targetFormat === 'aac' || targetFormat === 'm4a') {
      command.noVideo().audioCodec('aac').audioBitrate('192k');
    } else if (targetFormat === 'flac') {
      command.noVideo().audioCodec('flac');
    } else if (targetFormat === 'ogg') {
      command.noVideo().audioCodec('libvorbis');
    } else if (targetFormat === 'webm') {
      command.videoCodec('libvpx').audioCodec('libvorbis');
    } else if (targetFormat === 'mp4') {
      command.videoCodec('libx264').audioCodec('aac');
    } else if (targetFormat === 'mov') {
      command.format('mov');
    } else if (targetFormat === 'mkv') {
      command.format('matroska');
    } else if (targetFormat === 'avi') {
      command.format('avi');
    } else if (targetFormat === 'gif') {
      command.outputOptions(['-vf', 'fps=12,scale=480:-1:flags=lanczos']);
    }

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
