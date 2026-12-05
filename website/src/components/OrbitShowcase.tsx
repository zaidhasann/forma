'use client';

import { useState } from 'react';
import { Check, ExternalLink, FileText, FolderOpen } from 'lucide-react';
import { FormaOrbLogo } from './FormaOrbLogo';

const ORBIT_FORMATS = ['DOCX', 'JPG', 'PNG', 'TXT', 'HTML', 'WEBP'];

export function OrbitShowcase() {
  const [activeState, setActiveState] = useState<'idle' | 'radial' | 'done'>('radial');

  return (
    <div className="w-full max-w-4xl mx-auto">
      <div className="flex justify-center gap-2 mb-8">
        {[
          { id: 'idle', label: '1. Idle Orb' },
          { id: 'radial', label: '2. Radial Orbit' },
          { id: 'done', label: '3. Completed' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveState(tab.id as 'idle' | 'radial' | 'done')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
              activeState === tab.id
                ? 'bg-sky-500/20 text-sky-300 border border-sky-400/50'
                : 'bg-white/5 text-zinc-400 border border-white/10 hover:text-zinc-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="p-[1px] rounded-3xl bg-gradient-to-tr from-white/25 via-zinc-800/60 to-white/25">
        <div className="relative h-[360px] rounded-3xl bg-[#07090d]/85 backdrop-blur-2xl ring-1 ring-inset ring-white/[0.06] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.08),transparent_65%)]" />

        {activeState === 'idle' && (
          <div className="relative flex flex-col items-center">
            <div className="mb-3 px-2.5 py-0.5 rounded-full bg-black/80 border border-white/15 text-[11px] text-sky-300 backdrop-blur-md">
              Drop to convert
            </div>
            <FormaOrbLogo size="lg" />
          </div>
        )}

        {activeState === 'radial' && (
          <div className="relative w-[300px] h-[300px] rounded-full bg-zinc-950/90 border border-white/12 shadow-2xl flex items-center justify-center">
            <div className="w-28 h-28 rounded-full bg-white/[0.04] border border-white/10 flex flex-col items-center justify-center text-center p-2">
              <FileText className="w-5 h-5 text-sky-400 mb-1" />
              <span className="text-[11px] font-medium text-zinc-100">Resume.pdf</span>
              <span className="text-[10px] text-zinc-400">248 KB</span>
            </div>
            {ORBIT_FORMATS.map((fmt, idx) => {
              const angle = (idx / ORBIT_FORMATS.length) * 2 * Math.PI - Math.PI / 2;
              const r = 104;
              const x = Math.cos(angle) * r;
              const y = Math.sin(angle) * r;
              return (
                <div
                  key={fmt}
                  style={{ transform: `translate(${x}px, ${y}px)` }}
                  className="absolute w-13 h-13 rounded-full bg-zinc-900 border border-white/15 hover:border-sky-400 text-zinc-100 flex items-center justify-center text-[11px] font-bold shadow-lg transition-colors"
                >
                  {fmt}
                </div>
              );
            })}
          </div>
        )}

        {activeState === 'done' && (
          <div className="w-[300px] h-[300px] rounded-full bg-zinc-950/90 border border-white/12 shadow-2xl flex flex-col items-center justify-center text-center p-6">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-2">
              <Check className="w-6 h-6" />
            </div>
            <p className="text-xs font-semibold text-zinc-100">Converted</p>
            <p className="text-[11px] text-zinc-400 mt-0.5">Resume_converted.docx</p>
            <div className="flex items-center gap-2 mt-4">
              <span className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-sky-500 text-zinc-950 font-semibold text-[11px]">
                <ExternalLink className="w-3 h-3" /> Open
              </span>
              <span className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 text-zinc-100 text-[11px]">
                <FolderOpen className="w-3 h-3" /> Folder
              </span>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
