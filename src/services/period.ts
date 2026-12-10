import { DAY, formatDay, startOfLocalDay } from '../lib/time';

export type Period = 'hoje' | '7d' | '30d';

export const PERIODS: Period[] = ['hoje', '7d', '30d'];

export function parsePeriod(raw: string | undefined): Period {
  return PERIODS.includes(raw as Period) ? (raw as Period) : 'hoje';
}

export function periodSince(period: Period, now: number): number {
  const days = period === 'hoje' ? 0 : period === '7d' ? 6 : 29;
  return startOfLocalDay(now) - days * DAY;
}

export function periodLabel(period: Period, now: number): string {
  if (period === 'hoje') return `Hoje, ${formatDay(now)}`;
  return `${formatDay(periodSince(period, now))} a ${formatDay(now)}`;
}
