interface CopyrightBadgeProps {
  compact?: boolean;
  className?: string;
}

export function CopyrightBadge({ compact = false, className = '' }: CopyrightBadgeProps) {
  return (
    <div
      data-testid="copyright-credit"
      className={`pointer-events-auto inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 rounded-xl border-2 border-slate-900/15 bg-white/95 px-3 py-1 text-[10px] font-semibold leading-tight text-slate-800 shadow-sm sm:text-[11px] ${className}`}
    >
      <span>
        Copyright by <span className="font-bold text-slate-950">Adnan Jogja</span>
      </span>
      <span aria-hidden="true" className="opacity-40">
        ·
      </span>
      <a
        href="https://instagram.com/adnanjogja"
        target="_blank"
        rel="noreferrer"
        aria-label="Instagram @adnanjogja"
        className="font-bold text-[#C2410C] underline-offset-2 hover:underline"
      >
        {compact ? 'IG' : 'Instagram'}
      </a>
      <span className="font-bold text-slate-600">&</span>
      <a
        href="https://www.threads.com/@adnanjogja"
        target="_blank"
        rel="noreferrer"
        aria-label="Threads @adnanjogja"
        className="font-bold text-[#C2410C] underline-offset-2 hover:underline"
      >
        Threads
      </a>
    </div>
  );
}
