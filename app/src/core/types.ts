export type Topic = 'signs' | 'priority' | 'safety' | 'maneuvers' | 'technique' | 'general';

export type Question = {
  id: string;
  number: number;
  chapter: number;
  text: string;
  images: string[];
  options: { key: number; text: string }[];
  correct: number;
  critical: boolean;
  topics: Topic[];
  examOnly: boolean;
  shuffle: boolean;
  sourcePage: number;
  explanation?: Explanation;
  confusionGroup?: string;
  lawNote?: { status: 'conflict' | 'incomplete'; provision: string; note: string };
};

export type Explanation = {
  why: string;
  /** Why the most tempting wrong answer is wrong. */
  trap?: string;
  /** Advice, not law. */
  realDriving?: string;
  basis: 'law' | 'technical' | 'unverified';
  /** Quotes are checked word for word against the source text when the pack is built. */
  citations: { docId: string; article: string; quote: string }[];
  status: 'verified' | 'needs_review';
  /** What exactly could not be confirmed. */
  caveat?: string;
};

/** Questions people mix up, with the one thing that tells them apart. */
export type ConfusionGroup = {
  id: string;
  title: string;
  difference: string;
  status: 'verified' | 'needs_review';
  members: { questionId: string; label: string }[];
};

export type ExamConfig = {
  id: string;
  validFrom: string;
  validTo?: string;
  total: number;
  minutes: number;
  pass: number;
  /** Correct answers wanted in practice before the app says "ready". */
  ready: number;
  criticalFail: boolean;
  /** Questions per chapter, plus "critical" where one serious-safety question is drawn separately. */
  distribution: Record<string, number>;
  distributionOfficial: boolean;
};

/** Written once when an exam ends. */
export type ExamResult = {
  id: string;
  configId: string;
  packId: string;
  startedAt: string;
  finishedAt: string;
  questionIds: string[];
  answers: (number | null)[];
  correct: number;
  criticalMissed: boolean;
  passed: boolean;
  timedOut: boolean;
  deviceId: string;
};

/** Written for this app, not an official question. */
export type LawCard = {
  id: string;
  category: 'criminal' | 'fines' | 'points' | 'prevention';
  question: string;
  answer: string;
  citations: { docId: string; article: string; quote: string }[];
  status: 'verified' | 'needs_review';
  caveat?: string;
};

export type Pack = {
  id: string;
  title: string;
  topicOrder: Topic[];
  documents: Record<string, { title: string; version: string }>;
  groups: ConfusionGroup[];
  exams: ExamConfig[];
  cards: LawCard[];
  questions: Question[];
};

export type Confidence = 'sure' | 'guess';

/** Append-only. Study state is always recomputed from these records. */
export type Review = {
  id: string;
  questionId: string;
  packId: string;
  at: string;
  chosen: number | null;
  correct: boolean;
  confidence: Confidence | null;
  ms: number;
  mode: 'daily' | 'exam' | 'drill';
  deviceId: string;
};

export type Report = { id: string; questionId: string; at: string; note: string };
