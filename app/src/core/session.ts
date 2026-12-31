/** Session state is plain data so it can be stored and resumed after iOS closes the app. */
export type Session = {
  day: string;
  minutes: number;
  /** Seconds actually spent with the app visible. */
  elapsed: number;
  queue: string[];
  /** Questions answered wrongly, waiting to be asked again. */
  retry: string[];
  retried: Record<string, number>;
  answered: number;
  correct: number;
  current: string | null;
};

const MAX_RETRIES = 2;
const RETRY_SECONDS = 20;

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function startSession(queue: string[], minutes: number, now: Date): Session {
  const s: Session = {
    day: dayKey(now), minutes, elapsed: 0, queue, retry: [], retried: {},
    answered: 0, correct: 0, current: null,
  };
  return advance(s);
}

export const isOver = (s: Session) => s.current === null;

/** Move to the next question, or finish. Time only ends a session between questions. */
export function advance(s: Session): Session {
  const left = s.minutes * 60 - s.elapsed;
  if (left <= 0) return { ...s, current: null };
  const retryNow = s.retry.length > 0 && (s.queue.length === 0 || left <= s.retry.length * RETRY_SECONDS);
  if (retryNow) {
    const [current, ...retry] = s.retry;
    return { ...s, current: current!, retry };
  }
  const [current, ...queue] = s.queue;
  return { ...s, current: current ?? null, queue };
}

export function record(s: Session, correct: boolean): Session {
  if (s.current === null) return s;
  const id = s.current;
  const next = { ...s, answered: s.answered + 1, correct: s.correct + (correct ? 1 : 0) };
  if (correct) return next;
  const times = s.retried[id] ?? 0;
  if (times >= MAX_RETRIES) return next;
  return { ...next, retry: [...s.retry, id], retried: { ...s.retried, [id]: times + 1 } };
}

/** Option order for display. Stable for a given seed. */
export function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const random = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
