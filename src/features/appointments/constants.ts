export const APPOINTMENT_PRICE_CENTS = 5_000;
export const UPCOMING_AVAILABILITY_DAYS = 28;
export const MAX_BOOKING_DAYS_AHEAD = 60;
export const MAX_UPCOMING_APPOINTMENTS = 3;
export const WORKING_DAYS = [1, 2, 3, 4, 5];
export const FIRST_WORKING_HOUR = 7;
export const LAST_WORKING_HOUR = 16;
export const WORKING_HOURS = Array.from(
  { length: LAST_WORKING_HOUR - FIRST_WORKING_HOUR + 1 },
  (_, index) => FIRST_WORKING_HOUR + index,
);
