import { useSyncExternalStore } from 'react';
import { ago } from '../live.ts';

// One shared clock for every card's "N min ago", so the memoised feed itself never re-renders to keep them current.
let clockNow = Date.now();
const subs = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(fn: () => void) {
  subs.add(fn);
  timer ??= setInterval(() => {
    clockNow = Date.now();
    subs.forEach((f) => f());
  }, 1000);
  return () => {
    subs.delete(fn);
    if (subs.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
const noSubscribe = () => () => {};

const HOUR_MS = 3600_000;

/** The current time, ticking each second while `ts` is under an hour old; null once it is older. */
function useRecentNow(ts: number): number | null {
  const recent = Date.now() - ts < HOUR_MS;
  const now = useSyncExternalStore(recent ? subscribe : noSubscribe, () => (recent ? clockNow : 0));
  return recent && now - ts < HOUR_MS ? Math.max(now, ts) : null;
}

export const clockTime = (ts: number, sec = false) => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: sec ? '2-digit' : undefined });

const DAY_MS = 24 * HOUR_MS;
const dayStart = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);

/** "", "Yesterday", "Tue" (this past week) or "Dec 1" (older; with the year once it isn't this one), for the day `ts` fell on. */
export function dayLabel(ts: number, now = Date.now()): string {
  const days = Math.round((dayStart(now) - dayStart(ts)) / DAY_MS); // rounded: DST days are 23 or 25 h
  if (days <= 0) return '';
  if (days === 1) return 'Yesterday';
  const d = new Date(ts);
  if (days < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: d.getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' });
}

/** The clock time for today ("7:02 PM"); with its day before that ("Yesterday 7:02 PM", "Tue 7:02 PM", "Dec 1, 7:02 PM"), seconds dropped. */
export function stamp(ts: number, sec = false, now = Date.now()): string {
  const day = dayLabel(ts, now);
  if (!day) return clockTime(ts, sec);
  return `${day}${/\d$/.test(day) ? ',' : ''} ${clockTime(ts)}`;
}

/** The full moment for a hover: "Tue, Dec 1, 7:02:41 PM" (the clock time alone for today). */
const fullStamp = (ts: number, sec: boolean) =>
  dayLabel(ts) ? new Date(ts).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', second: sec ? '2-digit' : undefined }) : clockTime(ts, sec);

/** "5:34–5:36 PM", "11:58 AM–12:04 PM", or just "5:38 PM" when the whole run is within one minute (or second, for ATC); "Tue 5:34–5:36 PM" on an earlier day. */
export function timeRange(from: number, to: number, sec = false): string {
  const day = dayLabel(to);
  if (day && dayLabel(from) !== day) return `${stamp(from)} – ${stamp(to)}`;
  if (day) sec = false;
  const a = clockTime(from, sec);
  const b = clockTime(to, sec);
  const prefix = day ? `${day}${/\d$/.test(day) ? ',' : ''} ` : '';
  if (a === b) return prefix + b;
  const suffix = (t: string) => t.match(/\s?[AP]\.?M\.?$/i)?.[0] ?? '';
  const sa = suffix(a);
  return prefix + (sa && sa === suffix(b) ? `${a.slice(0, -sa.length)}–${b}` : `${a}–${b}`);
}

/** "just now", "42 s ago", "12 min ago" for the last hour; then the time in the viewer's own zone, with its day once it isn't today. */
export function When({ ts, sec = false }: { ts: number; sec?: boolean }) {
  const now = useRecentNow(ts);
  const iso = new Date(ts).toISOString();
  return <time dateTime={iso} title={fullStamp(ts, sec)}>{now === null ? stamp(ts, sec) : ago(ts, now)}</time>;
}

/** A run of items: just its newest time, the way a single card shows it ("12 min ago"); hover for the whole run. */
export function WhenRange({ from, to, sec = false }: { from: number; to: number; sec?: boolean }) {
  const now = useRecentNow(to);
  const iso = new Date(to).toISOString();
  return <time dateTime={iso} title={timeRange(from, to, sec)}>{now === null ? stamp(to, sec) : ago(to, now)}</time>;
}
