import type { FormaAPI } from '../preload/preload';

declare module '*.css';

declare global {
  interface Window {
    forma: FormaAPI;
  }
}
