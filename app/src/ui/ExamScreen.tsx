import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../core/db';
import { answerExam, finishExam, moveTo, remaining, type ExamRun } from '../core/exam';
import type { ExamConfig, ExamResult, Question } from '../core/types';
import { Figure } from './Figure';

type Props = {
  initial: ExamRun;
  config: ExamConfig;
  byId: Map<string, Question>;
  deviceId: string;
  onFinish: (result: ExamResult) => void;
  /** Dropped here, or already ended in another tab. */
  onGone: () => void;
};

/** Buttons change under the finger; the second tap of a double tap must not count. */
const SETTLE_MS = 400;

const clock = (ms: number) => {
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

export function ExamScreen({ initial, config, byId, deviceId, onFinish, onGone }: Props) {
  const [run, setRun] = useState(initial);
  const [left, setLeft] = useState(() => remaining(initial, new Date()));
  const [failed, setFailed] = useState<'answer' | 'finish' | 'drop' | null>(null);
  const [dropping, setDropping] = useState(false);
  const latest = useRef(initial);
  const shownAt = useRef(performance.now());
  const finishing = useRef(false);
  const gaveUp = useRef(false);
  const settledAt = useRef(performance.now() + SETTLE_MS);
  const heading = useRef<HTMLHeadingElement>(null);
  const scroller = useRef<HTMLElement>(null);
  const overview = useRef<HTMLDialogElement>(null);

  const total = run.questionIds.length;
  const question = byId.get(run.questionIds[run.index]!);
  const answered = run.answers.filter((a) => a !== null).length;

  const settle = () => { settledAt.current = performance.now() + SETTLE_MS; };
  const settling = () => performance.now() < settledAt.current;

  const store = useCallback((next: ExamRun) => {
    latest.current = next;
    setRun(next);
    db.saveRun(next).then(
      (kept) => {
        setFailed(null);
        if (finishing.current) return;
        if (!kept) onGone();
        else if (kept !== next) {
          // Another tab went further with this exam.
          latest.current = kept;
          setRun(kept);
        }
      },
      (error) => {
        console.error(error);
        setFailed('answer');
      },
    );
  }, [onGone]);

  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const kept = await db.get('exam');
      const current = kept?.id === latest.current.id && kept.rev > latest.current.rev ? kept : latest.current;
      const last = moveTo(current, current.index, performance.now() - shownAt.current);
      const { result, reviews } = finishExam(last, config, byId, new Date(), deviceId);
      const saved = await db.saveExam(result, reviews);
      if (saved) onFinish(saved);
      else onGone();
    } catch (error) {
      console.error(error);
      finishing.current = false;
      overview.current?.close();
      setFailed('finish');
    }
  }, [byId, config, deviceId, onFinish, onGone]);

  // The wall clock decides; the timer only refreshes the display, so a pause in the background is harmless.
  useEffect(() => {
    const tick = () => {
      const now = remaining(latest.current, new Date());
      setLeft(now);
      if (now === 0 && !gaveUp.current) {
        gaveUp.current = true; // On a failed save the learner retries by hand, not every half second.
        void finish();
      }
    };
    const timer = setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [finish]);

  const go = useCallback((index: number) => {
    if (finishing.current || settling() || index < 0 || index >= total) return;
    settle();
    store(moveTo(latest.current, index, performance.now() - shownAt.current));
    shownAt.current = performance.now();
    overview.current?.close();
  }, [store, total]);

  const choose = useCallback((key: number) => {
    if (finishing.current || settling() || remaining(latest.current, new Date()) === 0) return;
    store(answerExam(latest.current, key));
  }, [store]);

  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [run.index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.key === 'Enter' && (e.target as Element).closest('button, summary')) return;
      const option = question?.options[Number(e.key) - 1];
      if (/^[1-9]$/.test(e.key) && option) choose(option.key);
      else if (e.key === 'ArrowRight' || e.key === 'Enter') go(run.index + 1);
      else if (e.key === 'ArrowLeft') go(run.index - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choose, go, question, run.index]);

  const drop = async () => {
    try {
      finishing.current = true;
      await db.dropRun(run.id);
      onGone();
    } catch (error) {
      console.error(error);
      finishing.current = false;
      overview.current?.close();
      setFailed('drop');
    }
  };

  const showOverview = () => {
    if (settling()) return;
    settle();
    setDropping(false);
    overview.current?.showModal();
    overview.current?.querySelector<HTMLElement>('[aria-current]')?.focus();
  };

  const minutes = Math.ceil(left / 60_000);
  const last = run.index === total - 1;
  return (
    <div className="session exam">
      <header>
        <button className="quiet" onClick={showOverview}>Câu {run.index + 1}/{total}</button>
        <span className="hint">Đã trả lời {answered}</span>
        <span className={left <= 5 * 60_000 ? 'clock short' : 'clock'} role="timer" aria-label="Thời gian còn lại">{clock(left)}</span>
      </header>
      <p className="visually-hidden" role="status">{minutes === 5 || minutes === 1 ? `Còn ${minutes} phút` : ''}</p>

      <main className="question" ref={scroller}>
        <h1 ref={heading} tabIndex={-1}>{question ? question.text : 'Câu này không còn trong bộ câu hỏi.'}</h1>
        {question && <Figure key={question.id} question={question} />}
        <ol className="options">
          {question?.options.map((o, i) => {
            const chosen = run.answers[run.index] === o.key;
            return (
              <li key={o.key}>
                <button className={chosen ? 'chosen' : undefined} aria-pressed={chosen} onClick={() => choose(o.key)}>
                  <span className="key" aria-hidden="true">{i + 1}</span>
                  <span>{o.text}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </main>

      <footer className="actions">
        {failed === 'answer' && <p role="alert">Không lưu được bài làm. Hãy chọn lại đáp án.</p>}
        {failed === 'finish' && (
          <p role="alert">Chưa nộp được bài. <button className="quiet" onClick={() => void finish()}>Thử lại</button></p>
        )}
        {failed === 'drop' && <p role="alert">Chưa bỏ được đề. Hãy thử lại.</p>}
        <div className="pair">
          <button className="secondary" disabled={run.index === 0} onClick={() => go(run.index - 1)}>Câu trước</button>
          {last
            ? <button className="primary" onClick={showOverview}>Nộp bài</button>
            : <button className="primary" onClick={() => go(run.index + 1)}>Câu tiếp</button>}
        </div>
      </footer>

      <dialog className="sheet overview" ref={overview} aria-labelledby="overview-title">
        <h2 id="overview-title">{dropping ? 'Bỏ đề này?' : answered === total ? 'Đã trả lời đủ các câu' : `Còn ${total - answered} câu chưa trả lời`}</h2>
        {!dropping && <ol className="grid">
          {run.questionIds.map((id, i) => (
            <li key={id}>
              <button className={run.answers[i] !== null ? 'done' : undefined} aria-current={i === run.index ? 'step' : undefined}
                aria-label={`Câu ${i + 1}, ${run.answers[i] !== null ? 'đã trả lời' : 'chưa trả lời'}`} onClick={() => go(i)}>
                {i + 1}
              </button>
            </li>
          ))}
        </ol>}
        {dropping ? (
          <>
            <p role="alert">Bài làm sẽ mất và không được tính.</p>
            <div className="pair">
              <button className="secondary" onClick={() => { if (!settling()) void drop(); }}>Bỏ đề</button>
              <button className="primary" onClick={() => { settle(); setDropping(false); }}>Giữ lại</button>
            </div>
          </>
        ) : (
          <>
            <div className="pair">
              <button className="secondary" onClick={() => { settle(); overview.current?.close(); }}>Làm tiếp</button>
              <button className="primary" onClick={() => { if (!settling()) void finish(); }}>Nộp bài</button>
            </div>
            <button className="quiet" onClick={() => { if (!settling()) { settle(); setDropping(true); } }}>Bỏ đề này</button>
          </>
        )}
      </dialog>
    </div>
  );
}
