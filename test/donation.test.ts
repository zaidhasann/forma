// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import jsQR from 'jsqr';
import QRCode from '../website/node_modules/qrcode';
import { buildUpiUrl } from '../website/src/lib/upi';

describe('UPI donation URL builder & QR round-trip', () => {
  it('builds upi:// URL without &am when amount is empty or invalid', () => {
    const base = buildUpiUrl('test@bank', 'Zaid Hasan');
    expect(base).toBe('upi://pay?pa=test%40bank&pn=Zaid%20Hasan&cu=INR&tn=Forma%20support');
    expect(base).not.toContain('&am=');

    expect(buildUpiUrl('test@bank', 'Zaid Hasan', 0)).not.toContain('&am=');
    expect(buildUpiUrl('test@bank', 'Zaid Hasan', 100001)).not.toContain('&am=');
    expect(buildUpiUrl('test@bank', 'Zaid Hasan', 12.5)).not.toContain('&am=');
  });

  it('includes &am for valid integer amounts 1..100000', () => {
    const url = buildUpiUrl('test@bank', 'Zaid Hasan', 100);
    expect(url).toBe('upi://pay?pa=test%40bank&pn=Zaid%20Hasan&cu=INR&tn=Forma%20support&am=100');
  });

  it('decodes generated QR with jsQR to exact upi:// URL', async () => {
    const expected = buildUpiUrl('test@bank', 'Zaid Hasan', 200);
    const pngBuf = await QRCode.toBuffer(expected, {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: 240,
    });
    const { data, info } = await sharp(pngBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height);
    expect(decoded?.data).toBe(expected);
  });
});

describe('No-nagging static scans', () => {
  it('website/src has no modal/popup/dialog/exit-intent donation UI', () => {
    const contrib = fs.readFileSync(
      path.resolve('website/src/components/ContributionSection.tsx'),
      'utf8'
    );
    expect(contrib.toLowerCase()).not.toContain('modal');
    expect(contrib.toLowerCase()).not.toContain('popup');
    expect(contrib.toLowerCase()).not.toContain('dialog');
    expect(contrib.toLowerCase()).not.toContain('exit');
  });

  it('src/renderer has no donation/support/tip UI strings', () => {
    const appTsx = fs.readFileSync(path.resolve('src/renderer/App.tsx'), 'utf8').toLowerCase();
    expect(appTsx).not.toMatch(/\b(donate|donation|support|tip)\b/);
  });
});
