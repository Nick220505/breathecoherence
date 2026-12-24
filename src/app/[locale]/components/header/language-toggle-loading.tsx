import { Globe } from 'lucide-react';

export function LanguageToggleLoading() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-9 w-9 items-center justify-center"
    >
      <Globe className="h-[1.2rem] w-[1.2rem]" />
    </span>
  );
}
