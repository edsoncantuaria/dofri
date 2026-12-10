export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** Janela de atendimento livre do WhatsApp: 24 h após a última mensagem do cliente. */
export const WINDOW_MS = DAY;
export const TIMEZONE = 'America/Sao_Paulo';

export function windowRemainingMs(lastInboundAt: number | null, now: number): number {
  if (lastInboundAt === null) return 0;
  return Math.max(0, lastInboundAt + WINDOW_MS - now);
}

export function isWindowOpen(lastInboundAt: number | null, now: number): boolean {
  return windowRemainingMs(lastInboundAt, now) > 0;
}

/** "23h 18min restantes" ou "Encerrada". */
export function windowLabel(lastInboundAt: number | null, now: number): string {
  const left = windowRemainingMs(lastInboundAt, now);
  if (left <= 0) return 'Encerrada';
  const hours = Math.floor(left / HOUR);
  const minutes = Math.floor((left % HOUR) / MINUTE);
  return `${hours}h ${String(minutes).padStart(2, '0')}min restantes`;
}

interface LocalParts {
  weekday: number;
  minutes: number;
  dateKey: string;
}

export function localParts(at: number): LocalParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    weekday: weekdays.indexOf(get('weekday')),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
    dateKey: `${get('year')}-${get('month')}-${get('day')}`,
  };
}

/** Início do dia local (America/Sao_Paulo, UTC-3 sem horário de verão desde 2019). */
export function startOfLocalDay(at: number): number {
  const { dateKey } = localParts(at);
  return Date.parse(`${dateKey}T00:00:00-03:00`);
}

export function formatClock(at: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}

export function formatDay(at: number): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: TIMEZONE, day: '2-digit', month: '2-digit' }).format(at);
}

export function formatWeekday(at: number): string {
  const label = new Intl.DateTimeFormat('pt-BR', { timeZone: TIMEZONE, weekday: 'short' }).format(at);
  const clean = label.replace('.', '');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}
