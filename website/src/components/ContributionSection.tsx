// SPDX-License-Identifier: AGPL-3.0-or-later
'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { SITE_CONFIG } from '@/lib/config';
import { buildUpiUrl } from '@/lib/upi';

const PRESET_AMOUNTS = [50, 100, 200, 500];

export function ContributionSection() {
  const upiId = SITE_CONFIG.upiId;
  const upiName = SITE_CONFIG.upiName;
  const kofiUsername = SITE_CONFIG.kofiUsername;

  const [selectedAmount, setSelectedAmount] = useState<number | null>(null);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const activeAmount = customAmount !== '' ? customAmount : selectedAmount;
  const upiUrl = upiId ? buildUpiUrl(upiId, upiName, activeAmount) : '';

  useEffect(() => {
    if (!upiUrl) return;
    let cancelled = false;
    QRCode.toDataURL(upiUrl, {
      errorCorrectionLevel: 'M',
      margin: 4,
      width: 224,
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [upiUrl]);

  if (!upiId && !kofiUsername) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section id="support" className="relative z-10 py-20 px-6 border-t border-white/[0.06]">
      <div className="max-w-xl mx-auto text-center">
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100">
          Enjoy using Forma?
        </h2>
        <p className="text-zinc-400 mt-3 text-sm leading-relaxed">
          Forma is free to use. If it makes your workflow a little easier, consider supporting its development.
        </p>
        <p className="text-zinc-500 mt-2 text-xs leading-relaxed">
          Support is completely optional. Every feature stays free, nothing is locked, there are no subscriptions, and Forma never asks for payment inside the app.
        </p>

        {upiId && (
          <div className="mt-8 p-[1px] rounded-3xl bg-gradient-to-tr from-white/20 via-zinc-800/60 to-white/20">
            <div className="p-6 sm:p-8 rounded-3xl bg-[#07090d]/85 backdrop-blur-2xl ring-1 ring-inset ring-white/[0.06] flex flex-col items-center">
              <div className="p-4 rounded-2xl bg-white shadow-lg">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="UPI QR code to support Forma"
                    width={224}
                    height={224}
                    className="w-[224px] h-[224px] block"
                  />
                ) : (
                  <div className="w-[224px] h-[224px] bg-zinc-100 animate-pulse rounded-lg" />
                )}
              </div>

              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {PRESET_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setSelectedAmount(selectedAmount === amt && customAmount === '' ? null : amt);
                      setCustomAmount('');
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      customAmount === '' && selectedAmount === amt
                        ? 'bg-sky-500 text-zinc-950 font-semibold'
                        : 'bg-white/[0.05] text-zinc-300 hover:bg-white/10 border border-white/10'
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={100000}
                  step={1}
                  placeholder="Custom ₹"
                  value={customAmount}
                  onChange={(e) => {
                    setCustomAmount(e.target.value);
                    setSelectedAmount(null);
                  }}
                  className="w-24 px-3 py-1.5 rounded-full bg-zinc-950 border border-white/15 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="mt-5 flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.04] border border-white/10">
                <span className="font-mono text-xs text-zinc-200">{upiId}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <span className="sr-only" aria-live="polite">
                  {copied ? 'UPI ID copied to clipboard' : ''}
                </span>
              </div>

              <a
                href={upiUrl}
                className="mt-4 md:hidden inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-xs transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Pay with a UPI app
              </a>

              <p className="mt-4 text-[11px] text-zinc-500 leading-relaxed">
                Payments go directly to the maintainer through UPI. The UPI ID and name shown are public.
                {upiName ? ` Payee: ${upiName}.` : ''}
              </p>
            </div>
          </div>
        )}

        {kofiUsername && (
          <p className="mt-6 text-xs text-zinc-400">
            Outside India?{' '}
            <a
              href={`https://ko-fi.com/${kofiUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 hover:underline"
            >
              Support on Ko-fi
            </a>
          </p>
        )}
      </div>
    </section>
  );
}
