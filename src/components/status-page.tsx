import { cn } from '@/lib/utils';

interface StatusPageProps {
  icon: React.ReactNode;
  title: string;
  description: React.ReactNode;
  isError?: boolean;
  children?: React.ReactNode;
}

export function StatusPage({
  icon,
  title,
  description,
  isError = false,
  children,
}: Readonly<StatusPageProps>) {
  return (
    <div className="page-container flex min-h-[70vh] flex-col items-center justify-center gap-6 py-16 text-center">
      <div
        className={cn(
          'flex size-20 items-center justify-center rounded-full [&_svg]:size-9',
          isError
            ? 'bg-destructive/10 text-destructive'
            : 'bg-primary/10 text-brand',
        )}
      >
        {icon}
      </div>
      <div className="max-w-md space-y-3">
        <h1 className="text-3xl font-medium sm:text-4xl">{title}</h1>
        <div className="text-muted-foreground space-y-2 text-pretty">
          {description}
        </div>
      </div>
      {children && (
        <div className="flex flex-wrap justify-center gap-3">{children}</div>
      )}
    </div>
  );
}
