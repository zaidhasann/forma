import Link from 'next/link';
import { Download, Github } from 'lucide-react';
import { OrbitShowcase } from '@/components/OrbitShowcase';
import { ContributionSection } from '@/components/ContributionSection';
import { FormaOrbLogo } from '@/components/FormaOrbLogo';
import { Starfield } from '@/components/Starfield';
import { SITE_CONFIG } from '@/lib/config';
import { fetchLatestRelease } from '@/lib/github';
import toolsData from '@/generated/tools.json';

const FORMAT_SPEC = toolsData.categories.map((c) => ({
  category: c.category.toUpperCase(),
  count: c.count,
  formats: c.outputs.join(' · '),
}));

export default async function HomePage() {
  const release = await fetchLatestRelease();
  const hasGithub = Boolean(SITE_CONFIG.githubRepoUrl);

  return (
    <div className="relative min-h-screen flex flex-col bg-[#060709] text-zinc-100">
      <Starfield />

      {/* Navbar */}
      <nav className="sticky top-0 z-50 backdrop-blur-2xl bg-[#060709]/70 border-b border-white/[0.08]">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <FormaOrbLogo size="sm" />
            <span className="font-semibold tracking-tight text-zinc-100">Forma</span>
          </Link>

          <div className="hidden md:flex items-center gap-7 text-xs font-mono tracking-wider uppercase text-zinc-400">
            <a href="#showcase" className="hover:text-zinc-100 transition-colors">
              Orbit
            </a>
            <a href="#how-it-works" className="hover:text-zinc-100 transition-colors">
              Spec
            </a>
            {hasGithub ? (
              <a
                href={SITE_CONFIG.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-zinc-100 transition-colors"
              >
                GitHub
              </a>
            ) : (
              <a href="#download" className="hover:text-zinc-100 transition-colors">
                GitHub
              </a>
            )}
            <a
              href="#download"
              className="px-4 py-1.5 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold transition-colors"
            >
              Download
            </a>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative z-10 pt-24 pb-14 px-6 text-center">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight text-zinc-100 leading-[1.08]">
            Files change formats.
            <br />
            <span className="text-sky-400">Not your workflow.</span>
          </h1>
          <p className="mt-6 text-base sm:text-lg text-zinc-400 max-w-xl mx-auto leading-relaxed">
            A tiny desktop utility that converts your files in seconds. No browser tabs. No uploads. Just drag, drop and convert.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="#download"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              Download for Windows
            </a>
            {hasGithub && (
              <a
                href={SITE_CONFIG.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 text-zinc-200 font-medium text-sm transition-colors"
              >
                <Github className="w-4 h-4" />
                View on GitHub
              </a>
            )}
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-6 text-[11px] font-mono uppercase tracking-widest text-zinc-500">
            <span>Free to use</span>
            <span>/</span>
            <span>Local processing</span>
            <span>/</span>
            <span>Offline capable</span>
          </div>
        </div>
      </section>

      {/* Product Showcase */}
      <section id="showcase" className="relative z-10 py-14 px-6">
        <OrbitShowcase />
      </section>

      {/* Hardware Rail: DROP / CHOOSE / DONE */}
      <section id="how-it-works" className="relative z-10 py-20 px-6">
        <div className="max-w-4xl mx-auto p-[1px] rounded-2xl bg-gradient-to-tr from-white/20 via-zinc-800/60 to-white/20">
          <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-white/[0.08] rounded-2xl bg-[#07090d]/85 backdrop-blur-2xl">
            {[
              { num: '01', step: 'DROP', desc: 'Drag any file onto the floating orb.' },
              { num: '02', step: 'CHOOSE', desc: 'Pick an output format from the radial ring.' },
              { num: '03', step: 'DONE', desc: 'Converted copy saved beside the original.' },
            ].map((item) => (
              <div key={item.step} className="p-6 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs tracking-widest text-sky-400">
                    {item.step}
                  </span>
                  <span className="font-mono text-xs text-zinc-600">{item.num}</span>
                </div>
                <p className="mt-4 text-sm text-zinc-300 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Editorial Format Spec Table */}
      <section className="relative z-10 py-16 px-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-baseline justify-between mb-6">
            <h2 className="text-xs font-mono uppercase tracking-widest text-zinc-400">
              Format Matrix
            </h2>
            <span className="text-xs font-mono text-zinc-600">
              {toolsData.totalTestedTools} VERIFIED OFFLINE TOOLS
            </span>
          </div>
          <div className="border-t border-white/[0.08]">
            {FORMAT_SPEC.map((row) => (
              <div
                key={row.category}
                className="py-4 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <span className="font-mono text-xs tracking-widest text-sky-400">
                  {row.category}
                </span>
                <span className="font-mono text-xs sm:text-sm text-zinc-300 tracking-wide">
                  {row.formats}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy Statement */}
      <section className="relative z-10 py-20 px-6">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row md:items-end justify-between gap-8 border-t border-white/[0.08] pt-14">
          <div className="max-w-lg">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-100">
              Your files never need to leave your device.
            </h2>
            <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
              Sharp, FFmpeg, pdfjs-dist, and pdf-lib run directly on your Windows machine. All supported conversions work completely offline.
            </p>
          </div>
          <div className="flex flex-col gap-2 font-mono text-xs text-zinc-400 shrink-0">
            <span>[✓] ZERO CLOUD UPLOADS</span>
            <span>[✓] OFFLINE CAPABLE</span>
            <span>[✓] ORIGINAL FILE PROTECTED</span>
          </div>
        </div>
      </section>

      {/* Download Section */}
      <section id="download" className="relative z-10 py-16 px-6">
        <div className="max-w-4xl mx-auto p-[1px] rounded-3xl bg-gradient-to-tr from-white/25 via-zinc-800/60 to-white/25">
          <div className="p-8 sm:p-10 rounded-3xl bg-[#07090d]/85 backdrop-blur-2xl ring-1 ring-inset ring-white/[0.06]">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold text-zinc-100">
                  Download Forma for Windows
                </h2>
                <p className="font-mono text-xs text-zinc-400 mt-1.5">
                  Windows 10 / 11, 64-bit · NSIS Installer
                  {release ? ` · v${release.version} · ${release.sizeMb} · ${release.publishedDate}` : ''}
                </p>
              </div>

              <div className="hidden md:flex flex-col items-end gap-1.5 shrink-0">
                {release ? (
                  <>
                    <a
                      href={release.downloadUrl}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-sky-500 hover:bg-sky-400 text-zinc-950 font-semibold text-sm transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      Download {release.fileName}
                    </a>
                    {release.downloadCount > 0 && (
                      <span className="text-[11px] font-mono text-zinc-400">
                        Downloaded {release.downloadCount} {release.downloadCount === 1 ? 'time' : 'times'}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="inline-flex items-center px-5 py-2.5 rounded-full bg-white/[0.05] border border-white/10 text-xs font-medium text-zinc-300">
                    Coming soon
                  </span>
                )}
              </div>

              <p className="md:hidden text-xs text-zinc-400 text-center">
                Forma is currently a Windows desktop application. Visit on your Windows PC to download.
              </p>
            </div>

            {release && (
              <div className="mt-6 pt-5 border-t border-white/[0.08] text-xs text-zinc-400 space-y-2">
                {release.sha256 && (
                  <p className="font-mono break-all">
                    SHA-256: <span className="text-zinc-200">{release.sha256}</span>
                  </p>
                )}
                <p>
                  The installer is not code-signed yet, so Windows SmartScreen may show a warning. Choose More info, then Run anyway. You can verify the download with the SHA-256 above.
                </p>
                <p className="font-mono text-[11px] text-zinc-500">
                  How to verify: <code className="text-zinc-300">certutil -hashfile {release.fileName} SHA256</code>
                  {release.releaseUrl && (
                    <>
                      {' · '}
                      <a href={release.releaseUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">
                        Release notes
                      </a>
                    </>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <ContributionSection />

      {/* Footer */}
      <footer className="relative z-10 py-10 px-6 border-t border-white/[0.06] text-xs text-zinc-500">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <FormaOrbLogo size="sm" />
            <span className="font-medium text-zinc-300">Forma</span>
            <span>· A little utility. A lot less friction.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-mono text-[11px]">
            <a href="#showcase" className="hover:text-zinc-300">Orbit</a>
            <a href="#download" className="hover:text-zinc-300">Download</a>
            <Link href="/privacy" className="hover:text-zinc-300">Privacy</Link>
            <Link href="/licenses" className="hover:text-zinc-300">Licenses</Link>
            {(SITE_CONFIG.upiId || SITE_CONFIG.kofiUsername) && (
              <a href="#support" className="hover:text-zinc-300">Support</a>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
