// SPDX-License-Identifier: AGPL-3.0-or-later
export interface GitHubAsset {
  name: string;
  size: number;
  browser_download_url: string;
  download_count?: number;
}

export interface GitHubReleasePayload {
  tag_name?: string;
  published_at?: string;
  html_url?: string;
  assets?: GitHubAsset[];
}

export interface ParsedRelease {
  version: string;
  publishedDate: string;
  sizeMb: string;
  downloadUrl: string;
  fileName: string;
  releaseUrl: string;
  sha256: string | null;
  downloadCount: number;
}

export function parseRelease(
  payload: GitHubReleasePayload | null | undefined,
  sha256Text?: string | null
): ParsedRelease | null {
  if (!payload || !payload.tag_name || !Array.isArray(payload.assets)) {
    return null;
  }
  const exe = payload.assets.find((a) => a.name.toLowerCase().endsWith('.exe'));
  if (!exe || !exe.browser_download_url) {
    return null;
  }

  let sha256: string | null = null;
  if (sha256Text) {
    const match = sha256Text.trim().match(/^[a-fA-F0-9]{64}/);
    if (match) sha256 = match[0].toLowerCase();
  }

  return {
    version: payload.tag_name.replace(/^v/, ''),
    publishedDate: payload.published_at ? payload.published_at.slice(0, 10) : '',
    sizeMb: `${(exe.size / (1024 * 1024)).toFixed(1)} MB`,
    downloadUrl: exe.browser_download_url,
    fileName: exe.name,
    releaseUrl: payload.html_url || '',
    sha256,
    downloadCount: typeof exe.download_count === 'number' ? exe.download_count : 0,
  };
}

export async function fetchLatestRelease(): Promise<ParsedRelease | null> {
  const owner = process.env.NEXT_PUBLIC_GITHUB_OWNER || '';
  const repo = process.env.NEXT_PUBLIC_GITHUB_REPO || '';
  if (!owner || !repo) return null;

  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  try {
    const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases/latest`, {
      headers,
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as GitHubReleasePayload;
    const shaAsset = data.assets?.find((a) => a.name.toLowerCase().endsWith('.sha256'));
    let shaText: string | null = null;
    if (shaAsset?.browser_download_url) {
      const shaRes = await fetch(shaAsset.browser_download_url, { next: { revalidate: 3600 } });
      if (shaRes.ok) shaText = await shaRes.text();
    }
    return parseRelease(data, shaText);
  } catch {
    return null;
  }
}
