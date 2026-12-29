import { readFileSync } from 'node:fs';

import { expect, test } from 'vitest';
import { z } from 'zod';

import { JOB_MAX_HOURS } from './constants';

const HOURS_IN_A_DAY = 24;
const { crons } = z
  .object({
    crons: z.array(
      z.object({
        path: z.string().startsWith('/api/cron/'),
        schedule: z.string().regex(/^0 \d+ \* \* \*$/),
      }),
    ),
  })
  .parse(JSON.parse(readFileSync('vercel.json', 'utf8')));

const getLongestWait = (name: string) => {
  const hours = crons
    .filter(({ path }) => path === `/api/cron/${name}`)
    .map(({ schedule }) => Number(schedule.split(' ')[1]))
    .sort((first, second) => first - second);
  const waits = hours.map(
    (hour, index) => (hours[index + 1] ?? hours[0] + HOURS_IN_A_DAY) - hour,
  );
  return Math.max(...waits);
};

test('watches every job of vercel.json', () => {
  const scheduledNames = crons.map(({ path }) =>
    path.replace('/api/cron/', ''),
  );

  expect(Object.keys(JOB_MAX_HOURS).sort()).toEqual(
    [...new Set(scheduledNames)].sort(),
  );
});

test.each(Object.entries(JOB_MAX_HOURS))(
  '%s may take %i hours, two more than its longest wait',
  (name, maxHours) => {
    expect(maxHours).toBe(getLongestWait(name) + 2);
  },
);
