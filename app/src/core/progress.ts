import { Rating, type Card } from 'ts-fsrs';
import { lastCounted, toGrade } from './schedule';
import type { ExamConfig, ExamResult, Pack, Review, Topic } from './types';

/** Next review at least this far away: the answer is settled, not just remembered from this week. */
const FIRM_DAYS = 21;
/** Below this many answered questions a percentage means little. */
const MIN_ANSWERED = 10;
const EXAMS_IN_A_ROW = 3;

export type TopicProgress = { topic: Topic; total: number; learned: number; correct: number };

export type Progress = {
  learned: number;
  firm: number;
  total: number;
  topics: TopicProgress[];
  weakest: Topic | null;
  /** Serious-safety questions whose latest counted answer is wrong. */
  criticalWrong: string[];
  /** Serious-safety questions not answered yet. */
  criticalLeft: number;
  goodExams: number;
  ready: boolean;
};

export const byTime = (a: ExamResult, b: ExamResult) =>
  Date.parse(b.finishedAt) - Date.parse(a.finishedAt) || (a.id < b.id ? 1 : -1);

export function measure(input: {
  pack: Pack; cards: Map<string, Card>; reviews: Review[]; exams: ExamResult[]; config: ExamConfig;
}): Progress {
  const { pack, cards, config } = input;
  const last = lastCounted(input.reviews);
  const topics = pack.topicOrder.map((topic) => {
    const questions = pack.questions.filter((q) => q.topics[0] === topic);
    const learned = questions.filter((q) => last.has(q.id));
    return { topic, total: questions.length, learned: learned.length, correct: learned.filter((q) => last.get(q.id)!.correct).length };
  });
  const rated = topics.filter((t) => t.learned >= MIN_ANSWERED && t.correct < t.learned);
  rated.sort((a, b) => a.correct / a.learned - b.correct / b.learned);
  const learned = pack.questions.filter((q) => last.has(q.id)).length;
  const criticalWrong = pack.questions.filter((q) => q.critical && last.get(q.id)?.correct === false).map((q) => q.id);
  const recent = input.exams.filter((e) => e.configId === config.id).sort(byTime).slice(0, EXAMS_IN_A_ROW);
  const firstBad = recent.findIndex((e) => !e.passed || e.correct < config.ready);
  const goodExams = firstBad < 0 ? recent.length : firstBad;
  // A long interval after a guess is not a firm memory.
  const firm = pack.questions.filter((q) => {
    const answer = last.get(q.id);
    return answer && toGrade(answer) === Rating.Good && (cards.get(q.id)?.scheduled_days ?? 0) >= FIRM_DAYS;
  }).length;
  return {
    learned, total: pack.questions.length, topics, criticalWrong, goodExams,
    firm, criticalLeft: pack.questions.filter((q) => q.critical && !last.has(q.id)).length,
    weakest: rated[0]?.topic ?? null,
    ready: learned === pack.questions.length && goodExams === EXAMS_IN_A_ROW && criticalWrong.length === 0,
  };
}
