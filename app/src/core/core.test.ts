import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { Rating } from 'ts-fsrs';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeBackup, newRecords, parseBackup } from './backup';
import { LaixeDb } from './db';
import { answerExam, currentConfigs, drawExam, finishExam, moveTo, remaining, startExam } from './exam';
import { makePlan, reviewSeconds, studyOrder } from './plan';
import { measure } from './progress';
import { isDue, lastCounted, replay, toGrade } from './schedule';
import { advance, isOver, record, shuffled, startSession } from './session';
import type { ExamResult, Pack, Review } from './types';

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
    await phone.importBackup(JSON.stringify(makeBackup([{ ...original, correct: false }], [], [], day(0))));
    expect(await phone.reviews.get(original.id)).toEqual(original);
  });
  it.each(['', 'null', '[]', '{"app":"other","reviews":[]}', '{"app":"laixe","version":1}'])('rejects %j', (text) => {
    expect(() => parseBackup(text)).toThrow();
  });
  it('rejects newer versions', () => {
    expect(() => parseBackup('{"app":"laixe","version":3,"reviews":[]}')).toThrow(/mới hơn/);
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

describe('mock exam', () => {
  const byId = new Map(pack.questions.map((q) => [q.id, q]));
  const [now2027, until2027] = [pack.exams.find((c) => c.id === 'b-2027')!, pack.exams.find((c) => c.id === 'b-2025')!];
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const start = (config = now2027, at = day(0)) => startExam(config, pack.id, pack.questions, at, `exam-${seed}`, random);
  const minutes = (m: number) => new Date(day(0).getTime() + m * 60_000);
  /** Answer the first `right` questions correctly and the rest wrongly. */
  const sit = (right: number, config = now2027) => {
    let run = start(config);
    run.questionIds.forEach((id, i) => {
      const q = byId.get(id)!;
      run = moveTo(answerExam(run, i < right ? q.correct : q.options.find((o) => o.key !== q.correct)!.key), i + 1, 1000);
    });
    return run;
  };

  it('follows the configuration and never repeats a question', () => {
    for (const config of pack.exams) {
      for (let i = 0; i < 300; i++) {
        const { questionIds, criticalId } = drawExam(config, pack.questions, random);
        expect(new Set(questionIds).size).toBe(config.total);
        const drawn = questionIds.map((id) => byId.get(id)!).filter((q) => q.id !== criticalId);
        for (const [part, count] of Object.entries(config.distribution)) {
          if (part !== 'critical') expect(drawn.filter((q) => q.chapter === Number(part))).toHaveLength(count);
        }
        if (config.criticalFail) {
          expect(byId.get(criticalId!)!.critical).toBe(true);
          expect(drawn.some((q) => q.critical)).toBe(false);
        } else expect(criticalId).toBeNull();
      }
    }
  });
  it('can draw every question of the 2027 exam', () => {
    const drawn = new Set<string>();
    for (let i = 0; i < 1500; i++) drawExam(now2027, pack.questions, random).questionIds.forEach((id) => drawn.add(id));
    expect(drawn.size).toBe(600);
  });
  it('fails 44 of 50 and passes 45 of 50', () => {
    const grade = (right: number) => finishExam(sit(right), now2027, byId, minutes(20), 'd1').result;
    expect([grade(44).correct, grade(44).passed]).toEqual([44, false]);
    expect([grade(45).correct, grade(45).passed]).toEqual([45, true]);
  });
  it('until February 2027, a wrong serious-safety question fails an otherwise good exam', () => {
    let run = sit(30, until2027);
    const at = run.questionIds.indexOf(run.criticalId!);
    const q = byId.get(run.criticalId!)!;
    expect(finishExam(run, until2027, byId, minutes(9), 'd1').result.passed).toBe(true);
    run = answerExam({ ...run, index: at }, q.options.find((o) => o.key !== q.correct)!.key);
    expect(finishExam(run, until2027, byId, minutes(9), 'd1').result).toMatchObject({ correct: 29, criticalMissed: true, passed: false });
  });
  it('keeps time by the clock, and a late exam ends at its deadline', () => {
    const run = start();
    expect(remaining(run, minutes(10))).toBe(23 * 60_000);
    expect(remaining(run, minutes(-60))).toBe(33 * 60_000);
    expect(remaining(run, minutes(33))).toBe(0);
    const { result, reviews } = finishExam(run, now2027, byId, minutes(600), 'd1');
    expect(result).toMatchObject({ timedOut: true, finishedAt: minutes(33).toISOString(), correct: 0, passed: false });
    // Only the first question was ever on screen.
    expect(reviews.map((r) => [r.questionId, r.chosen, r.correct])).toEqual([[run.questionIds[0], null, false]]);
  });
  it('chooses the rules by date', () => {
    expect(currentConfigs(pack.exams, '2026-12-31').map((c) => c.id)).toEqual(['b-2027', 'b-2025']);
    expect(currentConfigs(pack.exams, '2027-02-28')).toHaveLength(2);
    expect(currentConfigs(pack.exams, '2027-03-01').map((c) => c.id)).toEqual(['b-2027']);
    for (const c of pack.exams) expect(Object.values(c.distribution).reduce((a, b) => a + b)).toBe(c.total);
  });

  describe('storage', () => {
    let store: LaixeDb;
    beforeEach(() => { store = new LaixeDb(`exam-${n++}`); });
    it('stores an exam once, even when two tabs hand it in', async () => {
      const run = sit(45);
      expect(await store.beginRun(run)).toEqual(run);
      expect((await store.beginRun(start())).id).toBe(run.id);
      const first = finishExam(run, now2027, byId, minutes(20), 'd1');
      const second = finishExam(run, now2027, byId, minutes(21), 'd1');
      await store.saveExam(first.result, first.reviews);
      expect(await store.saveExam(second.result, second.reviews)).toEqual(first.result);
      expect([await store.exams.count(), await store.reviews.count()]).toEqual([1, 50]);
      expect(await store.saveRun(run)).toBeNull();
      expect(await store.get('exam')).toBeNull();
    });
    it('an old copy of the exam never replaces a newer one, and a dropped exam stays dropped', async () => {
      const old = await store.beginRun(start());
      const newer = moveTo(answerExam(old, 1), 1, 1000);
      expect(await store.saveRun(newer)).toEqual(newer);
      expect(await store.saveRun(moveTo(old, 1, 1000))).toEqual(newer);
      await store.dropRun(old.id);
      const late = finishExam(newer, now2027, byId, minutes(40), 'd1');
      expect(await store.saveExam(late.result, late.reviews)).toBeNull();
      expect([await store.exams.count(), await store.reviews.count()]).toEqual([0, 0]);
    });
    it('refuses dates that would keep the app from opening', () => {
      const file = (at: string) => JSON.stringify({ ...makeBackup([review({ at })], [], [], day(0)) });
      expect(parseBackup(file('+275760-09-13T00:00:00.000Z')).invalid).toBe(1);
      expect(parseBackup(file('2027-01-04T12:00:00.000Z')).invalid).toBe(0);
    });
    it('travels in the backup, and damaged exams are left out', async () => {
      const { result, reviews } = finishExam(await store.beginRun(sit(45)), now2027, byId, minutes(20), 'd1');
      await store.saveExam(result, reviews);
      const backup = await store.exportBackup(day(1));
      const bad = [{ ...result, id: 'x', correct: 51 }, { ...result, id: 'y', answers: [1] }, { ...result, id: 'z', questionIds: result.questionIds.map(() => 'same') }];
      const text = JSON.stringify({ ...backup, exams: [...backup.exams!, ...bad] });
      const other = new LaixeDb(`exam-${n++}`);
      expect(await other.importBackup(text)).toEqual({ added: 50, known: 0, invalid: 3 });
      await other.importBackup(text);
      expect(await other.exams.toArray()).toEqual([result]);
      const { exams: _, ...old } = backup;
      expect(parseBackup(JSON.stringify(old)).exams).toEqual([]);
    });
  });

  describe('readiness', () => {
    const all = pack.questions.map((q) => review({ questionId: q.id, at: day(-1).toISOString() }));
    const exam = (d: number, correct: number, over: Partial<ExamResult> = {}): ExamResult => ({
      ...finishExam(sit(correct), now2027, byId, minutes(20), 'd1').result, id: `e${n++}`, finishedAt: day(d).toISOString(), ...over,
    });
    const look = (reviews: Review[], exams: ExamResult[]) =>
      measure({ pack, cards: replay(reviews), reviews, exams, config: now2027 });
    const good = [exam(1, 47), exam(2, 48), exam(3, 50)];

    it('needs every question, three good exams in a row, and no wrong serious-safety question', () => {
      expect(look(all, good).ready).toBe(true);
      expect(look(all.slice(1), good).ready).toBe(false);
      expect(look(all, good.slice(1))).toMatchObject({ ready: false, goodExams: 2 });
      expect(look(all, [...good, exam(4, 46)])).toMatchObject({ ready: false, goodExams: 0 });
      expect(look(all, [exam(0, 30), ...good]).ready).toBe(true);
      expect(look(all, good.map((e) => ({ ...e, configId: 'b-2025' }))).goodExams).toBe(0);
      const critical = pack.questions.find((q) => q.critical)!;
      const miss = review({ questionId: critical.id, at: day(4).toISOString(), ...wrong });
      expect(look([...all, miss], good)).toMatchObject({ ready: false, criticalWrong: [critical.id] });
    });
    it('a miss repaired minutes later still counts, until a right answer on another day', () => {
      const miss = review({ at: day(0).toISOString(), ...wrong });
      const repeat = review({ at: new Date(day(0).getTime() + 300_000).toISOString() });
      expect(lastCounted([miss, repeat]).get(miss.questionId)!.correct).toBe(false);
      expect(lastCounted([miss, repeat, review({ at: day(1).toISOString() })]).get(miss.questionId)!.correct).toBe(true);
    });
    it('serious-safety questions not studied yet are not reported as fine', () => {
      const signs = all.filter((r) => pack.questions.find((q) => q.id === r.questionId)!.topics[0] === 'signs');
      expect(look(signs, [])).toMatchObject({ criticalWrong: [], criticalLeft: 60 });
    });
    it('a guess is not a firm memory, however long the interval', () => {
      const at = [0, 3, 13].map((d) => day(d).toISOString());
      const firm = (confidence: 'sure' | 'guess') =>
        look(at.map((a, i) => review({ at: a, confidence: i === 2 ? confidence : 'sure' })), []).firm;
      expect([firm('sure'), firm('guess')]).toEqual([1, 0]);
    });
    it('names the weakest topic only when there is enough to go on', () => {
      const signs = pack.questions.filter((q) => q.topics[0] === 'signs').slice(0, 12);
      const some = signs.map((q, i) => review({ questionId: q.id, at: day(0).toISOString(), ...(i < 4 ? wrong : {}) }));
      expect(look(some, []).weakest).toBe('signs');
      expect(look(some.slice(0, 5), []).weakest).toBeNull();
    });
  });
});
