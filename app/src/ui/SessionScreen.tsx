import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { db } from '../core/db';
import { advance, isOver, record, shuffled, type Session } from '../core/session';
import type { Confidence, Pack, Question, Review } from '../core/types';
import { QuestionView } from './QuestionView';

type Props = {
  initial: Session;
  byId: Map<string, Question>;
  pack: Pack;
  deviceId: string;
  onExit: () => void;
};

type Answer = { review: Review; session: Session };

/** Longest time one question may add, so a phone left on the table does not eat the session. */
const MAX_SECONDS_PER_QUESTION = 120;
/** Buttons change under the finger; a double tap must not answer the next question. */
const SETTLE_MS = 400;

export function SessionScreen({ initial, byId, pack, deviceId, onExit }: Props) {
  const [session, setSession] = useState(initial);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const spent = useRef(0);
  const busy = useRef(false);
  const [settling, setSettling] = useState(true);

  const question = session.current ? byId.get(session.current) : undefined;
  const turn = session.answered;
  const answered = answer !== null;

  useLayoutEffect(() => {
    setSettling(true);
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [turn, answered]);

  useEffect(() => {
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      // Background time is not study time; timers also pause there, so cap each step.
      if (document.visibilityState === 'visible') {
        spent.current = Math.min(MAX_SECONDS_PER_QUESTION, spent.current + Math.min(2, (now - last) / 1000));
        setSeconds(spent.current);
      }
      last = now;
    }, 500);
    return () => clearInterval(timer);
  }, []);

  const options = useMemo(() => {
    if (!question) return [];
    return question.shuffle ? shuffled(question.options, `${question.id}:${session.day}:${turn}`) : question.options;
  }, [question, session.day, turn]);

  /** Run one save at a time; on failure stay on the question so nothing is lost silently. */
  const save = useCallback(async (work: () => Promise<void>, after: () => void) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
      setSaveFailed(false);
      after();
    } catch (error) {
      console.error(error);
      setSaveFailed(true);
    } finally {
      busy.current = false;
    }
  }, []);

  const choose = useCallback((chosen: number | null) => {
    if (!question || answer || settling) return;
    const correct = chosen === question.correct;
    const review: Review = {
      id: crypto.randomUUID(), questionId: question.id, packId: pack.id, at: new Date().toISOString(),
      chosen, correct, confidence: null, ms: Math.round(spent.current * 1000), mode: 'daily', deviceId,
    };
    const recorded = record({ ...session, elapsed: session.elapsed + spent.current }, correct);
    const base = spent.current;
    void save(
      () => (correct ? db.holdReview(review, advance(recorded)) : db.saveReview(review, advance(recorded))),
      () => setAnswer({ review, session: { ...recorded, elapsed: recorded.elapsed - base } }),
    );
  }, [answer, deviceId, pack.id, question, save, session, settling]);

  const next = useCallback((confidence: Confidence | null) => {
    if (!answer || settling) return;
    const following = advance({ ...answer.session, elapsed: answer.session.elapsed + spent.current });
    void save(
      () => (answer.review.correct
        ? db.saveReview({ ...answer.review, confidence }, following)
        : db.set('session', following)),
      () => {
        spent.current = 0;
        setSeconds(0);
        setAnswer(null);
        setSession(following);
        window.scrollTo(0, 0);
      },
    );
  }, [answer, save, settling]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      // Enter on a focused control must do what that control says.
      if (e.key === 'Enter' && (e.target as Element).closest('button, summary')) return;
      if (!answer) {
        if (e.key === '0') choose(null);
        const option = options[Number(e.key) - 1];
        if (/^[1-9]$/.test(e.key) && option) choose(option.key);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        next(answer.review.correct ? 'sure' : null);
      } else if (e.key === '0' && answer.review.correct) next('guess');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, choose, next, options]);

  if (isOver(session) || !question) {
    return (
      <main className="page notice">
        <h1>Xong phiên hôm nay</h1>
        <p>Đúng {session.correct} trên {session.answered} lượt trả lời. Tiến độ đã được lưu trên máy này.</p>
        <button className="primary" onClick={onExit}>Về trang chính</button>
      </main>
    );
  }

  const total = session.minutes * 60;
  const elapsed = Math.min(total, session.elapsed + seconds);
  const left = Math.ceil((total - elapsed) / 60);

  return (
    <div className="session">
      <header>
        <button className="quiet" onClick={onExit}>Dừng</button>
        <progress max={total} value={elapsed} aria-label="Thời gian đã học" />
        <span className="hint">{left > 0 ? `Còn ${left} phút` : 'Câu cuối'}</span>
      </header>
      <QuestionView
        key={`${question.id}:${turn}`}
        question={question}
        pack={pack}
        options={options}
        repeated={(session.retried[question.id] ?? 0) > 0}
        result={answer ? { chosen: answer.review.chosen, correct: answer.review.correct } : null}
        saveFailed={saveFailed}
        settling={settling}
        onChoose={choose}
        onNext={next}
      />
    </div>
  );
}
