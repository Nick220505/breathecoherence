/**
 * The hours that can pass between two runs of each job: the longest wait of its
 * schedule in `vercel.json`, and two more because Vercel can start it late.
 */
export const JOB_MAX_HOURS = {
  'abandoned-orders': 26,
  'appointment-reminders': 17,
  'expired-reservations': 26,
  'expired-sessions': 26,
  'order-confirmations': 17,
} as const satisfies Record<string, number>;
