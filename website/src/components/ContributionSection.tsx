'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/config';

const PRESET_AMOUNTS = [50, 100, 200, 500];

export function ContributionSection() {
  const [selected, setSelected] = useState<number>(100);
  const [custom, setCustom] = useState<string>('');

  const activeAmount = custom ? Number(custom) || 0 : selected;
  const isConfigured = Boolean(SITE_CONFIG.razorpayKeyId || SITE_CONFIG.kofiUsername);

  return (
    <section id="support" className="py-24 px-6 border-t border-white/5">
      <div className="max-w-2xl mx-auto text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-400/20 text-sky-300 text-xs font-medium mb-4">
          <Heart className="w-3.5 h-3.5" /> Optional Support
        </div>
        <h2 className="text-3xl font-semibold tracking-tight text-zinc-100">
          Enjoy using Forma?
        </h2>
        <p className="text-zinc-400 mt-3 text-sm leading-relaxed">
          Forma is free to use. If it makes your workflow a little easier, consider supporting its development.
        </p>

        <div className="mt-8 p-6 rounded-2xl bg-zinc-900/60 border border-white/10">
          <div className="flex flex-wrap justify-center gap-2">
            {PRESET_AMOUNTS.map((amt) => (
              <button
                key={amt}
                onClick={() => {
                  setSelected(amt);
                  setCustom('');
                }}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                  !custom && selected === amt
                    ? 'bg-sky-500 text-zinc-950 font-semibold'
                    : 'bg-white/5 text-zinc-300 hover:bg-white/10 border border-white/10'
                }`}
              >
                ₹{amt}
              </button>
            ))}
            <input
              type="number"
              min={10}
              placeholder="Custom ₹"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              className="w-28 px-3 py-2 rounded-xl bg-zinc-950 border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="mt-6">
            {isConfigured ? (
              <a
                href={
                  SITE_CONFIG.kofiUsername
                    ? `https://ko-fi.com/${SITE_CONFIG.kofiUsername}`
                    : '#support'
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center px-6 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm transition-colors"
              >
                Contribute ₹{activeAmount}
              </a>
            ) : (
              <p className="text-xs text-zinc-500">
                Payment provider not configured yet. Set{' '}
                <code className="text-zinc-300">NEXT_PUBLIC_RAZORPAY_KEY_ID</code> or{' '}
                <code className="text-zinc-300">NEXT_PUBLIC_KOFI_USERNAME</code> to enable live contributions.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
