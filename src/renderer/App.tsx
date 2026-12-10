// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  FileAudio,
  FileImage,
  FileText,
  FileVideo,
  FolderOpen,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  ConversionResult,
  DetectedFile,
  FileCategory,
  FormatOption,
  SupportedFormat,
  WidgetState,
} from '@shared/types/conversion';

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function CategoryIcon({ category, className = 'w-5 h-5 text-sky-400' }: { category: FileCategory; className?: string }) {
  switch (category) {
    case 'image':
      return <FileImage className={className} />;
    case 'audio':
      return <FileAudio className={className} />;
    case 'video':
      return <FileVideo className={className} />;
    default:
      return <FileText className={className} />;
  }
}

export default function App() {
  const [state, setState] = useState<WidgetState>('idle');
  const [hovered, setHovered] = useState(false);
  const [detectedFile, setDetectedFile] = useState<DetectedFile | null>(null);
  const [formats, setFormats] = useState<FormatOption[]>([]);
  const [selectedFormat, setSelectedFormat] = useState<SupportedFormat | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [result, setResult] = useState<ConversionResult | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const activeJobIdRef = React.useRef<string | null>(null);
  const dragDepthRef = React.useRef(0);

  useEffect(() => {
    const isOrb = state === 'idle' || state === 'dragging';
    window.forma.setWindowSize(isOrb ? 128 : 368, isOrb ? 108 : 368).catch(() => {});
  }, [state]);

  useEffect(() => {
    const unsubscribe = window.forma.onConversionProgress((p) => {
      setProgress(p.percent);
      setStatusText(p.status);
    });
    return unsubscribe;
  }, []);

  const processFilePath = useCallback(async (filePath: string) => {
    try {
      const info = await window.forma.detectFile(filePath);
      if (!info.supported || !info.detectedFormat) {
        setErrorMsg(`Unsupported: .${info.extension || 'unknown'}`);
        setState('error');
        return;
      }

      const compatible = await window.forma.getCompatibleFormats(info.detectedFormat);
      if (compatible.length === 0) {
        setErrorMsg(`No engine for ${info.detectedFormat.toUpperCase()}`);
        setState('error');
        return;
      }

      setDetectedFile(info);
      setFormats(compatible);
      setPageIndex(0);
      setSelectedFormat(null);
      setResult(null);
      setErrorMsg('');
      setState('detected');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to inspect file.');
      setState('error');
    }
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      dragDepthRef.current = 0;
      if (state === 'converting') return;

      const file = e.dataTransfer.files?.[0];
      if (!file) {
        setState(detectedFile ? 'detected' : 'idle');
        return;
      }

      const filePath = window.forma.getPathForFile(file);
      if (!filePath) {
        setErrorMsg('Could not resolve file path.');
        setState('error');
        return;
      }

      await processFilePath(filePath);
    },
    [state, detectedFile, processFilePath]
  );

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (state === 'idle') {
      setState('dragging');
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0 && state === 'dragging') {
      setState(detectedFile ? 'detected' : 'idle');
    }
  };

  const handleBrowse = async () => {
    const picked = await window.forma.pickFile();
    if (picked) {
      await processFilePath(picked);
    }
  };

  const handleSelectFormat = async (targetFormat: SupportedFormat) => {
    if (!detectedFile?.detectedFormat) return;
    const newJobId = `job-${Date.now()}`;
    activeJobIdRef.current = newJobId;
    setSelectedFormat(targetFormat);
    setJobId(newJobId);
    setProgress(5);
    setStatusText(`Converting…`);
    setState('converting');

    const res = await window.forma.startConversion({
      jobId: newJobId,
      inputPath: detectedFile.path,
      sourceFormat: detectedFile.detectedFormat,
      targetFormat,
    });

    if (activeJobIdRef.current !== newJobId) {
      return;
    }

    if (res.success) {
      setResult(res);
      setState('completed');
    } else {
      setErrorMsg(res.error || 'Conversion failed.');
      setState('error');
    }
  };

  const handleCancel = async () => {
    activeJobIdRef.current = null;
    if (jobId) {
      await window.forma.cancelConversion(jobId);
    }
    setState('detected');
  };

  const handleReset = () => {
    setDetectedFile(null);
    setFormats([]);
    setSelectedFormat(null);
    setResult(null);
    setErrorMsg('');
    setProgress(0);
    setState('idle');
  };

  const wasDraggingRef = React.useRef(false);

  const handleOrbMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    wasDraggingRef.current = false;
    const startX = e.screenX;
    const startY = e.screenY;

    const onMove = (ev: MouseEvent) => {
      if (!wasDraggingRef.current && (Math.abs(ev.screenX - startX) > 6 || Math.abs(ev.screenY - startY) > 6)) {
        wasDraggingRef.current = true;
        window.forma.startDragMove();
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', onUp);
      if (wasDraggingRef.current) {
        window.forma.stopDragMove();
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('blur', onUp);
  };

  const handleOrbClick = () => {
    if (wasDraggingRef.current) {
      wasDraggingRef.current = false;
      return;
    }
    handleBrowse();
  };

  const isOrb = state === 'idle' || state === 'dragging';

  // Circular SVG progress ring math
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <div
      onDrop={handleDrop}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className="w-full h-full flex items-center justify-center bg-transparent select-none overflow-hidden"
    >
      {isOrb ? (
        <div
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onMouseDown={handleOrbMouseDown}
          onClick={handleOrbClick}
          title="Click to browse · Hold & drag to move"
          className="relative flex flex-col items-center justify-end h-full pb-3 no-drag cursor-pointer"
        >
          {/* Hover Tooltip */}
          {hovered && state === 'idle' && (
            <div className="pointer-events-none mb-2 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-zinc-900/95 border border-white/10 text-[10px] font-medium text-sky-300 shadow-md">
              Drop to convert
            </div>
          )}

          {/* Circular Floating Orb (58x58) with glassy NE/SW fade rim */}
          <div
            className={`p-[1.5px] rounded-full transition-all duration-300 ${
              state === 'dragging'
                ? 'scale-115 bg-gradient-to-tr from-sky-200 via-zinc-800/85 to-white shadow-[0_0_24px_rgba(56,189,248,0.65)]'
                : hovered
                  ? 'scale-105 bg-gradient-to-tr from-white/75 via-zinc-800/85 to-white/75 shadow-[0_0_18px_rgba(56,189,248,0.35)]'
                  : 'bg-gradient-to-tr from-white/55 via-zinc-800/85 to-white/55 shadow-[0_4px_16px_rgba(0,0,0,0.7)]'
            }`}
          >
            <div className="w-[56px] h-[56px] rounded-full bg-black/85 backdrop-blur-2xl ring-1 ring-inset ring-white/10 flex items-center justify-center">
              <span
                style={{ fontFamily: "'Prompt', sans-serif" }}
                className={`text-[21px] font-medium tracking-[0.06em] translate-x-[2.5px] scale-y-110 transition-transform duration-300 ${
                  state === 'dragging'
                    ? 'text-sky-300 scale-110'
                    : 'text-sky-400'
                }`}
              >
                fo.
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* Expanded Circular Radial Interface (320x320 inside 368x368 window) */
        <div className="relative w-[320px] h-[320px] rounded-full bg-zinc-950/92 backdrop-blur-2xl border border-white/12 shadow-[0_8px_20px_rgba(0,0,0,0.45)] flex items-center justify-center">
          {/* Top-right subtle close/reset button on the ring */}
          <button
            onClick={handleReset}
            title="Return to orb"
            className="no-drag absolute top-4 right-12 p-1.5 rounded-full bg-white/5 hover:bg-white/15 text-zinc-400 hover:text-zinc-100 transition-colors z-20"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          {state === 'detected' && detectedFile && (
            <>
              {/* Center File Node */}
              <div className="w-[116px] h-[116px] rounded-full bg-white/[0.04] border border-white/10 flex flex-col items-center justify-center text-center p-2.5 z-10">
                <CategoryIcon category={detectedFile.category} className="w-5 h-5 text-sky-400 mb-1" />
                <p className="text-[11px] font-medium text-zinc-100 truncate w-full px-1" title={detectedFile.name}>
                  {detectedFile.name}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-zinc-400 mt-0.5">
                  <span>{formatBytes(detectedFile.size)}</span>
                  {detectedFile.signatureVerified && (
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  )}
                </div>
              </div>

              {/* Orbiting Format Pills (up to 6 per ring) */}
              {formats.slice(pageIndex * 6, pageIndex * 6 + 6).map((opt, idx, arr) => {
                const angle = (idx / arr.length) * 2 * Math.PI - Math.PI / 2;
                const orbitRadius = 112;
                const x = Math.cos(angle) * orbitRadius;
                const y = Math.sin(angle) * orbitRadius;
                return (
                  <button
                    key={opt.format}
                    onClick={() => handleSelectFormat(opt.format)}
                    style={{
                      transform: `translate(${x}px, ${y}px)`,
                    }}
                    className="no-drag absolute w-14 h-14 rounded-full bg-zinc-900/95 hover:bg-sky-500/20 border border-white/15 hover:border-sky-400 text-zinc-100 hover:text-sky-300 flex flex-col items-center justify-center transition-all duration-200 shadow-lg hover:scale-110"
                  >
                    <span className="text-[11px] font-bold tracking-wide">{opt.label}</span>
                  </button>
                );
              })}

              {formats.length > 6 && (
                <div className="no-drag absolute bottom-3 flex items-center gap-2 z-20">
                  <button
                    onClick={() => setPageIndex((p) => (p > 0 ? p - 1 : Math.ceil(formats.length / 6) - 1))}
                    className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] text-zinc-200"
                  >
                    ‹
                  </button>
                  <span className="text-[10px] text-zinc-400">
                    {pageIndex + 1}/{Math.ceil(formats.length / 6)}
                  </span>
                  <button
                    onClick={() => setPageIndex((p) => (p + 1 < Math.ceil(formats.length / 6) ? p + 1 : 0))}
                    className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] text-zinc-200"
                  >
                    ›
                  </button>
                </div>
              )}
            </>
          )}

          {state === 'converting' && (
            <div className="relative flex flex-col items-center justify-center text-center">
              <svg className="w-36 h-36 -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="5"
                  fill="none"
                />
                <circle
                  cx="72"
                  cy="72"
                  r={radius}
                  stroke="#38bdf8"
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span
                  style={{ fontFamily: "'Prompt', sans-serif" }}
                  className="text-[21px] font-medium tracking-[0.06em] translate-x-[2.5px] scale-y-110 text-sky-400 animate-pulse mb-0.5"
                >
                  fo.
                </span>
                <span className="text-xs font-semibold text-zinc-100">
                  {selectedFormat?.toUpperCase()} · {progress}%
                </span>
                <span className="text-[10px] text-zinc-400 mt-0.5 max-w-[100px] truncate">
                  {statusText}
                </span>
              </div>
              <button
                onClick={handleCancel}
                className="no-drag mt-2 px-3 py-1 rounded-full bg-white/5 hover:bg-white/15 text-[11px] text-zinc-300 transition-colors"
              >
                Cancel
              </button>
            </div>
          )}

          {state === 'completed' && result && (
            <div className="flex flex-col items-center justify-center text-center px-6">
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-2">
                <Check className="w-6 h-6" />
              </div>
              <p className="text-xs font-semibold text-zinc-100">Converted</p>
              <p className="text-[11px] text-zinc-400 mt-0.5 max-w-[180px] truncate" title={result.outputName}>
                {result.outputName}
              </p>
              <div className="flex items-center gap-2 mt-4">
                <button
                  onClick={() => result.outputPath && window.forma.openFile(result.outputPath)}
                  className="no-drag flex items-center gap-1 px-3 py-1.5 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-[11px] transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open
                </button>
                <button
                  onClick={() => result.outputPath && window.forma.showInFolder(result.outputPath)}
                  className="no-drag flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-zinc-100 font-medium text-[11px] transition-colors"
                >
                  <FolderOpen className="w-3 h-3" />
                  Folder
                </button>
              </div>
              <button
                onClick={handleReset}
                className="no-drag mt-3 text-[11px] text-zinc-400 hover:text-zinc-200 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                New file
              </button>
            </div>
          )}

          {state === 'error' && (
            <div className="flex flex-col items-center justify-center text-center px-8">
              <div className="w-11 h-11 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-2">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-zinc-100">Conversion Error</p>
              <p className="text-[11px] text-zinc-400 mt-1 leading-snug">{errorMsg}</p>
              <button
                onClick={handleReset}
                className="no-drag mt-4 px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-[11px] font-medium text-zinc-100 transition-colors"
              >
                Try Again
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
