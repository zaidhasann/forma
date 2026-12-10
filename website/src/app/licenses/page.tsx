// SPDX-License-Identifier: AGPL-3.0-or-later
import Link from 'next/link';
import { FormaOrbLogo } from '@/components/FormaOrbLogo';
import { SITE_CONFIG } from '@/lib/config';

export default function LicensesPage() {
  const repoUrl = SITE_CONFIG.githubRepoUrl;

  return (
    <div className="min-h-screen bg-[#060709] text-zinc-100 px-6 py-16">
      <div className="max-w-2xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-2.5 text-sm text-zinc-400 hover:text-zinc-100 mb-8">
          <FormaOrbLogo size="sm" />
          Back to Forma
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Licenses</h1>
        <p className="mt-4 text-sm text-zinc-400 leading-relaxed">
          Forma is licensed under <strong className="text-zinc-200">AGPL-3.0-or-later</strong>.
        </p>
        <ul className="mt-6 space-y-2.5 text-sm text-zinc-300 list-disc pl-5">
          <li>mupdf — AGPL-3.0-or-later</li>
          <li>ffmpeg-static — GPL-3.0-or-later (executed as a separate process)</li>
          <li>sharp / libvips — Apache-2.0 AND LGPL-3.0-or-later</li>
          <li>Prompt, Noto Sans, Noto Sans Devanagari — OFL-1.1</li>
        </ul>
        {repoUrl && (
          <p className="mt-6 text-sm text-zinc-400">
            Full notices:{' '}
            <a
              href={`${repoUrl}/blob/main/docs/THIRD_PARTY_LICENSES.md`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-400 hover:underline"
            >
              docs/THIRD_PARTY_LICENSES.md
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
