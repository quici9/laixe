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

export type Pack = {
  id: string;
  title: string;
  topicOrder: Topic[];
  documents: Record<string, { title: string; version: string }>;
  groups: ConfusionGroup[];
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
