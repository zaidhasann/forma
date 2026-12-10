// SPDX-License-Identifier: AGPL-3.0-or-later
import Link from 'next/link';
import { FormaOrbLogo } from '@/components/FormaOrbLogo';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#060709] text-zinc-100 px-6 py-16">
      <div className="max-w-2xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-2.5 text-sm text-zinc-400 hover:text-zinc-100 mb-8">
          <FormaOrbLogo size="sm" />
          Back to Forma
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="mt-4 text-sm text-zinc-400 leading-relaxed">
          Forma processes all file conversions locally on your Windows device. Your files are never uploaded to external servers, and no account is required.
        </p>
        <ul className="mt-6 space-y-3 text-sm text-zinc-300 list-disc pl-5">
          <li>No file contents or filenames are transmitted over the network.</li>
          <li>Original files are never modified, overwritten, or deleted.</li>
          <li>All supported conversions run 100% offline on your device.</li>
        </ul>

        <h2 className="text-xl font-semibold tracking-tight mt-10">Support and donations</h2>
        <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
          Donations are completely optional. Payments go directly to the maintainer through UPI (or Ko-fi if shown). Forma does not collect, store, or see payment details and does not track who donates. Supporting Forma gives no extra features.
        </p>
      </div>
    </div>
  );
}
