// SPDX-License-Identifier: AGPL-3.0-or-later
import { convertPdfToImage } from './pdfService';

interface WorkerMessage {
  inputPath: string;
  outputPath: string;
  targetFormat: 'png' | 'jpg' | 'jpeg' | 'webp';
  options?: { scale?: number; quality?: number };
}

process.on('message', async (msg: WorkerMessage) => {
  try {
    const outputs = await convertPdfToImage(
      msg.inputPath,
      msg.outputPath,
      msg.targetFormat,
      (percent, status) => {
        process.send?.({ type: 'progress', percent, status });
      },
      msg.options
    );
    process.send?.({ type: 'done', outputs });
    process.exit(0);
  } catch (err) {
    process.send?.({
      type: 'error',
      error: err instanceof Error ? err.message : 'PDF render failed',
    });
    process.exit(1);
  }
});
