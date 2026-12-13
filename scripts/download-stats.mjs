// SPDX-License-Identifier: AGPL-3.0-or-later
const owner = process.env.NEXT_PUBLIC_GITHUB_OWNER || '';
const repo = process.env.NEXT_PUBLIC_GITHUB_REPO || '';

if (!owner || !repo) {
  console.error('Set NEXT_PUBLIC_GITHUB_OWNER and NEXT_PUBLIC_GITHUB_REPO.');
  process.exit(1);
}

const headers = { Accept: 'application/vnd.github+json' };
if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/releases`, { headers });
if (!res.ok) {
  console.error(`GitHub API error: ${res.status}`);
  process.exit(1);
}

const releases = await res.json();
for (const r of releases) {
  console.log(`\n${r.tag_name} (${r.published_at?.slice(0, 10) || ''})`);
  for (const a of r.assets || []) {
    console.log(`  - ${a.name}: ${a.download_count ?? 0} downloads`);
  }
}
