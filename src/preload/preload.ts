// SPDX-License-Identifier: AGPL-3.0-or-later
import { contextBridge, ipcRenderer, webUtils } from 'electron';
import {
  ConversionProgress,
  ConversionRequest,
  ConversionResult,
  DetectedFile,
  EngineAvailability,
  FormatOption,
  SupportedFormat,
} from '../shared/types/conversion';

export interface FormaAPI {
  getPathForFile: (file: File) => string;
  detectFile: (filePath: string) => Promise<DetectedFile>;
  getCompatibleFormats: (format: SupportedFormat) => Promise<FormatOption[]>;
  getEngineAvailability: () => Promise<EngineAvailability>;
  startConversion: (request: ConversionRequest) => Promise<ConversionResult>;
  cancelConversion: (jobId: string) => Promise<boolean>;
  onConversionProgress: (callback: (progress: ConversionProgress) => void) => () => void;
  pickFile: () => Promise<string | null>;
  openFile: (filePath: string) => Promise<void>;
  showInFolder: (filePath: string) => Promise<void>;
  startDragMove: () => void;
  stopDragMove: () => void;
  moveWindowBy: (dx: number, dy: number) => void;
  setWindowSize: (width: number, height: number) => Promise<void>;
  minimizeWindow: () => Promise<void>;
  closeWindow: () => Promise<void>;
  toggleAlwaysOnTop: () => Promise<boolean>;
  getAlwaysOnTop: () => Promise<boolean>;
}

const formaAPI: FormaAPI = {
  getPathForFile: (file: File) => webUtils.getPathForFile(file),
  detectFile: (filePath: string) => ipcRenderer.invoke('file:detect', filePath),
  getCompatibleFormats: (format: SupportedFormat) =>
    ipcRenderer.invoke('conversion:compatible-formats', format),
  getEngineAvailability: () => ipcRenderer.invoke('conversion:engines'),
  startConversion: (request: ConversionRequest) =>
    ipcRenderer.invoke('conversion:start', request),
  cancelConversion: (jobId: string) => ipcRenderer.invoke('conversion:cancel', jobId),
  onConversionProgress: (callback: (progress: ConversionProgress) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, progress: ConversionProgress) => {
      callback(progress);
    };
    ipcRenderer.on('conversion:progress', listener);
    return () => ipcRenderer.removeListener('conversion:progress', listener);
  },
  pickFile: () => ipcRenderer.invoke('dialog:pick-file'),
  openFile: (filePath: string) => ipcRenderer.invoke('shell:open-file', filePath),
  showInFolder: (filePath: string) => ipcRenderer.invoke('shell:show-in-folder', filePath),
  startDragMove: () => ipcRenderer.send('window:start-drag'),
  stopDragMove: () => ipcRenderer.send('window:stop-drag'),
  moveWindowBy: (dx: number, dy: number) =>
    ipcRenderer.send('window:move-by', dx, dy),
  setWindowSize: (width: number, height: number) =>
    ipcRenderer.invoke('window:set-size', width, height),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  toggleAlwaysOnTop: () => ipcRenderer.invoke('window:toggle-always-on-top'),
  getAlwaysOnTop: () => ipcRenderer.invoke('window:get-always-on-top'),
};

contextBridge.exposeInMainWorld('forma', formaAPI);
