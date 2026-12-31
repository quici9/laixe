import { createEmptyCard, fsrs, Rating, type Card, type Grade } from 'ts-fsrs';
import type { Review } from './types';

// Sessions are daily, so intervals are whole days. Repeats inside a session are
// handled by the session itself, not by minute-scale learning steps.
const scheduler = fsrs({ request_retention: 0.92, enable_fuzz: false, enable_short_term: false });

export function toGrade(r: Pick<Review, 'correct' | 'confidence' | 'mode'>): Grade {
  if (!r.correct) return Rating.Again;
  if (r.mode === 'exam' || r.confidence === 'sure') return Rating.Good;
  // A correct answer without a stated confidence is treated as a guess.
  return Rating.Hard;
}

export function compareReviews(a: Review, b: Review): number {
  return Date.parse(a.at) - Date.parse(b.at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * ts-fsrs counts days by UTC date, which would start a Vietnamese day at 07:00.
 * Cards therefore live in "local clock" time: local wall time written as if it were UTC.
 */
const toLocalClock = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000);

/**
 * The answers that count, oldest first, whatever the input order.
 * Within one day, repeating a question is practice and does not postpone it:
 * only the first answer counts, or a later wrong one after a right one.
 */
function counted(reviews: Review[]): { review: Review; at: Date }[] {
  const out: { review: Review; at: Date }[] = [];
  const seen = new Set<string>();
  const last = new Map<string, { day: string; correct: boolean }>();
  for (const r of [...reviews].sort(compareReviews)) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const at = toLocalClock(new Date(r.at));
    const day = at.toISOString().slice(0, 10);
    const previous = last.get(r.questionId);
    if (previous?.day === day && (r.correct || !previous.correct)) continue;
    last.set(r.questionId, { day, correct: r.correct });
    out.push({ review: r, at });
  }
  return out;
}

/** Rebuild every card from the review log. */
export function replay(reviews: Review[]): Map<string, Card> {
  const cards = new Map<string, Card>();
  for (const { review, at } of counted(reviews)) {
    const card: Card = cards.get(review.questionId) ?? createEmptyCard(at);
    cards.set(review.questionId, scheduler.next(card, at, toGrade(review)).card);
  }
  return cards;
}

/** The latest answer that counts, per question. A miss repaired minutes later is still a miss. */
export function lastCounted(reviews: Review[]): Map<string, Review> {
  return new Map(counted(reviews).map(({ review }) => [review.questionId, review]));
}

/** A card is due for the whole local day on which its due time falls. */
export function isDue(card: Card, now: Date): boolean {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return card.due < toLocalClock(tomorrow);
}

export function recall(card: Card, now: Date): number {
  return scheduler.get_retrievability(card, toLocalClock(now), false);
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
