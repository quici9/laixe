import type { Card } from 'ts-fsrs';
import { isDue, recall, startOfDay } from './schedule';
import type { Pack, Question, Review } from './types';

export const MAX_NEW = 10;
/** Look-alikes added per session after mistakes, and how long a mistake keeps asking for one. */
const MAX_LOOKALIKES = 3;
const LOOKALIKE_DAYS = 7;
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
  const recent = reviews.filter((r) => r.mode === 'daily').slice(-60).map((r) => r.ms / 1000).sort((a, b) => a - b);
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

/**
 * For each recent mistake made before today, one question from the same confusion group, unless one
 * has already been answered on a later day. Unseen ones come first, then the one closest to being forgotten.
 */
function lookalikes(pack: Pack, cards: Map<string, Card>, reviews: Review[], now: Date): Question[] {
  const today = startOfDay(now).getTime();
  const since = today - LOOKALIKE_DAYS * 86_400_000;
  const lastAnswer = new Map<string, number>();
  const lastMistake = new Map<string, number>();
  for (const r of reviews) {
    const at = Date.parse(r.at);
    lastAnswer.set(r.questionId, Math.max(at, lastAnswer.get(r.questionId) ?? 0));
    if (!r.correct) lastMistake.set(r.questionId, Math.max(at, lastMistake.get(r.questionId) ?? 0));
  }
  const byId = new Map(pack.questions.map((q) => [q.id, q]));
  const found = new Set<Question>();
  for (const [id, at] of [...lastMistake].sort((a, b) => b[1] - a[1])) {
    if (at < since || at >= today || found.size >= MAX_LOOKALIKES) continue;
    const group = pack.groups.find((g) => g.members.some((m) => m.questionId === id));
    const others = (group?.members ?? []).filter((m) => m.questionId !== id);
    const nextDay = startOfDay(new Date(at)).getTime() + 86_400_000;
    if (others.some((m) => (lastAnswer.get(m.questionId) ?? 0) >= nextDay)) continue;
    const mates = others
      .filter((m) => (lastAnswer.get(m.questionId) ?? 0) < at)
      .map((m) => byId.get(m.questionId)!)
      .sort((a, b) => forgetting(a, cards, now) - forgetting(b, cards, now));
    if (mates[0] && !mates.some((m) => found.has(m))) found.add(mates[0]);
  }
  return [...found];
}

const forgetting = (q: Question, cards: Map<string, Card>, now: Date) =>
  cards.has(q.id) ? recall(cards.get(q.id)!, now) : -1;

export function makePlan(input: {
  pack: Pack;
  cards: Map<string, Card>;
  now: Date;
  minutes: number;
  reviews?: Review[];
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

  const similar = lookalikes(pack, cards, input.reviews ?? [], now).filter((q) => !reviews.includes(q));
  const early = similar.filter((q) => cards.has(q.id));
  reviews.push(...early.slice(0, Math.max(0, Math.floor(budget / perReview) - reviews.length)));

  const dueSeconds = Math.max(due.length, reviews.length) * perReview;
  const room = Math.floor((budget - dueSeconds) / NEW_SECONDS);
  const count = Math.max(0, Math.min(MAX_NEW, room));
  const unseen = new Set([...similar, ...studyOrder(pack)].filter((q) => !cards.has(q.id)));
  const fresh = [...unseen].slice(0, count);

  return { reviews, fresh, dueTotal: due.length };
}
