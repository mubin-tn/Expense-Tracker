/** Days are stored at noon so a "YYYY-MM-DD" maps to one row whatever the time zone. */
export const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const dayDate = (day: string) => new Date(`${day}T12:00:00`);
export const dayOf = (date: Date) => date.toISOString().slice(0, 10);
