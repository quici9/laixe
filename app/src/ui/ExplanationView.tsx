import type { Pack, Question } from '../core/types';

export function ExplanationView({ question, pack }: { question: Question; pack: Pack }) {
  const e = question.explanation;
  const group = pack.groups.find((g) => g.id === question.confusionGroup);
  if (!e) return <p className="hint">Câu này chưa có phần giải thích.</p>;
  return (
    <section className="explanation" aria-label="Giải thích">
      {e.status !== 'verified' && (
        <p className="unverified">
          <b>Chưa xác minh.</b> {e.caveat ?? 'Phần giải thích này chưa có đủ căn cứ.'} Khi thi, vẫn chọn đáp án chính thức.
        </p>
      )}
      <h2>Vì sao</h2>
      <p>{e.why}</p>
      {e.trap && <><h2>Bẫy</h2><p>{e.trap}</p></>}
      {group && <><h2>Dễ nhầm: {group.title}{group.status !== 'verified' && ' (chưa xác minh)'}</h2><p>{group.difference}</p></>}
      {e.realDriving && <><h2>Khi lái thật <small>lời khuyên, không phải luật</small></h2><p>{e.realDriving}</p></>}
      {e.basis === 'technical' && <p className="hint">Kiến thức kỹ thuật, không dẫn điều luật.</p>}
      {e.citations.map((c) => (
        <details key={`${c.docId}:${c.article}:${c.quote}`}>
          <summary>Căn cứ: {c.article.replace(/^([A-K]\.\d)/, 'Mục $1')}, {pack.documents[c.docId]?.title}</summary>
          <blockquote>{c.quote}</blockquote>
          <p className="hint">{pack.documents[c.docId]?.version}</p>
        </details>
      ))}
    </section>
  );
}
