import type { ExamConfig, ExamResult, Question, Review } from './types';

/** An exam in progress. Plain data, so it survives iOS closing the app. */
export type ExamRun = {
  id: string;
  configId: string;
  packId: string;
  startedAt: string;
  minutes: number;
  questionIds: string[];
  /** The one question that fails the exam by itself, where the rules have one. */
  criticalId: string | null;
  answers: (number | null)[];
  /** Questions that were on screen; the others say nothing about what the learner knows. */
  seen: boolean[];
  ms: number[];
  index: number;
  /** Goes up with every change, so a tab holding an old copy cannot overwrite a newer one. */
  rev: number;
};

const LONGEST_MS = 120_000;

/** Rules in force on a date; the newest ones when nothing matches. */
export function currentConfigs(configs: ExamConfig[], today: string): ExamConfig[] {
  return configs.filter((c) => !c.validTo || c.validTo >= today).sort((a, b) => (a.validFrom < b.validFrom ? 1 : -1));
}

function sample<T>(items: T[], count: number, random: () => number): T[] {
  const pool = [...items];
  if (pool.length < count) throw new Error(`exam: ${count} questions wanted, ${pool.length} available`);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, count);
}

/** Draw the questions chapter by chapter. A question can only be drawn once. */
export function drawExam(config: ExamConfig, questions: Question[], random: () => number) {
  const separate = config.distribution.critical ?? 0;
  const drawn: Question[] = [];
  let criticalId: string | null = null;
  for (const [part, count] of Object.entries(config.distribution)) {
    const pool = part === 'critical'
      ? questions.filter((q) => q.critical)
      // With a separate critical question, the chapters must not bring in a second one.
      : questions.filter((q) => q.chapter === Number(part) && !(separate > 0 && q.critical));
    const picked = sample(pool, count, random);
    if (part === 'critical') criticalId = picked[0]?.id ?? null;
    drawn.push(...picked);
  }
  if (drawn.length !== config.total) throw new Error('exam: the distribution does not add up to the total');
  drawn.sort((a, b) => a.chapter - b.chapter);
  return { questionIds: drawn.map((q) => q.id), criticalId };
}

export function startExam(
  config: ExamConfig, packId: string, questions: Question[], now: Date, id: string, random: () => number,
): ExamRun {
  const { questionIds, criticalId } = drawExam(config, questions, random);
  return {
    id, configId: config.id, packId, startedAt: now.toISOString(), minutes: config.minutes, questionIds, criticalId,
    answers: questionIds.map(() => null), seen: questionIds.map((_, i) => i === 0), ms: questionIds.map(() => 0), index: 0, rev: 0,
  };
}

const deadline = (run: ExamRun) => Date.parse(run.startedAt) + run.minutes * 60_000;

/** Milliseconds left by the wall clock, so time in the background counts as in a real exam. */
export function remaining(run: ExamRun, now: Date): number {
  return Math.min(run.minutes * 60_000, Math.max(0, deadline(run) - now.getTime()));
}

export function answerExam(run: ExamRun, chosen: number): ExamRun {
  return { ...run, rev: run.rev + 1, answers: run.answers.map((a, i) => (i === run.index ? chosen : a)) };
}

/** Leave the current question after `ms` on it. */
export function moveTo(run: ExamRun, index: number, ms: number): ExamRun {
  const to = Math.min(run.questionIds.length - 1, Math.max(0, index));
  return {
    ...run,
    rev: run.rev + 1,
    index: to,
    seen: run.seen.map((s, i) => s || i === to),
    ms: run.ms.map((m, i) => (i === run.index ? Math.min(LONGEST_MS, m + Math.max(0, Math.round(ms))) : m)),
  };
}

/**
 * Grade the exam. Handed in late, it counts as handed in at the deadline.
 * Record ids derive from the exam id, so finishing twice cannot store anything twice.
 */
export function finishExam(run: ExamRun, config: ExamConfig, byId: Map<string, Question>, now: Date, deviceId: string) {
  const timedOut = remaining(run, now) === 0;
  const finishedAt = new Date(Math.max(Date.parse(run.startedAt), Math.min(now.getTime(), deadline(run)))).toISOString();
  const right = run.questionIds.map((id, i) => run.answers[i] !== null && byId.get(id)?.correct === run.answers[i]);
  const correct = right.filter(Boolean).length;
  const criticalMissed = config.criticalFail && run.criticalId !== null && !right[run.questionIds.indexOf(run.criticalId)];
  const result: ExamResult = {
    id: run.id, configId: run.configId, packId: run.packId, startedAt: run.startedAt, finishedAt,
    questionIds: run.questionIds, answers: run.answers, correct, criticalMissed,
    passed: correct >= config.pass && !criticalMissed, timedOut, deviceId,
  };
  const reviews = run.questionIds.flatMap((questionId, i): Review[] => (run.seen[i] && byId.has(questionId) ? [{
    id: `${run.id}:${i + 1}`, questionId, packId: run.packId, at: finishedAt, chosen: run.answers[i]!,
    correct: right[i]!, confidence: null, ms: run.ms[i]!, mode: 'exam', deviceId,
  }] : []));
  return { result, reviews };
}
