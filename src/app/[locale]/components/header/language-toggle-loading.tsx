import { Globe } from 'lucide-react';

export function LanguageToggleLoading() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-10 items-center justify-center"
    >
      <Globe className="size-5" />
    </span>
  );
}
