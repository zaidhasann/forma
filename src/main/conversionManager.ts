// SPDX-License-Identifier: AGPL-3.0-or-later
import fs from 'fs/promises';
import path from 'path';
import { BrowserWindow } from 'electron';
import {
  ConversionProgress,
  ConversionRequest,
  ConversionResult,
} from '../shared/types/conversion';
import { getConversionEngine } from './conversionRegistry';
import { generateUniqueOutputPath } from './fileHandler';
import { convertImage } from './services/image/imageService';
import {
  convertPdfToDocx,
  convertPdfToHtml,
  convertPdfToImageInChild,
  convertPdfToText,
  convertToPdf,
} from './services/pdf/pdfService';
import { convertMedia } from './services/audio/mediaService';
import {
  convertDocument,
  convertWithLibreOffice,
} from './services/document/documentService';

export class ConversionManager {
  private activeCancellers = new Map<string, () => void>();

  async runConversion(
    request: ConversionRequest,
    window: BrowserWindow | null,
    onStateChange: (converting: boolean) => void
  ): Promise<ConversionResult> {
    const { jobId, inputPath, sourceFormat, targetFormat } = request;
    const engine = getConversionEngine(sourceFormat, targetFormat);

    if (!engine) {
      return {
        jobId,
        success: false,
        error: `Conversion from ${sourceFormat.toUpperCase()} to ${targetFormat.toUpperCase()} is not supported.`,
      };
    }

    const controller = new AbortController();
    this.activeCancellers.set(jobId, () => controller.abort());

    const emitProgress = (percent: number, status: string) => {
      if (controller.signal.aborted) return;
      const payload: ConversionProgress = { jobId, percent, status };
      window?.webContents.send('conversion:progress', payload);
    };

    const { outputPath, outputName } = await generateUniqueOutputPath(inputPath, targetFormat);
    onStateChange(true);

    let outputPaths: string[] | undefined;
    let warning: string | undefined;

    try {
      switch (engine) {
        case 'sharp':
          await convertImage(inputPath, outputPath, targetFormat, emitProgress, controller.signal);
          break;
        case 'pdfCreate': {
          const res = await convertToPdf(inputPath, outputPath, sourceFormat, emitProgress);
          warning = res?.warning;
          break;
        }
        case 'pdfRender':
          if (
            targetFormat !== 'png' &&
            targetFormat !== 'jpg' &&
            targetFormat !== 'jpeg' &&
            targetFormat !== 'webp'
          ) {
            throw new Error(`Unsupported PDF render target: ${targetFormat}`);
          }
          outputPaths = await convertPdfToImageInChild(
            inputPath,
            outputPath,
            targetFormat,
            emitProgress,
            {},
            controller.signal
          );
          break;
        case 'pdfText':
          if (targetFormat === 'html') {
            await convertPdfToHtml(inputPath, outputPath, emitProgress, controller.signal);
          } else {
            await convertPdfToText(inputPath, outputPath, emitProgress, controller.signal);
          }
          break;
        case 'pdfDocx': {
          const res = await convertPdfToDocx(inputPath, outputPath, emitProgress, controller.signal);
          warning = res.warning;
          break;
        }
        case 'ffmpeg':
          await convertMedia(inputPath, outputPath, targetFormat, emitProgress, (cancelFn) => {
            this.activeCancellers.set(jobId, () => {
              controller.abort();
              cancelFn();
            });
          });
          break;
        case 'document':
          await convertDocument(
            inputPath,
            outputPath,
            sourceFormat,
            targetFormat,
            emitProgress,
            controller.signal
          );
          break;
        case 'libreoffice':
          await convertWithLibreOffice(
            inputPath,
            outputPath,
            targetFormat,
            emitProgress,
            controller.signal
          );
          break;
      }

      const primaryPath = outputPaths?.[0] ?? outputPath;
      const primaryName =
        outputPaths && outputPaths.length > 1
          ? `${outputPaths.length} pages (${path.basename(primaryPath)}…)`
          : path.basename(primaryPath);

      const stat = await fs.stat(primaryPath);
      if (!stat.isFile() || stat.size === 0) {
        throw new Error('Generated output file is empty.');
      }

      return {
        jobId,
        success: true,
        outputPath: primaryPath,
        outputName: primaryName || outputName,
        outputPaths,
        warning,
      };
    } catch (error) {
      // Clean up partial output if it exists
      await fs.rm(outputPath, { force: true }).catch(() => {});
      return {
        jobId,
        success: false,
        error: error instanceof Error ? error.message : 'Conversion failed',
      };
    } finally {
      this.activeCancellers.delete(jobId);
      onStateChange(this.activeCancellers.size > 0);
    }
  }

  cancelConversion(jobId: string): boolean {
    const cancel = this.activeCancellers.get(jobId);
    if (cancel) {
      cancel();
      this.activeCancellers.delete(jobId);
      return true;
    }
    return false;
  }
}
