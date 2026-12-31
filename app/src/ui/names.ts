import type { LawCard, Topic } from '../core/types';

export const TOPICS: Record<Topic, string> = {
  signs: 'Biển báo, vạch kẻ đường',
  priority: 'Nhường đường, giao nhau',
  safety: 'Mất an toàn, rượu bia, tốc độ',
  maneuvers: 'Vượt, lùi, dừng đỗ, cao tốc',
  technique: 'Kỹ thuật lái',
  general: 'Văn hóa, sơ cứu, cấu tạo xe, quy định khác',
};

export const CHAPTERS: Record<number, string> = {
  1: 'Quy định chung, quy tắc giao thông',
  2: 'Văn hóa, đạo đức, cứu nạn',
  3: 'Kỹ thuật lái xe',
  4: 'Cấu tạo, sửa chữa',
  5: 'Báo hiệu đường bộ',
  6: 'Sa hình, xử lý tình huống',
};

export const CATEGORIES: Record<LawCard['category'], string> = {
  criminal: 'Trách nhiệm hình sự',
  fines: 'Mức phạt',
  points: 'Trừ điểm, tước giấy phép',
  prevention: 'Phòng ngừa tai nạn',
};
