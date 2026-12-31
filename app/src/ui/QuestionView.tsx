import { useEffect, useRef, useState } from 'react';
import { db } from '../core/db';
import type { Confidence, Pack, Question } from '../core/types';
import { ExplanationView } from './ExplanationView';
import { packUrl } from './platform';

type Props = {
  question: Question;
  pack: Pack;
  options: Question['options'];
  repeated: boolean;
  result: { chosen: number | null; correct: boolean } | null;
  saveFailed: boolean;
  settling: boolean;
  onChoose: (key: number | null) => void;
  onNext: (confidence: Confidence | null) => void;
};

export function QuestionView({ question, pack, options, repeated, result, saveFailed, settling, onChoose, onNext }: Props) {
  const zoom = useRef<HTMLDialogElement>(null);
  const report = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const verdict = useRef<HTMLParagraphElement>(null);
  const correct = useRef<HTMLLIElement>(null);
  const [large, setLarge] = useState(false);
  const image = question.images[0] && packUrl(`images/${question.images[0]}`);
  const tags = [
    repeated && 'Hỏi lại',
    question.critical && 'Dễ gây tai nạn',
    question.examOnly && 'Chủ yếu để thi',
  ].filter(Boolean);

  // Move focus with the content, so keyboard and screen-reader users are never left behind.
  const answered = result !== null;
  const missed = result?.correct === false;
  useEffect(() => {
    if (!answered) {
      heading.current?.focus({ preventScroll: true });
      return;
    }
    verdict.current?.focus({ preventScroll: true });
    // After a miss the reason matters most: put the right option on top, the explanation below it.
    correct.current?.scrollIntoView({ block: missed || question.lawNote ? 'start' : 'nearest' });
  }, [answered, missed, question.lawNote]);
  const answerText = question.options.find((o) => o.key === question.correct)?.text;

  return (
    <>
      <main className="question">
        <p className="hint">{[`Câu ${question.number}`, ...tags].join(' · ')}</p>
        <h1 ref={heading} tabIndex={-1}>{question.text}</h1>
        {image && (
          <button className="figure" onClick={() => zoom.current?.showModal()} aria-label="Phóng to hình">
            <img src={image} alt={`Hình của câu ${question.number}`} />
          </button>
        )}
        <ol className="options">
          {options.map((o, i) => {
            const right = result && o.key === question.correct;
            const wrong = result && !right && o.key === result.chosen;
            return (
              <li key={o.key} ref={o.key === question.correct ? correct : undefined}>
                <button
                  className={right ? 'right' : wrong ? 'wrong' : undefined}
                  disabled={result !== null}
                  aria-disabled={settling || undefined}
                  onClick={() => onChoose(o.key)}
                >
                  <span className="key" aria-hidden="true">{right ? '✓' : wrong ? '✕' : i + 1}</span>
                  <span>
                    {o.text}
                    {right && <small>Đáp án đúng</small>}
                    {wrong && <small>Bạn chọn</small>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
        {result && (
          <div className="after">
            {question.lawNote && (
              <aside>
                <b>{question.lawNote.status === 'conflict' ? 'Đáp án có thể lệch luật hiện hành' : 'Luật hiện hành có bổ sung'}</b>
                <p>{question.lawNote.note} Khi thi, vẫn chọn đáp án chính thức.</p>
                <p className="hint">{question.lawNote.provision}</p>
              </aside>
            )}
            {missed && image && (
              // The figure above has scrolled away, and the explanation talks about it.
              <button className="figure again" onClick={() => zoom.current?.showModal()} aria-label="Xem lại hình">
                <img src={image} alt="" />
              </button>
            )}
            <ExplanationView question={question} pack={pack} />
          </div>
        )}
        <button className="quiet report" onClick={() => report.current?.showModal()}>Báo lỗi câu này</button>
      </main>

      <footer className="actions">
        {saveFailed && <p role="alert">Không lưu được câu trả lời. Hãy bấm lại.</p>}
        {result && (
          <p ref={verdict} tabIndex={-1} className={`verdict ${result.correct ? 'right' : 'wrong'}`}>
            {result.correct ? '✓ Đúng. Bạn chắc hay đoán?' : result.chosen === null ? '✕ Chưa biết' : '✕ Sai'}
            {!result.correct && <span className="visually-hidden">. Đáp án đúng: {answerText}</span>}
          </p>
        )}
        {!result && <button className="secondary" aria-disabled={settling || undefined} onClick={() => onChoose(null)}>Không biết</button>}
        {result && !result.correct && <button className="primary" aria-disabled={settling || undefined} onClick={() => onNext(null)}>Câu tiếp</button>}
        {result?.correct && (
          <div className="pair">
            <button className="secondary" aria-disabled={settling || undefined} onClick={() => onNext('guess')}>Đoán</button>
            <button className="primary" aria-disabled={settling || undefined} onClick={() => onNext('sure')}>Chắc</button>
          </div>
        )}
      </footer>

      {image && (
        <dialog className="zoom" ref={zoom} onClose={() => setLarge(false)} aria-label="Hình phóng to">
          <div className={large ? 'large' : undefined}>
            <img src={image} alt={`Hình của câu ${question.number}`} onClick={() => setLarge(!large)} />
          </div>
          <button className="secondary" onClick={() => zoom.current?.close()}>Đóng</button>
        </dialog>
      )}
      <ReportDialog dialog={report} questionId={question.id} />
    </>
  );
}

function ReportDialog({ dialog, questionId }: { dialog: React.RefObject<HTMLDialogElement | null>; questionId: string }) {
  const [note, setNote] = useState('');
  const [status, setStatus] = useState<'idle' | 'saved' | 'failed'>('idle');
  const send = async () => {
    try {
      await db.reports.add({ id: crypto.randomUUID(), questionId, at: new Date().toISOString(), note: note.trim() });
      setNote('');
      setStatus('saved');
    } catch {
      setStatus('failed');
    }
  };
  return (
    <dialog className="sheet" ref={dialog} onClose={() => setStatus('idle')} aria-labelledby="report-title">
      <h2 id="report-title">Báo lỗi câu này</h2>
      {status === 'saved' ? (
        <p>Đã ghi lại trên máy. Báo lỗi sẽ có trong file sao lưu.</p>
      ) : (
        <>
          <label htmlFor="report-note">Lỗi gì? Có thể để trống.</label>
          <textarea id="report-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
          {status === 'failed' && <p role="alert">Không lưu được. Hãy thử lại.</p>}
        </>
      )}
      <div className="pair">
        <button className="secondary" onClick={() => dialog.current?.close()}>Đóng</button>
        {status !== 'saved' && <button className="primary" onClick={() => void send()}>Ghi lại</button>}
      </div>
    </dialog>
  );
}
