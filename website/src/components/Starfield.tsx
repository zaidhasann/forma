export function Starfield() {
  const stars = [
    { top: '6%', left: '12%', size: 4, blur: 'blur-[1.5px]', opacity: 0.45 },
    { top: '11%', left: '28%', size: 3, blur: 'blur-[1px]', opacity: 0.35 },
    { top: '8%', left: '46%', size: 5, blur: 'blur-[2px]', opacity: 0.4 },
    { top: '16%', left: '67%', size: 3, blur: 'blur-[1px]', opacity: 0.3 },
    { top: '7%', left: '84%', size: 4, blur: 'blur-[1.5px]', opacity: 0.5 },
    { top: '24%', left: '8%', size: 3, blur: 'blur-[1.5px]', opacity: 0.35 },
    { top: '29%', left: '37%', size: 4, blur: 'blur-[2px]', opacity: 0.28 },
    { top: '23%', left: '56%', size: 5, blur: 'blur-[2px]', opacity: 0.4 },
    { top: '28%', left: '89%', size: 3, blur: 'blur-[1px]', opacity: 0.35 },
    { top: '41%', left: '18%', size: 4, blur: 'blur-[1.5px]', opacity: 0.38 },
    { top: '44%', left: '48%', size: 5, blur: 'blur-[2px]', opacity: 0.34 },
    { top: '47%', left: '78%', size: 3, blur: 'blur-[1.5px]', opacity: 0.3 },
    { top: '55%', left: '9%', size: 4, blur: 'blur-[2px]', opacity: 0.38 },
    { top: '58%', left: '39%', size: 3, blur: 'blur-[1px]', opacity: 0.3 },
    { top: '56%', left: '91%', size: 5, blur: 'blur-[2px]', opacity: 0.42 },
    { top: '66%', left: '24%', size: 4, blur: 'blur-[1.5px]', opacity: 0.35 },
    { top: '69%', left: '64%', size: 3, blur: 'blur-[1px]', opacity: 0.3 },
    { top: '74%', left: '85%', size: 4, blur: 'blur-[1.5px]', opacity: 0.36 },
    { top: '81%', left: '14%', size: 5, blur: 'blur-[2px]', opacity: 0.38 },
    { top: '83%', left: '49%', size: 4, blur: 'blur-[1.5px]', opacity: 0.34 },
    { top: '88%', left: '75%', size: 3, blur: 'blur-[1.5px]', opacity: 0.35 },
    { top: '93%', left: '32%', size: 4, blur: 'blur-[2px]', opacity: 0.32 },
    { top: '94%', left: '61%', size: 3, blur: 'blur-[1px]', opacity: 0.3 },
    { top: '95%', left: '88%', size: 4, blur: 'blur-[1.5px]', opacity: 0.35 },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.08),transparent_55%)]" />
      {stars.map((s, i) => (
        <span
          key={i}
          style={{
            top: s.top,
            left: s.left,
            width: `${s.size}px`,
            height: `${s.size}px`,
            opacity: Math.min(0.85, s.opacity + 0.18),
          }}
          className={`absolute rounded-full bg-white ${s.blur} shadow-[0_0_18px_4px_rgba(255,255,255,0.65)]`}
        />
      ))}
    </div>
  );
}
