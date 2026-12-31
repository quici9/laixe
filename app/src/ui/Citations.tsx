import type { LawCard, Pack } from '../core/types';

/** Quotes from the same article share one entry, as identical headings would tell the reader nothing. */
export function Citations({ items, pack }: { items: LawCard['citations']; pack: Pack }) {
  const articles = new Map<string, LawCard['citations']>();
  for (const c of items) {
    const key = `${c.docId}:${c.article}`;
    articles.set(key, [...(articles.get(key) ?? []), c]);
  }
  return [...articles].map(([key, [first, ...rest]]) => first && (
    <details key={key}>
      <summary>Căn cứ: {first.article.replace(/^([A-K]\.\d)/, 'Mục $1')}, {pack.documents[first.docId]?.title}</summary>
      {[first, ...rest].map((c) => <blockquote key={c.quote}>{c.quote}</blockquote>)}
      <p className="hint">{pack.documents[first.docId]?.version}</p>
    </details>
  ));
}
