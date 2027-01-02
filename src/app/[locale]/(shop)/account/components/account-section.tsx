import { useId } from 'react';

interface AccountSectionProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

export function AccountSection({
  title,
  description,
  children,
}: Readonly<AccountSectionProps>) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="grid gap-x-12 gap-y-6 py-10 lg:grid-cols-[18rem_minmax(0,1fr)]"
    >
      <div className="space-y-1.5">
        <h2 id={titleId} className="text-xl font-medium">
          {title}
        </h2>
        <p className="text-muted-foreground text-sm text-pretty">
          {description}
        </p>
      </div>
      <div className="max-w-xl min-w-0">{children}</div>
    </section>
  );
}
