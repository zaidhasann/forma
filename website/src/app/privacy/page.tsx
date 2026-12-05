import Link from 'next/link';
import { Zap } from 'lucide-react';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 px-6 py-16">
      <div className="max-w-2xl mx-auto">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-100 mb-8">
          <Zap className="w-4 h-4 text-sky-400" fill="currentColor" />
          Back to Forma
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
        <p className="mt-4 text-sm text-zinc-400 leading-relaxed">
          Forma processes all file conversions locally on your Windows device. Your files are never uploaded to external servers, and no account is required.
        </p>
        <ul className="mt-6 space-y-3 text-sm text-zinc-300 list-disc pl-5">
          <li>No file contents or filenames are transmitted over the network.</li>
          <li>Original files are never modified, overwritten, or deleted.</li>
          <li>Optional app update checks only query release metadata when internet access is available.</li>
        </ul>
      </div>
    </div>
  );
}
