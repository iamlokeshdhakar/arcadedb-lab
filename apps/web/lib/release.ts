/** The lab opens at this moment: midnight in India, at the start of 15 January 2027. */
export const opensAt = "2027-01-15T00:00:00+05:30";
export const opensOn = "15 January 2027";

export const isReleased = (now: number) => now >= Date.parse(opensAt);

const ownComputer = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/**
 * True while visitors see the countdown in place of the lab. The team can always look at the lab on their own
 * computer and on a preview of Vercel. Any other address counts as public.
 */
export function showsCountdown(host: string, now: number, environment = process.env.VERCEL_ENV): boolean {
  if (isReleased(now)) return false;
  return !ownComputer.test(host) && environment !== "preview";
}

export interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** What is left until the lab opens, or null once it is open. */
export function timeLeft(now: number): TimeLeft | null {
  const total = Math.ceil((Date.parse(opensAt) - now) / 1000);
  if (total <= 0) return null;
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor(total / 3600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}
