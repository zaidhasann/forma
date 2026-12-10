// SPDX-License-Identifier: AGPL-3.0-or-later
import Link from 'next/link';
import { FormaOrbLogo } from '@/components/FormaOrbLogo';
import { ContributionSection } from '@/components/ContributionSection';

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-[#060709] text-zinc-100 px-6 py-12">
      <div className="max-w-2xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-sm text-zinc-400 hover:text-zinc-100 mb-4"
        >
          <FormaOrbLogo size="sm" />
          Back to Forma
        </Link>
        <ContributionSection />
      </div>
    </div>
  );
}
