// SPDX-License-Identifier: AGPL-3.0-or-later
import sharp from 'sharp';
import { SupportedFormat } from '../../../shared/types/conversion';

export async function convertImage(
  inputPath: string,
  outputPath: string,
  targetFormat: SupportedFormat,
  onProgress: (percent: number, status: string) => void,
  signal?: AbortSignal
): Promise<void> {
  if (signal?.aborted) throw new Error('Conversion cancelled');
  onProgress(20, 'Reading image...');
  const pipeline = sharp(inputPath);

  if (signal?.aborted) throw new Error('Conversion cancelled');
  onProgress(55, `Encoding ${targetFormat.toUpperCase()}...`);
  switch (targetFormat) {
    case 'jpg':
    case 'jpeg':
      await pipeline.flatten({ background: '#ffffff' }).jpeg({ quality: 90 }).toFile(outputPath);
      break;
    case 'png':
      await pipeline.png({ compressionLevel: 6 }).toFile(outputPath);
      break;
    case 'webp':
      await pipeline.webp({ quality: 88 }).toFile(outputPath);
      break;
    case 'avif':
      await pipeline.avif({ quality: 80 }).toFile(outputPath);
      break;
    case 'tiff':
      await pipeline.tiff({ compression: 'lzw' }).toFile(outputPath);
      break;
    case 'gif':
      await pipeline.gif().toFile(outputPath);
      break;
    case 'bmp':
      await pipeline.toFormat('png').toFile(outputPath);
      break;
    default:
      throw new Error(`Unsupported image target format: ${targetFormat}`);
  }

  onProgress(100, 'Image converted');
}
