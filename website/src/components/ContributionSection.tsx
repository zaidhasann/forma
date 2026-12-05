'use client';

import { Heart } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/config';

export function ContributionSection() {
  const razorpayUrl = process.env.NEXT_PUBLIC_RAZORPAY_PAGE_URL || '';
  const kofiUrl = SITE_CONFIG.kofiUsername
    ? `https://ko-fi.com/${SITE_CONFIG.kofiUsername}`
    : '';

  if (!razorpayUrl && !kofiUrl) {
    return null;
  }

  return (
    <section id="support" className="relative z-10 py-20 px-6 border-t border-white/[0.06]">
      <div className="max-w-2xl mx-auto text-center">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/10 border border-sky-400/20 text-sky-300 text-xs font-medium mb-4">
          <Heart className="w-3.5 h-3.5" /> Optional Support
        </div>
        <h2 className="text-3xl font-semibold tracking-tight text-zinc-100">
          Enjoy using Forma?
        </h2>
        <p className="text-zinc-400 mt-3 text-sm leading-relaxed">
          Forma is free to use. If it makes your workflow a little easier, you can choose any amount on the provider page.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {razorpayUrl && (
            <a
              href={razorpayUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-2.5 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm transition-colors"
            >
              Support via Razorpay
            </a>
          )}
          {kofiUrl && (
            <a
              href={kofiUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-2.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-100 font-medium text-sm transition-colors"
            >
              Support on Ko-fi
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
