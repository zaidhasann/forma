# Releasing Forma

1. Bump version:
   ```bash
   node scripts/bump-version.mjs 0.1.0
   ```
2. Run verification locally:
   ```bash
   npm run typecheck
   npm test
   npm run manifest
   npm run license:check
   npm run build
   ```
3. Commit and tag:
   ```bash
   git add .
   git commit -m "chore: release v0.1.0"
   git tag v0.1.0
   git push origin main --tags
   ```
4. Wait for `.github/workflows/release.yml` (`verify-ubuntu` + `build-windows`) to publish `Forma-Setup-<version>.exe`, `.sha256`, and `THIRD_PARTY_LICENSES.md` to GitHub Releases.
5. Download the installer on a clean Windows 10/11 machine, verify its SHA-256 (`certutil -hashfile Forma-Setup-0.1.0.exe SHA256`), and test install/uninstall.
6. Update `NEXT_PUBLIC_GITHUB_OWNER` and `NEXT_PUBLIC_GITHUB_REPO` in Vercel and redeploy `/website`.
