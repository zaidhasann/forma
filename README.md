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
