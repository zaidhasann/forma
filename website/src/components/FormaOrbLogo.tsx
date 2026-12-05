import { Prompt } from 'next/font/google';

const promptFont = Prompt({
  subsets: ['latin'],
  weight: ['500'],
  display: 'swap',
});

export function FormaOrbLogo({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const outer = size === 'lg' ? 'w-16 h-16 p-[1.5px]' : 'w-8 h-8 p-[1px]';
  const text =
    size === 'lg'
      ? 'text-[21px] tracking-[0.06em] translate-x-[2px] scale-y-110'
      : 'text-[11px] tracking-[0.06em] translate-x-[1px] scale-y-110';

  return (
    <div
      className={`${outer} rounded-full bg-gradient-to-tr from-white/55 via-zinc-800/85 to-white/55 shadow-[0_4px_16px_rgba(0,0,0,0.7)] inline-flex items-center justify-center shrink-0`}
    >
      <div className="w-full h-full rounded-full bg-black/85 backdrop-blur-2xl ring-1 ring-inset ring-white/10 flex items-center justify-center">
        <span
          className={`${promptFont.className} ${text} font-medium text-sky-400 leading-none select-none`}
        >
          fo.
        </span>
      </div>
    </div>
  );
}
