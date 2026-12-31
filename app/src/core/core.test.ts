import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { Rating } from 'ts-fsrs';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeBackup, newRecords, parseBackup } from './backup';
import { LaixeDb } from './db';
import { makePlan, reviewSeconds, studyOrder } from './plan';
import { isDue, replay, toGrade } from './schedule';
import { advance, isOver, record, shuffled, startSession } from './session';
import type { Pack, Review } from './types';

const pack: Pack = JSON.parse(readFileSync(new URL('../../../data/packs/csgt-2025/pack.json', import.meta.url), 'utf8'));
let n = 0;
const review = (over: Partial<Review> = {}): Review => ({
  id: `r${n++}`, questionId: 'csgt-2025:301', packId: 'csgt-2025', at: '2027-01-04T12:00:00.000Z',
  chosen: 1, correct: true, confidence: 'sure', ms: 8000, mode: 'daily', deviceId: 'd1', ...over,
});
const wrong = { correct: false, confidence: null } as const;
const day = (d: number, h = 20) => new Date(2027, 0, 4 + d, h);

describe('grades', () => {
  it.each([
    [{ correct: false, confidence: null, mode: 'daily' }, Rating.Again],
    [{ correct: true, confidence: 'guess', mode: 'daily' }, Rating.Hard],
    [{ correct: true, confidence: null, mode: 'daily' }, Rating.Hard],
    [{ correct: true, confidence: 'sure', mode: 'daily' }, Rating.Good],
    [{ correct: true, confidence: null, mode: 'exam' }, Rating.Good],
    [{ correct: false, confidence: null, mode: 'exam' }, Rating.Again],
  ] as const)('%o', (r, grade) => expect(toGrade(r)).toBe(grade));
});

describe('replay', () => {
  const log = [
    review({ at: day(0).toISOString(), ...wrong }),
    review({ at: day(1).toISOString(), confidence: 'guess' }),
    review({ at: day(4).toISOString() }),
  ];
  it('does not depend on order or duplicates', () => {
    const expected = replay(log);
    expect(replay([log[2]!, log[0]!, log[1]!, log[0]!])).toEqual(expected);
  });
  it('schedules at least one day ahead, and a guess sooner than a sure answer', () => {
    const at = day(0);
    const due = (r: Partial<Review>) => [...replay([review({ at: at.toISOString(), ...r })]).values()][0]!.due;
    const missed = [...replay([review({ at: at.toISOString(), ...wrong })]).values()][0]!;
    expect(isDue(missed, day(0, 23))).toBe(false);
    expect(isDue(missed, day(1, 6))).toBe(true);
    expect(due({ confidence: 'guess' }) < due({ confidence: 'sure' })).toBe(true);
  });
  it('repeating a missed question in the same session does not postpone it', () => {
    const miss = review({ at: day(0).toISOString(), ...wrong });
    const repeat = review({ at: new Date(day(0).getTime() + 300_000).toISOString() });
    expect(replay([miss, repeat])).toEqual(replay([miss]));
    expect(isDue(replay([miss, repeat]).get(miss.questionId)!, day(1, 6))).toBe(true);
  });
  it('a wrong answer later the same day still counts', () => {
    const right = review({ at: day(0, 8).toISOString() });
    const miss = review({ at: day(0, 20).toISOString(), ...wrong });
    expect(replay([right, miss]).get(right.questionId)!.lapses).toBe(1);
  });
  it('counts days by local date, so early morning is a new day', () => {
    const miss = review({ at: day(0, 20).toISOString(), ...wrong });
    const stability = (hour: number) =>
      replay([miss, review({ at: day(1, hour).toISOString() })]).get(miss.questionId)!.stability;
    expect(stability(6)).toBe(stability(20));
  });
  it('is due from the start of the local day', () => {
    const card = [...replay([review({ at: day(0, 22).toISOString(), ...wrong })]).values()][0]!;
    expect(isDue(card, new Date(2027, 0, 4, 23, 55))).toBe(false);
    expect(isDue(card, new Date(2027, 0, 5, 0, 5))).toBe(true);
  });
});

