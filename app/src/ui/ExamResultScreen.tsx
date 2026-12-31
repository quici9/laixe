import { useEffect, useRef, useState } from 'react';
import type { ExamConfig, ExamResult, Pack, Question } from '../core/types';
import { ExplanationView } from './ExplanationView';
import { Figure } from './Figure';
import { CHAPTERS } from './names';
import { formatDate } from './platform';

type Props = { exam: ExamResult; config: ExamConfig | undefined; byId: Map<string, Question>; pack: Pack; onBack: () => void };

export function ExamResultScreen({ exam, config, byId, pack, onBack }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const total = exam.questionIds.length;
  const items = exam.questionIds.map((id, i) => ({ place: i + 1, question: byId.get(id), chosen: exam.answers[i]! }));
  const isRight = (x: (typeof items)[number]) => x.chosen !== null && x.question?.correct === x.chosen;
  const wrong = items.filter((x) => !isRight(x));
  const chapters = [...new Set(items.map((x) => x.question?.chapter).filter((c) => c !== undefined))];
  const minutes = Math.max(1, Math.round((Date.parse(exam.finishedAt) - Date.parse(exam.startedAt)) / 60_000));
  const missing = config ? config.pass - exam.correct : 0;

  return (
    <main className="page result">
      <button className="quiet back" onClick={onBack}>‹ Thi thử</button>
      <header>
        <h1 ref={heading} tabIndex={-1} className={exam.passed ? 'pass' : 'fail'}>
          {exam.passed ? '✓ Đạt' : '✕ Chưa đạt'}: {exam.correct}/{total}
        </h1>
        <p>
          {exam.timedOut ? 'Hết giờ, bài được tự nộp.' : `Làm trong ${minutes} phút.`}
          {!exam.passed && missing > 0 && ` Thiếu ${missing} câu đúng.`}
          {exam.criticalMissed && ' Sai câu về tình huống mất an toàn nghiêm trọng nên trượt.'}
        </p>
        <p className="hint">{formatDate(exam.finishedAt)}. Câu sai sẽ được ôn lại trong các phiên hằng ngày.</p>
      </header>

      <section>
        <h2>Theo chương</h2>
        <ul className="plain">
          {chapters.map((c) => {
            const own = items.filter((x) => x.question?.chapter === c);
            return <li key={c}><span>{CHAPTERS[c]}</span><b>{own.filter(isRight).length}/{own.length}</b></li>;
          })}
        </ul>
      </section>

      <section>
        <h2>{wrong.length > 0 ? `${wrong.length} câu sai hoặc bỏ trống` : 'Không có câu sai'}</h2>
        {wrong.map((x) => <Wrong key={x.place} {...x} pack={pack} />)}
      </section>
    </main>
  );
}

function Wrong({ place, question, chosen, pack }: { place: number; question: Question | undefined; chosen: number | null; pack: Pack }) {
  // Fifty figures at once would be slow on a phone; build each one when it is opened.
  const [open, setOpen] = useState(false);
  if (!question) return <p className="hint">Câu {place}: không còn trong bộ câu hỏi.</p>;
  const text = (key: number | null) => question.options.find((o) => o.key === key)?.text;
  return (
    <details onToggle={(e) => { if (e.target === e.currentTarget) setOpen(e.currentTarget.open); }}>
      <summary>Câu {place}. {question.text}</summary>
      {open && (
        <div className="after">
          <Figure question={question} />
          <p className="answer wrong">✕ {chosen === null ? 'Bỏ trống' : <>Bạn chọn: {text(chosen)}</>}</p>
          <p className="answer right">✓ Đáp án đúng: {text(question.correct)}</p>
          {question.lawNote && <p className="note">{question.lawNote.note} Khi thi, vẫn chọn đáp án chính thức.</p>}
          <ExplanationView question={question} pack={pack} />
        </div>
      )}
    </details>
  );
}
