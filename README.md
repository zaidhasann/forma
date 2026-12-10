# Forma

**A little utility. A lot less friction.**

Forma is a lightweight, offline-capable Windows desktop file conversion widget (**Forma Orbit**) paired with a separate official Next.js website.

## Project Structure

- `src/` — Electron desktop application (Main, Preload, React + Tailwind **Forma Orbit** UI, modular conversion engines)
- `scripts/` — Python `pdf_to_docx.py` (PyMuPDF + `python-docx` positional PDF-to-DOCX engine)
- `website/` — Separate Next.js + TypeScript + Tailwind CSS official product website

## Desktop Development & Packaging

```bash
# Run desktop app in development
npm run dev

# Typecheck & build desktop app
npm run typecheck
npm run build

# Package Windows NSIS installer (outputs to release/)
npm run package
```

## Website Development & Configuration

```bash
cd website
npm install
npm run dev
npm run build
```

Configure distribution & optional contributions via environment variables in `website/.env.local`:

```env
NEXT_PUBLIC_APP_VERSION=1.0.0
NEXT_PUBLIC_GITHUB_URL=https://github.com/YOUR_ORG/forma
NEXT_PUBLIC_DOWNLOAD_URL=https://github.com/YOUR_ORG/forma/releases/latest/download/Forma-Setup.exe
NEXT_PUBLIC_RAZORPAY_KEY_ID=
NEXT_PUBLIC_KOFI_USERNAME=
```

## License

Forma is licensed under **AGPL-3.0-or-later** (see [LICENSE](LICENSE)).

Bundled components include `mupdf` (`AGPL-3.0-or-later`), `ffmpeg-static` (`GPL-3.0-or-later`, executed as a separate process), `sharp` / `libvips` (`Apache-2.0 AND LGPL-3.0-or-later`), and `Prompt` / `Noto Sans` fonts (`OFL-1.1`). See [docs/THIRD_PARTY_LICENSES.md](docs/THIRD_PARTY_LICENSES.md) for full notices and [docs/SOURCES.md](docs/SOURCES.md) for source/rebuild details (each release's source is tagged on GitHub).

## Support

Support is completely optional. Every feature in Forma stays free and offline; optional contributions are available on the website's `#support` section.


