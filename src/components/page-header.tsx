import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  children,
  className,
}: Readonly<PageHeaderProps>) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-x-8 gap-y-4',
        className,
      )}
    >
      <div className="max-w-2xl space-y-2">
        <h1 className="text-3xl leading-tight font-medium sm:text-4xl">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground text-pretty">{description}</p>
        )}
      </div>
      {children}
    </div>
  );
}
