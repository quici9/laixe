import type { ExamResult, Report, Review } from './types';

export type Backup = {
  app: 'laixe';
  /** 2 added mock exams. */
  version: 1 | 2;
  exportedAt: string;
  reviews: Review[];
  reports: Report[];
  /** Missing in files made before mock exams existed. */
  exams?: ExamResult[];
};

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const isText = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
// Only what toISOString writes, in sane years: an extreme date would break every later start.
const isTime = (v: unknown): v is string =>
  isText(v, 40) && /^20[2-9]\d-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(v) && !Number.isNaN(Date.parse(v));
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const isChoice = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 9);

/** Copy known fields only, so nothing unexpected from a file reaches the database. */
export function parseReview(v: unknown): Review | null {
  if (!isObject(v)) return null;
  const { id, questionId, packId, at, chosen, correct, confidence, ms, mode, deviceId } = v;
  if (!isText(id) || !isText(questionId) || !isText(packId) || !isTime(at) || !isText(deviceId)) return null;
  if (!isChoice(chosen)) return null;
  if (typeof correct !== 'boolean' || (correct && chosen === null)) return null;
  if (confidence !== null && confidence !== 'sure' && confidence !== 'guess') return null;
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return null;
  if (mode !== 'daily' && mode !== 'exam' && mode !== 'drill') return null;
  return { id, questionId, packId, at, chosen: chosen as number | null, correct, confidence, ms, mode, deviceId };
}

function parseReport(v: unknown): Report | null {
  if (!isObject(v)) return null;
  const { id, questionId, at, note } = v;
  if (!isText(id) || !isText(questionId) || !isTime(at) || typeof note !== 'string' || note.length > 2000) return null;
  return { id, questionId, at, note };
}

function parseExam(v: unknown): ExamResult | null {
  if (!isObject(v)) return null;
  const { id, configId, packId, startedAt, finishedAt, questionIds, answers, correct, criticalMissed, passed, timedOut, deviceId } = v;
  if (!isText(id) || !isText(configId) || !isText(packId) || !isText(deviceId) || !isTime(startedAt) || !isTime(finishedAt)) return null;
  if (!Array.isArray(questionIds) || questionIds.length < 1 || questionIds.length > 200) return null;
  if (!questionIds.every((q) => isText(q)) || new Set(questionIds).size !== questionIds.length) return null;
  if (!Array.isArray(answers) || answers.length !== questionIds.length || !answers.every(isChoice)) return null;
  if (!Number.isInteger(correct) || (correct as number) < 0 || (correct as number) > answers.filter((a) => a !== null).length) return null;
  if (typeof criticalMissed !== 'boolean' || typeof passed !== 'boolean' || typeof timedOut !== 'boolean') return null;
  if ((passed && criticalMissed) || Date.parse(finishedAt) < Date.parse(startedAt)) return null;
  return {
    id, configId, packId, startedAt, finishedAt, questionIds: [...questionIds], answers: [...answers],
    correct: correct as number, criticalMissed, passed, timedOut, deviceId,
  };
}

export function parseBackup(text: string): { reviews: Review[]; reports: Report[]; exams: ExamResult[]; invalid: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('File này không phải bản sao lưu: không đọc được nội dung.');
  }
  if (!isObject(data) || data.app !== 'laixe' || !Array.isArray(data.reviews)) {
    throw new Error('File này không phải bản sao lưu của ứng dụng.');
  }
  if (data.version !== 1 && data.version !== 2) throw new Error('Bản sao lưu này được tạo từ phiên bản mới hơn. Hãy cập nhật ứng dụng.');
  const rawReports = Array.isArray(data.reports) ? data.reports : [];
  const reviews = data.reviews.map(parseReview).filter((r) => r !== null);
  const reports = rawReports.map(parseReport).filter((r) => r !== null);
  const rawExams = Array.isArray(data.exams) ? data.exams : [];
  const exams = rawExams.map(parseExam).filter((e) => e !== null);
  const invalid = data.reviews.length + rawReports.length + rawExams.length - reviews.length - reports.length - exams.length;
  return { reviews, reports, exams, invalid };
}

export function makeBackup(reviews: Review[], reports: Report[], exams: ExamResult[], now: Date): Backup {
  return { app: 'laixe', version: 2, exportedAt: now.toISOString(), reviews, reports, exams };
}

/** Records whose id is not stored yet, each at most once. */
export function newRecords<T extends { id: string }>(existing: Iterable<string>, incoming: T[]): T[] {
  const seen = new Set(existing);
  return incoming.filter((r) => !seen.has(r.id) && seen.add(r.id));
}