describe('plan', () => {
  const learnt = (count: number, at: Date) =>
    pack.questions.slice(0, count).map((q) => review({ questionId: q.id, at: at.toISOString(), ...wrong }));
  const plan = (count: number, now = day(9)) => makePlan({ pack, cards: replay(learnt(count, day(0))), now, minutes: 12 });

  it('starts with ten new sign questions', () => {
    const p = plan(0);
    expect(p.reviews).toHaveLength(0);
    expect(p.fresh).toHaveLength(10);
    expect(p.fresh.every((q) => q.topics[0] === 'signs')).toBe(true);
  });
  it('cuts new questions once reviews pass eight minutes, down to none', () => {
    expect(plan(5).fresh.length).toBe(10);
    expect(plan(20).fresh.length).toBeLessThanOrEqual(5);
    expect(plan(29).fresh).toHaveLength(0);
  });
  it('fills the session from a backlog and leaves the rest for later days', () => {
    const p = plan(100);
    expect(p.dueTotal).toBe(100);
    expect(p.reviews).toHaveLength(28);
    expect(p.fresh).toHaveLength(0);
  });
  it('puts serious-safety questions first among equally forgotten ones', () => {
    const p = plan(100);
    const critical = pack.questions.slice(0, 100).filter((q) => q.critical).length;
    expect(critical).toBeGreaterThan(28);
    expect(p.reviews.every((q) => q.critical)).toBe(true);
  });
  it('orders all 600 questions by topic, critical ones under safety', () => {
    const order = studyOrder(pack);
    expect(new Set(order.map((q) => q.id)).size).toBe(600);
    const ranks = order.map((q) => pack.topicOrder.indexOf(q.topics[0]!));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(order.filter((q) => q.critical).every((q) => q.topics[0] === 'safety')).toBe(true);
  });
  it('keeps the time estimate within bounds', () => {
    expect(reviewSeconds([])).toBe(25);
    expect(reviewSeconds(Array.from({ length: 30 }, () => review({ ms: 900_000 })))).toBe(60);
    expect(reviewSeconds(Array.from({ length: 30 }, () => review({ ms: 10 })))).toBe(10);
  });
});

describe('look-alikes', () => {
  const [a, b, c] = studyOrder(pack).slice(200, 203);
  const grouped: Pack = {
    ...pack,
    groups: [{ id: 'g', title: 'g', difference: 'd', status: 'verified', members: [a!, b!, c!].map((q) => ({ questionId: q.id, label: 'x' })) }],
  };
  const plan = (reviews: Review[], now: Date) => makePlan({ pack: grouped, cards: replay(reviews), now, minutes: 12, reviews });
  const miss = review({ questionId: a!.id, at: day(0).toISOString(), ...wrong });

  it('puts one unseen look-alike first on the day after a mistake', () => {
    expect(plan([miss], day(1)).fresh.map((q) => q.id).slice(0, 2)).toEqual([b!.id, studyOrder(pack)[0]!.id]);
  });
  it('waits for the next day, stops once answered, and forgets old mistakes', () => {
    const wants = (reviews: Review[], now: Date) => {
      const p = plan(reviews, now);
      return [...p.reviews, ...p.fresh].some((q) => q === b || q === c);
    };
    expect(wants([miss], day(0, 21))).toBe(false);
    expect(wants([miss], day(9))).toBe(false);
    const one = review({ questionId: b!.id, at: day(1).toISOString() });
    expect(wants([miss, one], day(2))).toBe(false);
  });
  it('brings a known look-alike forward, without duplicates', () => {
    const known = [b!, c!].map((q) => review({ questionId: q.id, at: day(-1).toISOString() }));
    const p = plan([...known, miss], day(1));
    expect(p.reviews.filter((q) => q === b || q === c)).toHaveLength(1);
    expect(new Set(p.reviews).size).toBe(p.reviews.length);
  });
});

describe('session', () => {
  it('asks wrong questions again before finishing', () => {
    let s = startSession(['a', 'b'], 12, day(0));
    s = advance(record(s, false));
    expect(s.current).toBe('b');
    s = advance(record(s, true));
    expect(s.current).toBe('a');
    s = advance(record(s, true));
    expect(isOver(s)).toBe(true);
    expect([s.answered, s.correct]).toEqual([3, 2]);
  });
  it('leaves time for repeats near the end', () => {
    const s = record(startSession(['a', 'b', 'c'], 12, day(0)), false);
    expect(advance({ ...s, elapsed: 12 * 60 - 15 }).current).toBe('a');
  });
  it('stops after the current question when time is up', () => {
    const s = record(startSession(['a', 'b'], 12, day(0)), false);
    expect(isOver(advance({ ...s, elapsed: 720 }))).toBe(true);
  });
  it('does not repeat one question forever', () => {
    let s = startSession(['a'], 12, day(0));
    let asked = 0;
    while (!isOver(s)) { asked++; s = advance(record(s, false)); }
    expect(asked).toBe(3);
  });
  it('survives being stored', () => {
    const s = advance(record(startSession(['a', 'b'], 12, day(0)), false));
    expect(advance(record(JSON.parse(JSON.stringify(s)), true))).toEqual(advance(record(s, true)));
  });
  it('shuffles stably without losing options', () => {
    const items = [1, 2, 3, 4];
    expect(shuffled(items, 'x')).toEqual(shuffled(items, 'x'));
    expect([...shuffled(items, 'y')].sort()).toEqual(items);
    const firsts = new Set(Array.from({ length: 50 }, (_, i) => shuffled(items, `s${i}`)[0]));
    expect(firsts.size).toBe(4);
  });
});

