import type { Plan } from '../core/plan';
import { isOver, type Session } from '../core/session';

const WEEK = 7 * 24 * 3600 * 1000;

type Props = {
  plan: Plan;
  session: Session | null;
  minutes: number;
  learned: number;
  total: number;
  firstReviewAt: string | undefined;
  lastBackupAt: string | undefined;
  offlinePercent: number;
  onUpdate: (() => void) | undefined;
  onBegin: () => void;
  onData: () => void;
  onConfusing: (() => void) | undefined;
};

function describe({ plan, session, minutes }: Props) {
  const parts = [
    plan.reviews.length > 0 && `${plan.reviews.length} câu ôn`,
    plan.fresh.length > 0 && `${plan.fresh.length} câu mới`,
  ].filter(Boolean).join(', ');
  if (session && !isOver(session)) {
    const left = Math.max(1, Math.ceil((session.minutes * 60 - session.elapsed) / 60));
    return { title: 'Phiên đang dở', detail: `Đã trả lời ${session.answered} câu, còn khoảng ${left} phút.`, action: 'Học tiếp' };
  }
  if (session) {
    const detail = `Đúng ${session.correct} trên ${session.answered} lượt trả lời.`;
    return { title: 'Xong phiên hôm nay', detail, action: parts ? 'Học thêm một phiên' : null };
  }
  if (!parts) return { title: 'Hôm nay không có câu cần ôn', detail: 'Bạn đã học hết bộ câu hỏi. Câu tiếp theo sẽ tự đến hạn.', action: null };
  return { title: `${minutes} phút hôm nay`, detail: `${parts}.`, action: 'Học hôm nay' };
}

export function Home(props: Props) {
  const { plan, session, learned, total, firstReviewAt, lastBackupAt, offlinePercent, onUpdate, onBegin, onData, onConfusing } = props;
  const { title, detail, action } = describe(props);
  const since = lastBackupAt ?? firstReviewAt;
  const backupDue = since !== undefined && Date.now() - Date.parse(since) >= WEEK;
  const later = plan.dueTotal - plan.reviews.length;
  const done = session !== null && isOver(session);

  return (
    <main className="page home">
      <header className="brand">LaiChac</header>
      <section className="today">
        <h1>{title}</h1>
        <p>{detail}</p>
        {later > 0 && !session && <p className="hint">Còn {later} câu ôn tồn lại, đã chia sang các ngày sau.</p>}
        {action && <button className={done ? 'secondary' : 'primary'} onClick={onBegin}>{action}</button>}
      </section>
      <section className="overall">
        <p><b>{learned}</b> trên {total} câu đã học</p>
        <progress max={total} value={learned} aria-label="Số câu đã học" />
        {onConfusing && <button className="quiet" onClick={onConfusing}>Xem các câu dễ nhầm</button>}
      </section>
      {backupDue && (
        <button className="reminder" onClick={onData}>
          {lastBackupAt ? 'Đã hơn 7 ngày chưa sao lưu tiến độ.' : 'Bạn chưa sao lưu tiến độ lần nào.'} <b>Sao lưu</b>
        </button>
      )}
      {onUpdate && <button className="reminder" onClick={onUpdate}>Có phiên bản mới. <b>Cập nhật</b></button>}
      <footer>
        <button className="quiet" onClick={onData}>Cài đặt và sao lưu</button>
        {'serviceWorker' in navigator && (
          <p className="hint">
            {offlinePercent === 100 ? 'Học được khi không có mạng' : `Đang tải để học khi không có mạng: ${offlinePercent}%`}
          </p>
        )}
      </footer>
    </main>
  );
}
