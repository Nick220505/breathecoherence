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
            <p className="border-warning-foreground/30 bg-warning text-warning-foreground rounded-md border px-4 py-3 text-sm">
              {t('notSavedYet')}
            </p>
          )}
          <div className="overflow-x-auto rounded-lg border">
            <div className="grid min-w-[720px] grid-cols-6">
              <div className="bg-muted border-b p-3" />
              {WORKING_DAYS.map((day) => (
                <div
                  key={day}
                  className="bg-muted border-b border-l p-3 text-center font-medium"
                >
                  {t(`days.${day}`)}
                </div>
              ))}
              {WORKING_HOURS.map((hour) => (
                <div key={hour} className="contents">
                  <div className="bg-muted border-b p-3 text-center text-sm font-medium">
                    {formatHour(hour)}
                  </div>
                  {WORKING_DAYS.map((day) => {
                    const slotIndex = slots.findIndex(
                      (slot) => slot.dayOfWeek === day && slot.hour === hour,
                    );
                    const { isAvailable } = slots[slotIndex];

                    return (
                      <button
                        key={`${day}-${hour}`}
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
                        className={`border-b border-l p-3 text-center text-sm transition-colors ${
                          isAvailable
                            ? 'bg-success text-success-foreground'
                            : 'bg-background hover:bg-muted'
                        }`}
                      >
                        {isAvailable && <Check className="mx-auto h-4 w-4" />}
                      </button>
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
