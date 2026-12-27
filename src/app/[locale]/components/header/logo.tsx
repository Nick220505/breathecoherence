import { BrandMark } from '@/components/brand-mark';
import { Link } from '@/i18n/navigation';
import { COMPANY_NAME } from '@/lib/site';

export function Logo() {
  return (
    <Link
      href="/"
      aria-label={COMPANY_NAME}
      className="focus-visible:ring-ring/50 flex items-center gap-2 rounded-lg outline-none focus-visible:ring-[3px]"
    >
      <BrandMark className="text-brand h-11 w-auto" />
      <span
        aria-hidden="true"
        className="font-heading flex flex-col text-base leading-[1.05] font-medium"
      >
        {COMPANY_NAME.split(' ').map((word) => (
          <span key={word}>{word}</span>
        ))}
      </span>
    </Link>
  );
}
