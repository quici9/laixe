import Dexie, { type EntityTable } from 'dexie';
import { makeBackup, newRecords, parseBackup, type Backup } from './backup';
import type { ExamRun } from './exam';
import type { Session } from './session';
import type { ExamResult, Report, Review } from './types';

type Meta = {
  deviceId: string;
  minutes: number;
  session: Session | null;
  /** A correct answer still waiting for "Chắc" or "Đoán". */
  pending: Review | null;
  /** The mock exam being taken. */
  exam: ExamRun | null;
  examConfig: string;
  lastBackupAt: string;
  safetyNoteSeen: boolean;
};

export class LaixeDb extends Dexie {
  reviews!: EntityTable<Review, 'id'>;
  reports!: EntityTable<Report, 'id'>;
  exams!: EntityTable<ExamResult, 'id'>;
  meta!: EntityTable<{ key: string; value: unknown }, 'key'>;

  constructor(name = 'laixe') {
    super(name);
    this.version(1).stores({ reviews: 'id, questionId, at', reports: 'id, questionId', meta: 'key' });
    this.version(2).stores({ exams: 'id, finishedAt' });
  }

  async get<K extends keyof Meta>(key: K): Promise<Meta[K] | undefined> {
    return (await this.meta.get(key))?.value as Meta[K] | undefined;
  }

  async set<K extends keyof Meta>(key: K, value: Meta[K]): Promise<void> {
    await this.meta.put({ key, value });
  }

  async deviceId(): Promise<string> {
    return this.transaction('rw', this.meta, async () => {
      const known = await this.get('deviceId');
      if (known) return known;
      const id = crypto.randomUUID();
      await this.set('deviceId', id);
      return id;
    });
  }

  /** Store an answer that needs no confidence, together with the session it belongs to. */
  async saveReview(review: Review, session: Session): Promise<void> {
    await this.transaction('rw', this.reviews, this.meta, async () => {
      // put, not add: another tab may already have settled this same pending answer.
      await this.reviews.put(review);
      await this.set('pending', null);
      await this.set('session', session);
    });
  }

  async holdReview(review: Review, session: Session): Promise<void> {
    await this.transaction('rw', this.meta, async () => {
      await this.set('pending', review);
      await this.set('session', session);
    });
  }

  /** The app was closed before a confidence was chosen: keep the answer without one. */
  async settlePending(): Promise<void> {
    await this.transaction('rw', this.reviews, this.meta, async () => {
      const pending = await this.get('pending');
      if (pending) await this.reviews.put(pending);
      await this.set('pending', null);
    });
  }

  /**
   * Keep an exam in progress. Returns what is stored now: a newer copy from another tab wins,
   * and null means the exam was finished or dropped there.
   */
  async saveRun(run: ExamRun): Promise<ExamRun | null> {
    return this.transaction('rw', this.meta, async () => {
      const kept = await this.get('exam');
      if (kept?.id !== run.id) return null;
      if (kept.rev >= run.rev) return kept;
      await this.set('exam', run);
      return run;
    });
  }

  /** Start an exam; if another tab started one first, return that one. */
  async beginRun(run: ExamRun): Promise<ExamRun> {
    return this.transaction('rw', this.meta, async () => {
      const running = await this.get('exam');
      if (running) return running;
      await this.set('exam', run);
      return run;
    });
  }

  async dropRun(id: string): Promise<void> {
    await this.transaction('rw', this.meta, async () => {
      if ((await this.get('exam'))?.id === id) await this.set('exam', null);
    });
  }

  /** Store a finished exam once. Null when it was dropped in another tab. */
  async saveExam(result: ExamResult, reviews: Review[]): Promise<ExamResult | null> {
    return this.transaction('rw', this.reviews, this.exams, this.meta, async () => {
      const known = await this.exams.get(result.id);
      if (known) return known;
      if ((await this.get('exam'))?.id !== result.id) return null;
      await this.exams.add(result);
      await this.reviews.bulkPut(reviews);
      await this.set('exam', null);
      return result;
    });
  }

  async exportBackup(now: Date): Promise<Backup> {
    return makeBackup(await this.reviews.orderBy('at').toArray(), await this.reports.toArray(), await this.exams.toArray(), now);
  }

  async importBackup(text: string): Promise<{ added: number; known: number; invalid: number }> {
    const { reviews, reports, exams, invalid } = parseBackup(text);
    return this.transaction('rw', this.reviews, this.reports, this.exams, async () => {
      const add = newRecords(await this.reviews.toCollection().primaryKeys(), reviews);
      await this.reviews.bulkAdd(add);
      await this.reports.bulkAdd(newRecords(await this.reports.toCollection().primaryKeys(), reports));
      await this.exams.bulkAdd(newRecords(await this.exams.toCollection().primaryKeys(), exams));
      return { added: add.length, known: reviews.length - add.length, invalid };
    });
  }
}

export const db = new LaixeDb();
