import Link from 'next/link';

interface BrandLogoProps {
  inverted?: boolean;
  href?: string;
}

export function BrandLogo({ inverted = false, href = '/' }: BrandLogoProps) {
  const titleColor = inverted ? 'text-white' : 'text-carbon-900';
  const subColor = inverted ? 'text-brand-amber' : 'text-brand-amber-dark';

  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 focus:outline-none"
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${
          inverted
            ? 'bg-brand-amber text-carbon-950 shadow-sm'
            : 'bg-carbon-900 text-brand-amber shadow-sm'
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M3 19L7.5 6L12 15L16.5 6L21 19"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="5" r="1.75" fill="currentColor" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`font-display text-[17px] font-bold tracking-tight ${titleColor}`}
        >
          WagaQuote
        </span>
        <span
          className={`mt-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.16em] ${subColor}`}
        >
          Construction AI
        </span>
      </span>
    </Link>
  );
}
