interface StatCardProps {
  label: string;
  value: React.ReactNode;
  icon: React.ElementType;
}

export function StatCard({
  label,
  value,
  icon: Icon,
}: Readonly<StatCardProps>) {
  return (
    <dl className="bg-card flex flex-col justify-between gap-4 rounded-2xl border p-5">
      <dt className="text-muted-foreground flex items-start justify-between gap-2 text-sm">
        {label}
        <Icon className="text-brand size-4 shrink-0" />
      </dt>
      <dd className="font-heading text-3xl font-medium tabular-nums">
        {value}
      </dd>
    </dl>
  );
}