describe('pack', () => {
  it('never shuffles options that refer to each other', () => {
    const risky = pack.questions.filter((q) => q.shuffle && q.options.some((o) => /ý trên|ý \d|Cả (hai|ba|bốn)|Biển \d/i.test(o.text)));
    expect(risky.map((q) => q.number)).toEqual([]);
  });
  it('has valid answers and marks the known law conflict', () => {
    expect(pack.questions.every((q) => q.options.some((o) => o.key === q.correct))).toBe(true);
    expect(pack.questions.filter((q) => q.critical)).toHaveLength(60);
    expect(pack.questions[171]!.lawNote?.status).toBe('conflict');
  });
});

describe('backup', () => {
  let phone: LaixeDb, mac: LaixeDb;
  beforeEach(() => {
    phone = new LaixeDb(`phone${n++}`);
    mac = new LaixeDb(`mac${n++}`);
  });
  const file = async (d: LaixeDb) => JSON.stringify(await d.exportBackup(day(0)));
  const ids = async (d: LaixeDb) => (await d.reviews.toCollection().primaryKeys()).sort();

  it('merges two devices without loss or duplicates, in either direction', async () => {
    const shared = review();
    await phone.reviews.bulkAdd([shared, review({ deviceId: 'phone' }), review({ deviceId: 'phone' })]);
    await mac.reviews.bulkAdd([shared, review({ deviceId: 'mac' })]);
    expect(await mac.importBackup(await file(phone))).toEqual({ added: 2, known: 1, invalid: 0 });
    expect(await phone.importBackup(await file(mac))).toEqual({ added: 1, known: 3, invalid: 0 });
    expect(await ids(phone)).toEqual(await ids(mac));
    expect((await ids(phone)).length).toBe(4);
    expect(await phone.importBackup(await file(mac))).toEqual({ added: 0, known: 4, invalid: 0 });
    expect(replay(await phone.reviews.toArray())).toEqual(replay(await mac.reviews.toArray()));
  });
  it('never overwrites an existing record', async () => {
    const original = review();
    await phone.reviews.add(original);
    await phone.importBackup(JSON.stringify(makeBackup([{ ...original, correct: false }], [], day(0))));
    expect(await phone.reviews.get(original.id)).toEqual(original);
  });
  it.each(['', 'null', '[]', '{"app":"other","reviews":[]}', '{"app":"laixe","version":1}'])('rejects %j', (text) => {
    expect(() => parseBackup(text)).toThrow();
  });
  it('rejects newer versions', () => {
    expect(() => parseBackup('{"app":"laixe","version":2,"reviews":[]}')).toThrow(/mới hơn/);
  });
  it('skips damaged records and drops unknown fields', () => {
    const good = review();
    const bad = [
      null, 5, { ...good, at: 'x' }, { ...good, chosen: 1.5 }, { ...good, chosen: null }, { ...good, ms: -1 },
      { ...good, mode: 'x' }, { ...good, id: '' }, { ...good, id: { a: 1 } }, { ...good, confidence: 'maybe' },
    ];
    const parsed = parseBackup(JSON.stringify({ app: 'laixe', version: 1, reviews: [{ ...good, extra: 1 }, ...bad] }));
    expect(parsed.reviews).toEqual([good]);
    expect(parsed.invalid).toBe(bad.length);
  });
  it('removes duplicates inside one file', () => {
    const r = review();
    expect(newRecords([], [r, r])).toEqual([r]);
  });
  it('keeps a correct answer when the app closes before a confidence is chosen', async () => {
    const pending = review({ confidence: null });
    const s = startSession(['a'], 12, day(0));
    await phone.holdReview(pending, s);
    expect(await phone.reviews.count()).toBe(0);
    await phone.settlePending();
    await phone.settlePending();
    expect(await phone.reviews.toArray()).toEqual([pending]);
    await phone.saveReview({ ...pending, confidence: 'sure' }, s);
    expect(await phone.reviews.count()).toBe(1);
  });
  it('keeps one device id', async () => {
    const [a, b] = await Promise.all([phone.deviceId(), phone.deviceId()]);
    expect(a).toBe(b);
  });
});

it('a 90-day learner covers most of the bank without sessions overrunning', () => {
  const log: Review[] = [];
  let seen = 0, peak = 0;
  for (let d = 0; d < 90; d++) {
    const now = day(d);
    const cards = replay(log);
    const p = makePlan({ pack, cards, now, minutes: 12, secondsPerReview: 15 });
    peak = Math.max(peak, p.reviews.length * 15 + p.fresh.length * 45);
    [...p.reviews, ...p.fresh].forEach((q, i) => {
      const correct = (q.number * 7 + d) % 10 < (cards.has(q.id) ? 9 : 6);
      log.push(review({ questionId: q.id, at: new Date(now.getTime() + i * 1000).toISOString(), correct, confidence: correct ? 'sure' : null }));
    });
    seen = replay(log).size;
  }
  expect(peak).toBeLessThanOrEqual(12 * 60);
  expect(seen).toBeGreaterThan(500);
});
