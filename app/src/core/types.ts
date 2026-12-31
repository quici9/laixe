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
  lawNote?: { status: 'conflict' | 'incomplete'; provision: string; note: string };
};

export type Pack = { id: string; title: string; topicOrder: Topic[]; questions: Question[] };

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
