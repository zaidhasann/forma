# Forma — QA & Conversion Verification Report

**Date:** 2026-12-04  
**Build Status:** `npm run typecheck` (0 errors) · `npm run build` (passed)

## 1. Root Cause & Fixes

1. **`Path2D` Mismatch in PDF Rendering**:
   - **Cause:** `pdfjs-dist/legacy/build/pdf.mjs` evaluated `globalThis.Path2D` at module load time before `@napi-rs/canvas` was loaded, causing `CanvasRenderingContext2D.stroke()` to reject `Path2D` instances from a different implementation.
   - **Fix:** `loadPdfJs()` in `src/main/services/pdf/pdfService.ts` now imports `@napi-rs/canvas` and binds `globalThis.Path2D = canvasMod.Path2D` before importing `pdfjs-dist`, ensuring `Path2D` instances originate from `@napi-rs/canvas`.

2. **Per-Capability Engine Availability**:
   - **Cause:** `conversionRegistry.ts` previously mapped all PDF outputs to `libreoffice`, hiding PDF conversions when LibreOffice was not installed.
   - **Fix:** Split engine checks into `pdfRender`, `pdfText`, `pdfDocx`, `pdfCreate`, `sharp`, `document`, `ffmpeg`, and `libreoffice`. Each input→output pair is checked individually.

## 2. Functional Test Results

Tested on a 2-page PDF containing text and vector graphics (`sample.pdf`), plus a corrupted PDF (`corrupt.pdf`):

| Conversion | Status | Output / Verification |
|---|---|---|
| `PDF → JPG` (2 pages) | **PASS** | `sample_page_1.jpg`, `sample_page_2.jpg` |
| `PDF → PNG` (2 pages) | **PASS** | `sample_page_1.png`, `sample_page_2.png` |
| `PDF → TXT` (2 pages) | **PASS** | `52` bytes extracted |
| `PDF → DOCX` (2 pages) | **PASS** | `9,474` bytes; scanned-PDFs without selectable text are rejected with OCR notice |
| `DOCX → HTML` | **PASS** | `153` bytes |
| `PNG → PDF` | **PASS** | `9,667` bytes |
| `JPG → WEBP` | **PASS** | `4,298` bytes |
| Corrupted PDF | **PASS** | Rejected cleanly with error |
| Original File Integrity | **PASS** | Original files never modified or overwritten |

## 3. Environment-Dependent / Unsupported Conversions

- **LibreOffice (`libreoffice: false` on this machine)**: `DOCX → PDF`, `DOCX → RTF`, `DOCX → ODT`, `XLSX → PDF`, `PPTX → PDF` require LibreOffice (`soffice.exe` or `LIBREOFFICE_PATH`). They are automatically hidden in the UI when LibreOffice is not installed and enabled when present.
