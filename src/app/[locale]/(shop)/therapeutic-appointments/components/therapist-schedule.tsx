'use client';

import { useMemo, useState, useTransition } from 'react';
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import type { ScheduleSlot } from '@/features/appointments/types';

interface TherapistScheduleProps {
  initialSchedule: ScheduleSlot[];
  isEditable: boolean;
}

const days = [1, 2, 3, 4, 5, 6];
const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

export function TherapistSchedule({
  initialSchedule,
  isEditable,
}: Readonly<TherapistScheduleProps>) {
  const t = useTranslations('TherapistSchedule');
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedSlots, setSelectedSlots] = useState<Set<string>>(
    () =>
      new Set(
        initialSchedule
          .filter((slot) => slot.isAvailable)
          .map((slot) => `${slot.dayOfWeek}-${slot.hour}`),
      ),
  );

  const slots = useMemo(
    () =>
      days.flatMap((dayOfWeek) =>
        hours.map((hour) => ({
          dayOfWeek,
          hour,
          isAvailable: selectedSlots.has(`${dayOfWeek}-${hour}`),
        })),
      ),
    [selectedSlots],
  );

  const weekDates = useMemo(() => {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(today);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(today.getDate() - daysSinceMonday + weekOffset * 7);

    return days.map((dayIndex) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + dayIndex - 1);
      return date;
    });
  }, [weekOffset]);

  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      weekday: 'long',
      year: 'numeric',
    }).format(date);

  const toggleSlot = (dayOfWeek: number, hour: number) => {
    setSelectedSlots((currentSlots) => {
      const nextSlots = new Set(currentSlots);
      const slotKey = `${dayOfWeek}-${hour}`;
      if (nextSlots.has(slotKey)) {
        nextSlots.delete(slotKey);
      } else {
        nextSlots.add(slotKey);
      }
      return nextSlots;
    });
  };

  const saveSchedule = () => {
    startTransition(async () => {
      try {
        const response = await fetch('/api/therapeutic-appointments/schedule', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ slots }),
        });

        if (!response.ok) {
          const errorResponse: { error: string } = await response.json();
          throw new Error(errorResponse.error);
        }

        toast.success(t('saved'));
      } catch (error) {
        console.error('Error saving therapist schedule:', error);
        toast.error(t('saveError'));
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button
          variant="outline"
          size="icon"
          aria-label={t('previousWeek')}
          onClick={() => setWeekOffset((currentOffset) => currentOffset - 1)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <p className="text-center font-medium">
          {formatDate(weekDates[0])} - {formatDate(weekDates[5])}
        </p>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('nextWeek')}
          onClick={() => setWeekOffset((currentOffset) => currentOffset + 1)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <div className="grid min-w-[720px] grid-cols-7">
          <div className="bg-muted border-b p-3" />
          {days.map((day, index) => (
            <div
              key={day}
              className="bg-muted border-b border-l p-3 text-center font-medium"
            >
              <span className="block">
                {new Intl.DateTimeFormat(locale, {
                  weekday: 'long',
                }).format(weekDates[index])}
              </span>
              <span className="text-muted-foreground text-sm">
                {new Intl.DateTimeFormat(locale, {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                }).format(weekDates[index])}
              </span>
            </div>
          ))}
          {hours.map((hour) => (
            <div key={hour} className="contents">
              <div className="bg-muted border-b p-3 text-center text-sm font-medium">
                {`${hour.toString().padStart(2, '0')}:00`}
              </div>
              {days.map((day) => {
                const isSelected = selectedSlots.has(`${day}-${hour}`);
                const cellClassName = `border-b border-l p-3 text-center text-sm transition-colors ${
                  isSelected ? 'bg-green-500/80 text-white' : 'bg-background'
                }`;

                if (!isEditable) {
                  return (
                    <div key={`${day}-${hour}`} className={cellClassName}>
                      {isSelected ? t('available') : t('unavailable')}
                    </div>
                  );
                }

                return (
                  <button
                    key={`${day}-${hour}`}
                    type="button"
                    aria-label={`${t(`days.${day}`)} ${hour}:00`}
                    aria-pressed={isSelected}
                    onClick={() => toggleSlot(day, hour)}
                    className={`${cellClassName} hover:bg-muted`}
                  >
                    {isSelected && <Check className="mx-auto h-4 w-4" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      {isEditable && (
        <Button onClick={saveSchedule} disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              {t('saving')}
            </>
          ) : (
            t('save')
          )}
        </Button>
      )}
    </div>
  );
}
