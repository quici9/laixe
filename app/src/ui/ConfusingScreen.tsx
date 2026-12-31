import type { Pack, Question } from '../core/types';
import { packUrl } from './platform';

/** Look-alikes side by side: what each one is, and what tells them apart. */
export function ConfusingScreen({ pack, byId, onBack }: { pack: Pack; byId: Map<string, Question>; onBack: () => void }) {
  return (
    <main className="page confusing">
      <button className="quiet back" onClick={onBack}>‹ Trang chính</button>
      <h1>Các câu dễ nhầm</h1>
      {pack.groups.map((g) => (
        <details key={g.id}>
          <summary>{g.title}</summary>
          <p>{g.status !== 'verified' && <b>Chưa xác minh. </b>}{g.difference}</p>
          <ul>
            {g.members.map((m) => {
              const q = byId.get(m.questionId);
              if (!q) return null;
              return (
                <li key={m.questionId}>
                  {q.images[0] && <img src={packUrl(`images/${q.images[0]}`)} alt="" loading="lazy" />}
                  <div>
                    <b>{m.label}</b>
                    <p className="hint">Câu {q.number}: {q.options.find((o) => o.key === q.correct)?.text}</p>
                    {q.explanation?.status !== 'verified' && <p className="hint">Chưa xác minh</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      ))}
    </main>
  );
}
