'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { WORKING_DAYS, WORKING_HOURS } from '@/features/appointments/constants';
import { formatHour } from '@/features/appointments/dates';
import type { ScheduleSlot } from '@/features/appointments/types';
import {
  updateScheduleSchema,
  type UpdateSchedule,
} from '@/features/appointments/validators';
import { useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface WeeklyScheduleFormProps {
  schedule: ScheduleSlot[];
}

export function WeeklyScheduleForm({
  schedule,
}: Readonly<WeeklyScheduleFormProps>) {
  const t = useTranslations('WeeklyScheduleForm');
  const router = useRouter();
  const [hasSavedSchedule, setHasSavedSchedule] = useState(schedule.length > 0);
  const form = useForm<UpdateSchedule>({
    resolver: zodResolver(updateScheduleSchema),
    defaultValues: {
      slots: WORKING_DAYS.flatMap((dayOfWeek) =>
        WORKING_HOURS.map((hour) => ({
          dayOfWeek,
          hour,
          isAvailable:
            schedule.length === 0 ||
            schedule.some(
              (slot) =>
                slot.dayOfWeek === dayOfWeek &&
                slot.hour === hour &&
                slot.isAvailable,
            ),
        })),
      ),
    },
  });
  const { isDirty, isSubmitting } = form.formState;
  const slots = useWatch({ control: form.control, name: 'slots' });

  const toggleDay = (day: number) => {
    const isWholeDayAvailable = slots.every(
      (slot) => slot.dayOfWeek !== day || slot.isAvailable,
    );
    form.setValue(
      'slots',
      slots.map((slot) =>
        slot.dayOfWeek === day
          ? { ...slot, isAvailable: !isWholeDayAvailable }
          : slot,
      ),
      { shouldDirty: true },
    );
  };

  const saveSchedule = form.handleSubmit(async (updatedSchedule) => {
    try {
      const response = await fetch('/api/therapeutic-appointments/schedule', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedSchedule),
      });
      if (!response.ok) throw new Error('Failed to save the weekly schedule');

      form.reset(updatedSchedule);
      setHasSavedSchedule(true);
      toast.success(t('saved'));
      window.dispatchEvent(new Event('appointments:refresh'));
      router.refresh();
    } catch (error) {
      console.error('Error saving therapist schedule:', error);
      toast.error(t('saveError'));
    }
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={saveSchedule}>
          {!hasSavedSchedule && (
            <p className="bg-warning text-warning-foreground rounded-lg px-4 py-3 text-sm">
              {t('notSavedYet')}
            </p>
          )}
          <div className="relative overflow-x-auto rounded-2xl border">
            <div className="grid min-w-[720px] grid-cols-6">
              <div />
              {WORKING_DAYS.map((day) => (
                <div key={day} className="border-l p-1">
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => toggleDay(day)}
                  >
                    {t(`days.${day}`)}
                  </Button>
                </div>
              ))}
              {WORKING_HOURS.map((hour) => (
                <div key={hour} className="contents">
                  <div className="text-muted-foreground flex items-center justify-center border-t p-2 text-sm tabular-nums">
                    {formatHour(hour)}
                  </div>
                  {WORKING_DAYS.map((day) => {
                    const slotIndex = slots.findIndex(
                      (slot) => slot.dayOfWeek === day && slot.hour === hour,
                    );
                    const { isAvailable } = slots[slotIndex];

                    return (
                      <div
                        key={`${day}-${hour}`}
                        className="grid border-t border-l p-1"
                      >
                        <button
                          type="button"
                          aria-label={`${t(`days.${day}`)} ${hour}:00`}
                          aria-pressed={isAvailable}
                          onClick={() =>
                            form.setValue(
                              `slots.${slotIndex}.isAvailable`,
                              !isAvailable,
                              { shouldDirty: true },
                            )
                          }
                          className={cn(
                            'focus-visible:ring-ring/50 flex h-10 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-[3px]',
                            isAvailable
                              ? 'bg-success text-success-foreground hover:bg-success/70'
                              : 'bg-muted/50 hover:bg-muted',
                          )}
                        >
                          {isAvailable && <Check className="size-4" />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <Button
            type="submit"
            disabled={isSubmitting || (hasSavedSchedule && !isDirty)}
          >
            {isSubmitting ? (
              <>
                <Spinner />
                {t('saving')}
              </>
            ) : (
              t('save')
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
