// SPDX-License-Identifier: AGPL-3.0-or-later
import { app, dialog, ipcMain, shell } from 'electron';
import { ConversionRequest, SupportedFormat } from '../shared/types/conversion';
import { ConversionManager } from './conversionManager';
import { getCompatibleFormats, getEngineAvailability } from './conversionRegistry';
import { detectFile } from './fileHandler';
import { WindowManager } from './windowManager';

const windowManager = new WindowManager();
const conversionManager = new ConversionManager();
const detectedPaths = new Map<string, string>();
const producedOutputs = new Set<string>();

function registerIpcHandlers(): void {
  ipcMain.handle('file:detect', async (_event, filePath: string) => {
    const info = await detectFile(filePath);
    if (info.supported && info.detectedFormat) {
      detectedPaths.set(info.path, info.detectedFormat);
    }
    return info;
  });

  ipcMain.handle('conversion:compatible-formats', (_event, format: SupportedFormat) => {
    return getCompatibleFormats(format);
  });

  ipcMain.handle('conversion:engines', () => {
    return getEngineAvailability();
  });

  ipcMain.handle('conversion:start', async (_event, request: ConversionRequest) => {
    const detectedFormat = detectedPaths.get(request.inputPath);
    if (!detectedFormat || detectedFormat !== request.sourceFormat) {
      return {
        jobId: request.jobId,
        success: false,
        error: 'File must be detected in this session before converting.',
      };
    }
    const res = await conversionManager.runConversion(
      request,
      windowManager.getWindow(),
      (converting) => windowManager.setConverting(converting)
    );
    if (res.success) {
      if (res.outputPath) producedOutputs.add(res.outputPath);
      for (const p of res.outputPaths ?? []) producedOutputs.add(p);
    }
    return res;
  });

  ipcMain.handle('conversion:cancel', (_event, jobId: string) => {
    return conversionManager.cancelConversion(jobId);
  });

  ipcMain.handle('dialog:pick-file', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return null;
    }
    return result.filePaths[0];
  });

  ipcMain.handle('shell:open-file', async (_event, filePath: string) => {
    if (typeof filePath === 'string' && producedOutputs.has(filePath)) {
      await shell.openPath(filePath);
    }
  });

  ipcMain.handle('shell:show-in-folder', (_event, filePath: string) => {
    if (typeof filePath === 'string' && producedOutputs.has(filePath)) {
      shell.showItemInFolder(filePath);
    }
  });

  ipcMain.on('window:start-drag', () => {
    windowManager.startDragMove();
  });

  ipcMain.on('window:stop-drag', () => {
    windowManager.stopDragMove();
  });

  ipcMain.on('window:move-by', (_event, dx: number, dy: number) => {
    if (typeof dx === 'number' && typeof dy === 'number') {
      windowManager.moveBy(dx, dy);
    }
  });

  ipcMain.handle('window:set-size', (_event, width: number, height: number) => {
    if (typeof width === 'number' && typeof height === 'number') {
      windowManager.setSize(width, height);
    }
  });

  ipcMain.handle('window:minimize', () => {
    windowManager.minimize();
  });

  ipcMain.handle('window:close', () => {
    windowManager.close();
  });

  ipcMain.handle('window:toggle-always-on-top', () => {
    return windowManager.toggleAlwaysOnTop();
  });

  ipcMain.handle('window:get-always-on-top', () => {
    return windowManager.getAlwaysOnTop();
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  windowManager.createWidget();

  app.on('activate', () => {
    if (!windowManager.getWindow()) {
      windowManager.createWidget();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
