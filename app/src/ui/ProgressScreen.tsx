import type { Progress } from '../core/progress';
import type { ExamConfig } from '../core/types';
import { TOPICS } from './names';

const percent = (part: number, whole: number) => Math.floor((100 * part) / whole);

export function ProgressScreen({ progress: p, config }: { progress: Progress; config: ExamConfig }) {
  const conditions = [
    { done: p.learned === p.total, text: `Học hết bộ câu hỏi: ${p.learned}/${p.total}` },
    { done: p.goodExams === 3, text: `3 đề thi thử liên tiếp đạt từ ${config.ready}/${config.total}: ${p.goodExams}/3` },
    {
      done: p.criticalLeft === 0 && p.criticalWrong.length === 0,
      text: p.criticalWrong.length > 0
        ? `Còn ${p.criticalWrong.length} câu mất an toàn nghiêm trọng đang sai`
        : p.criticalLeft > 0 ? `Còn ${p.criticalLeft} câu mất an toàn nghiêm trọng chưa học`
        : 'Không có câu mất an toàn nghiêm trọng nào đang sai',
    },
  ];
  return (
    <main className="page progress">
      <h1>Tiến độ</h1>
      <section>
        <h2>{p.ready ? 'Sẵn sàng đi thi' : 'Chưa sẵn sàng đi thi'}</h2>
        <ul className="checks">
          {conditions.map((c) => (
            <li key={c.text} className={c.done ? 'done' : undefined}>
              <span aria-hidden="true">{c.done ? '✓' : '○'}</span>
              <span>{c.text}<span className="visually-hidden">{c.done ? ', đã đạt' : ', chưa đạt'}</span></span>
            </li>
          ))}
        </ul>
        <p className="hint">Mức {config.ready}/{config.total} cao hơn điểm đạt {config.pass}, để khi thi thật vẫn còn khoảng dự phòng.</p>
        {!config.validTo && (
          <p className="hint">Tính theo bộ 600 câu năm 2025. Chưa có công bố chính thức về bộ câu hỏi dùng từ 01/3/2027.</p>
        )}
      </section>
      <section>
        <h2>Đã nhớ chắc {p.firm} câu</h2>
        <p className="hint">Là các câu có lịch ôn lại cách từ 3 tuần trở lên, không tính câu bạn vừa đoán.</p>
      </section>
      <section>
        <h2>Theo chủ đề</h2>
        {p.weakest && <p>Yếu nhất: <b>{TOPICS[p.weakest]}</b>.</p>}
        <p className="hint">Câu sai rồi làm lại đúng trong cùng ngày vẫn tính là sai, đến khi bạn trả lời đúng vào ngày khác.</p>
        <ul className="topics">
          {p.topics.map((t) => (
            <li key={t.topic}>
              <span>{TOPICS[t.topic]}</span>
              <progress max={t.total} value={t.learned} aria-label={`Đã học, ${TOPICS[t.topic]}`} />
              <span className="hint">
                Đã học {t.learned}/{t.total}{t.learned > 0 && `, đúng ${percent(t.correct, t.learned)}% ở ngày ôn gần nhất`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
