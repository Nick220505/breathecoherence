'use client';

import { useLocale } from 'next-intl';
import * as React from 'react';
import {
  Legend,
  type LegendPayload,
  Tooltip,
  type TooltipPayloadEntry,
} from 'recharts';

import { cn } from '@/lib/utils';

type ChartConfig = Record<string, { label: string; color?: string }>;

const ChartContext = React.createContext<ChartConfig>({});

function ChartContainer({
  config = {},
  className,
  style,
  ...props
}: Readonly<React.ComponentProps<'div'> & { config?: ChartConfig }>) {
  const colors = Object.fromEntries(
    Object.entries(config).map(([key, { color }]) => [`--color-${key}`, color]),
  );

  return (
    <ChartContext value={config}>
      <div
        data-slot="chart"
        className={cn(
          '[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-rectangle.recharts-tooltip-cursor]:fill-muted/50 text-xs [&_.recharts-layer]:outline-hidden [&_.recharts-sector]:outline-hidden [&_.recharts-surface]:outline-hidden',
          className,
        )}
        style={{ ...colors, ...style }}
        {...props}
      />
    </ChartContext>
  );
}

const ChartTooltip = Tooltip;

interface ChartTooltipContentProps {
  active?: boolean;
  payload?: readonly TooltipPayloadEntry[];
  label?: string | number;
  labelKey?: string;
  nameKey?: string;
  hideLabel?: boolean;
  hideIndicator?: boolean;
  valueFormatter?: (item: TooltipPayloadEntry) => React.ReactNode;
}

function ChartTooltipContent({
  active,
  payload,
  label,
  labelKey,
  nameKey,
  hideLabel = false,
  hideIndicator = false,
  valueFormatter,
}: Readonly<ChartTooltipContentProps>) {
  const config = React.use(ChartContext);
  const locale = useLocale();

  if (!active || !payload?.length) return null;

  const getField = (item: TooltipPayloadEntry, key: string) =>
    String((item.payload as Record<string, unknown>)[key]);

  return (
    <div className="bg-background grid min-w-32 gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs shadow-xl">
      {!hideLabel && (
        <p className="font-medium">
          {labelKey ? getField(payload[0], labelKey) : label}
        </p>
      )}
      {payload.map((item, index) => {
        const key = nameKey ? getField(item, nameKey) : String(item.dataKey);

        return (
          <div key={index} className="flex items-center gap-2">
            {!hideIndicator && (
              <span
                className="size-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: item.color }}
              />
            )}
            <span className="text-muted-foreground flex-1">
              {config[key]?.label ?? item.name}
            </span>
            <span className="font-medium tabular-nums">
              {valueFormatter
                ? valueFormatter(item)
                : item.value?.toLocaleString(locale)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const ChartLegend = Legend;

function ChartLegendContent({
  payload,
}: Readonly<{ payload?: readonly LegendPayload[] }>) {
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-3">
      {payload?.map(({ value, color }) => (
        <li key={value} className="flex items-center gap-1.5">
          <span
            className="size-2 shrink-0 rounded-[2px]"
            style={{ backgroundColor: color }}
          />
          {value}
        </li>
      ))}
    </ul>
  );
}

export {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
};
