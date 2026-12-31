import type { Card } from 'ts-fsrs';
import { isDue, recall } from './schedule';
import type { Pack, Question, Review } from './types';

export const MAX_NEW = 10;
const DEFAULT_REVIEW_SECONDS = 25;
/** New questions also need time to read the result. */
const NEW_SECONDS = 45;

export type Plan = {
  reviews: Question[];
  fresh: Question[];
  /** All questions due today, including those spread over later days. */
  dueTotal: number;
};

/** Typical seconds per review, from recent answers, kept within sane bounds. */
export function reviewSeconds(reviews: Review[]): number {
  const recent = reviews.slice(-60).map((r) => r.ms / 1000).sort((a, b) => a - b);
  if (recent.length < 20) return DEFAULT_REVIEW_SECONDS;
  const median = recent[Math.floor(recent.length / 2)]!;
  return Math.min(60, Math.max(10, median + 5));
}

export function studyOrder(pack: Pack): Question[] {
  const rank = (q: Question) => pack.topicOrder.indexOf(q.topics[0]!);
  return [...pack.questions].sort((a, b) => rank(a) - rank(b) || a.number - b.number);
}

/** Easiest to forget first; between similar ones, serious-safety questions first. */
function urgency(q: Question, card: Card, now: Date): number {
  return recall(card, now) - (q.critical ? 0.1 : 0);
}

export function makePlan(input: {
  pack: Pack;
  cards: Map<string, Card>;
  now: Date;
  minutes: number;
  secondsPerReview?: number;
}): Plan {
  const { pack, cards, now, minutes } = input;
  const perReview = input.secondsPerReview ?? DEFAULT_REVIEW_SECONDS;
  const budget = minutes * 60;

  const due = pack.questions
    .filter((q) => cards.has(q.id) && isDue(cards.get(q.id)!, now))
    .map((q) => ({ q, u: urgency(q, cards.get(q.id)!, now) }))
    .sort((a, b) => a.u - b.u || a.q.number - b.q.number)
    .map((x) => x.q);

  // Too many for one session: a full session today, the rest on the following days.
  const reviews = due.slice(0, Math.max(1, Math.floor(budget / perReview)));

  const dueSeconds = due.length * perReview;
  const room = Math.floor((budget - dueSeconds) / NEW_SECONDS);
  const count = Math.max(0, Math.min(MAX_NEW, room));
  const fresh = studyOrder(pack).filter((q) => !cards.has(q.id)).slice(0, count);

  return { reviews, fresh, dueTotal: due.length };
}
