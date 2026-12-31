import { useEffect, useRef, useState } from 'react';
import { MAX_BACKUP_BYTES } from '../core/backup';
import { db } from '../core/db';
import { dayKey } from '../core/session';
import { formatDate } from './platform';

type Place = 'minutes' | 'backup' | 'import';
type Message = { place: Place; text: string; bad?: boolean };

type Props = { minutes: number; lastBackupAt: string | undefined; packTitle: string; onBack: () => void };

/** False when this browser cannot share the file. Rejects only when the user cancels. */
async function share(file: File): Promise<boolean> {
  if (!navigator.canShare?.({ files: [file] })) return false;
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    return false; // Chrome on Mac claims it can share .json files, then refuses.
  }
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function DataScreen({ minutes: initialMinutes, lastBackupAt, packTitle, onBack }: Props) {
  const [minutes, setMinutes] = useState(initialMinutes);
  const [backedUpAt, setBackedUpAt] = useState(lastBackupAt);
  const [file, setFile] = useState<File>();
  const [message, setMessage] = useState<Message>();
  const picker = useRef<HTMLInputElement>(null);

  // Prepared ahead of time: iOS only opens the share sheet directly from a tap.
  const prepare = async () => {
    const now = new Date();
    const data = await db.exportBackup(now);
    setFile(new File([JSON.stringify(data)], `laichac-${dayKey(now)}.json`, { type: 'application/json' }));
  };
  useEffect(() => {
    prepare().catch(() => setMessage({ place: 'backup', text: 'Không đọc được dữ liệu trên máy.', bad: true }));
  }, []);

  const changeMinutes = (value: number) => {
    setMinutes(value);
    db.set('minutes', value).catch(() => setMessage({ place: 'minutes', text: 'Không lưu được cài đặt.', bad: true }));
  };

  const backUp = async () => {
    if (!file) return;
    try {
      if (!(await share(file))) download(file);
      const at = new Date().toISOString();
      await db.set('lastBackupAt', at);
      setBackedUpAt(at);
      setMessage({ place: 'backup', text: 'Đã tạo file sao lưu.' });
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
      setMessage({ place: 'backup', text: 'Chưa sao lưu được. Hãy thử lại.', bad: true });
    }
  };

  const restore = async (picked: File | undefined) => {
    if (!picked) return;
    try {
      if (picked.size > MAX_BACKUP_BYTES) throw new Error('File quá lớn, không phải bản sao lưu của ứng dụng.');
      const { added, known, invalid } = await db.importBackup(await picked.text());
      const skipped = invalid > 0 ? ` Bỏ qua ${invalid} bản ghi hỏng.` : '';
      setMessage({ place: 'import', text: `Đã thêm ${added} lượt trả lời, ${known} lượt đã có sẵn.${skipped}` });
      await prepare();
    } catch (error) {
      setMessage({ place: 'import', text: (error as Error).message || 'Không nhập được file này.', bad: true });
    }
  };

  // Always rendered, so screen readers notice when the text arrives.
  const status = (place: Place) => (
    <p className={message?.bad ? 'message bad' : 'message'} role="status">
      {message?.place === place ? message.text : ''}
    </p>
  );

  return (
    <main className="page data">
      <button className="quiet back" onClick={onBack}>‹ Trang chính</button>
      <h1>Cài đặt và sao lưu</h1>

      <section>
        <h2>Thời lượng mỗi phiên</h2>
        <label className="range">
          <input type="range" min={10} max={15} value={minutes} aria-label="Số phút mỗi phiên"
            onChange={(e) => changeMinutes(Number(e.target.value))} />
          <output>{minutes} phút</output>
        </label>
        {status('minutes')}
      </section>

      <section>
        <h2>Sao lưu tiến độ</h2>
        <p>Tiến độ chỉ nằm trên máy này. Trên iPhone, chọn <b>Lưu vào Tệp</b> để cất vào iCloud Drive.</p>
        <button className="primary" disabled={!file} onClick={() => void backUp()}>Sao lưu</button>
        {status('backup')}
        <p className="hint">{backedUpAt ? `Lần gần nhất: ${formatDate(backedUpAt)}` : 'Chưa sao lưu lần nào.'}</p>
      </section>

      <section>
        <h2>Nhập từ máy khác</h2>
        <p>Dữ liệu được gộp vào, không ghi đè tiến độ đang có.</p>
        <button className="secondary" onClick={() => picker.current?.click()}>Chọn file sao lưu</button>
        {status('import')}
        <input ref={picker} type="file" accept=".json,application/json" hidden
          onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} />
      </section>

      <section className="hint">
        <p>Phần giải thích do AI soạn. Trích dẫn được máy so khớp từng chữ với văn bản luật, nhưng lời giải thích vẫn có thể sai: gặp chỗ đáng ngờ, bấm “Báo lỗi câu này”.</p>
        <p>{packTitle}. Chưa có công bố chính thức về bộ câu hỏi dùng từ 01/3/2027, nên nội dung thi có thể thay đổi.</p>
      </section>
    </main>
  );
}
