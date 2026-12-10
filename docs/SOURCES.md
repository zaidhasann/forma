<!-- Not legal advice; review before public release. -->

# Forma — Source & Build Information

- **Repository**: `REPO_URL` (set via `NEXT_PUBLIC_GITHUB_URL` or your GitHub repository URL)
- **FFmpeg Source**: `https://ffmpeg.org/download.html` (matching the bundled `ffmpeg-static` build; see `docs/THIRD_PARTY_LICENSES.md` for `-version` and `-buildconf`)

## Rebuilding Forma from Source

```bash
npm ci
npm run typecheck
npm test
npm run manifest
npm run build
npm run package
```
