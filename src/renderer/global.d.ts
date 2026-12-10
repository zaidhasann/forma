// SPDX-License-Identifier: AGPL-3.0-or-later
import type { FormaAPI } from '../preload/preload';

declare module '*.css';

declare global {
  interface Window {
    forma: FormaAPI;
  }
}
