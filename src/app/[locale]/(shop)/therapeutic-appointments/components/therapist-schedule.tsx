'use client';

import { useMemo, useState, useTransition } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import type { ScheduleSlot } from '@/features/appointments/types';

interface TherapistScheduleProps {
  initialSchedule: ScheduleSlot[];
}

const days = [1, 2, 3, 4, 5, 6];
const hours = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

export function TherapistSchedule({
  initialSchedule,
}: Readonly<TherapistScheduleProps>) {
  const t = useTranslations('TherapistSchedule');
  const [isPending, startTransition] = useTransition();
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
      <div className="overflow-x-auto rounded-lg border">
        <div className="grid min-w-[720px] grid-cols-7">
          <div className="bg-muted border-b p-3" />
          {days.map((day) => (
            <div
              key={day}
              className="bg-muted border-b border-l p-3 text-center font-medium"
            >
              {t(`days.${day}`)}
            </div>
          ))}
          {hours.map((hour) => (
            <div key={hour} className="contents">
              <div className="bg-muted border-b p-3 text-center text-sm font-medium">
                {`${hour.toString().padStart(2, '0')}:00`}
              </div>
              {days.map((day) => {
                const isSelected = selectedSlots.has(`${day}-${hour}`);
                return (
                  <button
                    key={`${day}-${hour}`}
                    type="button"
                    aria-label={`${t(`days.${day}`)} ${hour}:00`}
                    aria-pressed={isSelected}
                    onClick={() => toggleSlot(day, hour)}
                    className={`border-b border-l p-3 transition-colors ${
                      isSelected
                        ? 'bg-green-500/80 text-white'
                        : 'bg-background hover:bg-muted'
                    }`}
                  >
                    {isSelected && <Check className="mx-auto h-4 w-4" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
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
    </div>
  );
}
