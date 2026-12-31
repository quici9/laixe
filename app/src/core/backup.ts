import type { Report, Review } from './types';

export type Backup = {
  app: 'laixe';
  version: 1;
  exportedAt: string;
  reviews: Review[];
  reports: Report[];
};

export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const isText = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const isTime = (v: unknown): v is string => isText(v, 40) && !Number.isNaN(Date.parse(v));
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Copy known fields only, so nothing unexpected from a file reaches the database. */
export function parseReview(v: unknown): Review | null {
  if (!isObject(v)) return null;
  const { id, questionId, packId, at, chosen, correct, confidence, ms, mode, deviceId } = v;
  if (!isText(id) || !isText(questionId) || !isText(packId) || !isTime(at) || !isText(deviceId)) return null;
  if (chosen !== null && !(Number.isInteger(chosen) && (chosen as number) >= 1 && (chosen as number) <= 9)) return null;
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

export function parseBackup(text: string): { reviews: Review[]; reports: Report[]; invalid: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('File này không phải bản sao lưu: không đọc được nội dung.');
  }
  if (!isObject(data) || data.app !== 'laixe' || !Array.isArray(data.reviews)) {
    throw new Error('File này không phải bản sao lưu của ứng dụng.');
  }
  if (data.version !== 1) throw new Error('Bản sao lưu này được tạo từ phiên bản mới hơn. Hãy cập nhật ứng dụng.');
  const rawReports = Array.isArray(data.reports) ? data.reports : [];
  const reviews = data.reviews.map(parseReview).filter((r) => r !== null);
  const reports = rawReports.map(parseReport).filter((r) => r !== null);
  return { reviews, reports, invalid: data.reviews.length + rawReports.length - reviews.length - reports.length };
}

export function makeBackup(reviews: Review[], reports: Report[], now: Date): Backup {
  return { app: 'laixe', version: 1, exportedAt: now.toISOString(), reviews, reports };
}

/** Records whose id is not stored yet, each at most once. */
export function newRecords<T extends { id: string }>(existing: Iterable<string>, incoming: T[]): T[] {
  const seen = new Set(existing);
  return incoming.filter((r) => !seen.has(r.id) && seen.add(r.id));
}
