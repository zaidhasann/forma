# Maintainer Download Stats

- Run `node scripts/download-stats.mjs` (with `NEXT_PUBLIC_GITHUB_OWNER` and `NEXT_PUBLIC_GITHUB_REPO` set, and optional `GITHUB_TOKEN`) to list per-asset `download_count` across all GitHub Releases.
- GitHub `download_count` includes repeat downloads, automated bots/mirrors, and your own test downloads.
- Compare release `download_count` against `download_click` page-view events (if `NEXT_PUBLIC_ANALYTICS_PROVIDER` is enabled) to estimate unique user interest.
