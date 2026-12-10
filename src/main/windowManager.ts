// SPDX-License-Identifier: AGPL-3.0-or-later
import { BrowserWindow, Menu, screen, shell } from 'electron';
import path from 'path';

const SUPPORT_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || '';

export class WindowManager {
  private window: BrowserWindow | null = null;
  private alwaysOnTop = true;
  private isConverting = false;

  createWidget(): BrowserWindow {
    const { workArea } = screen.getPrimaryDisplay();
    const width = 128;
    const height = 108;
    const x = Math.round(workArea.x + workArea.width - width - 28);
    const y = Math.round(workArea.y + workArea.height - height - 28);

    this.window = new BrowserWindow({
      width,
      height,
      x,
      y,
      frame: false,
      transparent: true,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: false,
      alwaysOnTop: this.alwaysOnTop,
      hasShadow: false,
      icon: path.join(__dirname, '../../build/icon.ico'),
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    if (process.env.NODE_ENV === 'development' || !require('electron').app.isPackaged) {
      this.window.loadURL('http://localhost:5173');
    } else {
      this.window.loadFile(path.join(__dirname, '../../dist/index.html'));
    }

    this.window.on('blur', () => {
      // Protect active conversions from being interrupted by accidental blur
      if (!this.isConverting && !this.alwaysOnTop && this.window && !this.window.isMinimized()) {
        this.window.minimize();
      }
    });

    this.window.on('closed', () => {
      this.window = null;
    });

    this.window.webContents.on('context-menu', () => {
      const template: Electron.MenuItemConstructorOptions[] = [
        {
          label: 'Always on top',
          type: 'checkbox',
          checked: this.alwaysOnTop,
          click: () => {
            this.toggleAlwaysOnTop();
          },
        },
        { label: 'Minimize', click: () => this.minimize() },
        ...(SUPPORT_SITE_URL
          ? [
              {
                label: 'Support Forma',
                click: () => {
                  try {
                    const target = new URL('/#support', SUPPORT_SITE_URL);
                    void shell.openExternal(target.toString());
                  } catch {
                    // ignore invalid URL
                  }
                },
              },
            ]
          : []),
        { type: 'separator' },
        { label: 'Quit', role: 'quit' },
      ];
      Menu.buildFromTemplate(template).popup({ window: this.window ?? undefined });
    });

    return this.window;
  }

  getWindow(): BrowserWindow | null {
    return this.window;
  }

  setConverting(converting: boolean): void {
    this.isConverting = converting;
  }

  toggleAlwaysOnTop(): boolean {
    this.alwaysOnTop = !this.alwaysOnTop;
    this.window?.setAlwaysOnTop(this.alwaysOnTop, 'floating');
    return this.alwaysOnTop;
  }

  getAlwaysOnTop(): boolean {
    return this.alwaysOnTop;
  }

  private dragTimer: ReturnType<typeof setInterval> | null = null;

  startDragMove(): void {
    this.stopDragMove();
    if (!this.window) return;
    const startCursor = screen.getCursorScreenPoint();
    const [startX, startY] = this.window.getPosition();

    this.dragTimer = setInterval(() => {
      if (!this.window) {
        this.stopDragMove();
        return;
      }
      const cursor = screen.getCursorScreenPoint();
      const dx = cursor.x - startCursor.x;
      const dy = cursor.y - startCursor.y;
      this.window.setPosition(Math.round(startX + dx), Math.round(startY + dy));
    }, 16);
  }

  stopDragMove(): void {
    if (this.dragTimer) {
      clearInterval(this.dragTimer);
      this.dragTimer = null;
    }
  }

  moveBy(dx: number, dy: number): void {
    if (!this.window) return;
    const [x, y] = this.window.getPosition();
    this.window.setPosition(Math.round(x + dx), Math.round(y + dy));
  }

  setSize(newWidth: number, newHeight: number): void {
    if (!this.window) return;
    const bounds = this.window.getBounds();
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    const { workArea } = screen.getPrimaryDisplay();

    let x = Math.round(centerX - newWidth / 2);
    let y = Math.round(centerY - newHeight / 2);
    x = Math.max(workArea.x + 8, Math.min(x, workArea.x + workArea.width - newWidth - 8));
    y = Math.max(workArea.y + 8, Math.min(y, workArea.y + workArea.height - newHeight - 8));

    this.window.setBounds({ x, y, width: newWidth, height: newHeight }, true);
  }

  minimize(): void {
    this.window?.minimize();
  }

  close(): void {
    this.window?.close();
  }
}
