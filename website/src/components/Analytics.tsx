// SPDX-License-Identifier: AGPL-3.0-or-later
'use client';

import Script from 'next/script';

const PROVIDER = process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER || '';

export function isDntEnabled(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.doNotTrack === '1';
}

export function trackDownloadClick(): void {
  if (!PROVIDER || isDntEnabled()) return;
  if (PROVIDER === 'plausible' && typeof window !== 'undefined') {
    const w = window as unknown as { plausible?: (ev: string) => void };
    w.plausible?.('download_click');
  } else if (PROVIDER === 'umami' && typeof window !== 'undefined') {
    const w = window as unknown as { umami?: { track: (ev: string) => void } };
    w.umami?.track('download_click');
  }
}

export function Analytics() {
  if (!PROVIDER || isDntEnabled()) return null;

  if (PROVIDER === 'plausible') {
    const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN || '';
    if (!domain) return null;
    return <Script defer data-domain={domain} src="https://plausible.io/js/script.js" />;
  }

  if (PROVIDER === 'umami') {
    const src = process.env.NEXT_PUBLIC_UMAMI_SRC || '';
    const websiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID || '';
    if (!src || !websiteId) return null;
    return <Script defer src={src} data-website-id={websiteId} />;
  }

  return null;
}
