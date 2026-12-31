import { byTime } from '../core/progress';
import type { ExamConfig, ExamResult } from '../core/types';
import { formatDate } from './platform';

type Props = {
  configs: ExamConfig[];
  config: ExamConfig;
  exams: ExamResult[];
  learned: number;
  total: number;
  onConfig: (id: string) => void;
  onStart: () => void;
  onOpen: (exam: ExamResult) => void;
};

/** Share of the question set worth learning before mock exams tell anything. */
const WORTHWHILE = 0.7;
const SHOWN = 5;

export function ExamsScreen({ configs, config, exams, learned, total, onConfig, onStart, onOpen }: Props) {
  const wanted = Math.ceil(total * WORTHWHILE);
  const early = learned < wanted;
  const recent = [...exams].sort(byTime).slice(0, SHOWN);
  return (
    <main className="page exams">
      <h1>Thi thử</h1>
      <section>
        {configs.length > 1 && (
          <fieldset className="choice">
            <legend>Bạn sẽ thi khi nào?</legend>
            {configs.map((c) => (
              <label key={c.id}>
                <input type="radio" name="config" checked={c.id === config.id} onChange={() => onConfig(c.id)} />
                {c.validTo ? `Đến hết ${formatDate(`${c.validTo}T00:00`)}` : `Từ ${formatDate(`${c.validFrom}T00:00`)}`}
              </label>
            ))}
          </fieldset>
        )}
        <p className="big">{config.total} câu, {config.minutes} phút, đạt từ {config.pass} câu đúng.</p>
        {config.criticalFail && <p>Có một câu về tình huống mất an toàn nghiêm trọng. Sai câu này là trượt.</p>}
        {!config.distributionOfficial && <p className="hint">Thông tư 108/2026 không nêu số câu theo từng chương, nên phân bổ ở đây là tạm tính. Thông tư cũng không nêu câu điểm liệt.</p>}
        {early && <p className="note">Nên học ít nhất {wanted} câu rồi mới thi thử. Bạn đã học {learned} câu.</p>}
        <button className={early ? 'secondary' : 'primary'} onClick={onStart}>Bắt đầu thi thử</button>
        <p className="hint">Đồng hồ chạy liên tục, kể cả khi bạn rời ứng dụng. Mỗi tuần một đề là đủ.</p>
      </section>
      {recent.length > 0 && (
        <section>
          <h2>{exams.length > SHOWN ? `${SHOWN} đề gần nhất` : 'Các đề đã thi'}</h2>
          <div className="rows">
            {recent.map((e) => (
              <button key={e.id} onClick={() => onOpen(e)}>
                <b className={e.passed ? 'pass' : 'fail'}>{e.passed ? '✓ Đạt' : '✕ Chưa đạt'} {e.correct}/{e.questionIds.length}</b>
                <span className="hint">{formatDate(e.finishedAt)}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
