// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchLatestRelease, parseRelease } from '../website/src/lib/github';

describe('GitHub release parser & Coming soon fallback', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('picks the installer .exe asset and parses .sha256 checksum', () => {
    const parsed = parseRelease(
      {
        tag_name: 'v0.1.0',
        published_at: '2026-12-10T12:00:00Z',
        html_url: 'https://github.com/org/forma/releases/tag/v0.1.0',
        assets: [
          {
            name: 'Forma-Setup-0.1.0.exe',
            size: 104857600,
            browser_download_url: 'https://github.com/org/forma/releases/download/v0.1.0/Forma-Setup-0.1.0.exe',
            download_count: 42,
          },
        ],
      },
      'a'.repeat(64) + '  Forma-Setup-0.1.0.exe\n'
    );

    expect(parsed).not.toBeNull();
    expect(parsed?.version).toBe('0.1.0');
    expect(parsed?.sizeMb).toBe('100.0 MB');
    expect(parsed?.sha256).toBe('a'.repeat(64));
    expect(parsed?.downloadCount).toBe(42);
  });

  it('returns null on missing .exe asset or no release', () => {
    expect(parseRelease(null)).toBeNull();
    expect(parseRelease({ tag_name: 'v0.1.0', assets: [] })).toBeNull();
  });

  it('returns null on API error or unset env (triggers Coming soon)', async () => {
    vi.stubEnv('NEXT_PUBLIC_GITHUB_OWNER', '');
    vi.stubEnv('NEXT_PUBLIC_GITHUB_REPO', '');
    expect(await fetchLatestRelease()).toBeNull();

    vi.stubEnv('NEXT_PUBLIC_GITHUB_OWNER', 'org');
    vi.stubEnv('NEXT_PUBLIC_GITHUB_REPO', 'forma');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    expect(await fetchLatestRelease()).toBeNull();
  });
});
