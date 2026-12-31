import type { LawCard, Pack } from '../core/types';
import { Citations } from './Citations';
import { CATEGORIES } from './names';

export function CardsScreen({ pack, onBack }: { pack: Pack; onBack: () => void }) {
  return (
    <main className="page confusing cards">
      <button className="quiet back" onClick={onBack}>‹ Luyện</button>
      <h1>Luật và hậu quả</h1>
      <p className="hint">Không phải câu hỏi chính thức và không tính vào điểm thi thử. Thử tự trả lời rồi bấm để xem.</p>
      <p className="note">Phần hình sự theo Bộ luật Hình sự mới, áp dụng từ 01/3/2027. Mức phạt theo quy định đang có hiệu lực ngày 31/12/2026; Chính phủ đang cho rà soát để sửa trong năm 2027.</p>
      {(Object.keys(CATEGORIES) as LawCard['category'][]).map((category) => {
        const cards = pack.cards.filter((c) => c.category === category);
        return cards.length > 0 && (
          <section key={category}>
            <h2>{CATEGORIES[category]}</h2>
            {cards.map((c) => (
              <details key={c.id}>
                <summary>{c.question}</summary>
                <div className="explanation">
                  {c.status !== 'verified' && <p className="unverified"><b>Chưa xác minh.</b> {c.caveat}</p>}
                  <p>{c.answer}</p>
                  {c.status === 'verified' && c.caveat && <p className="hint">{c.caveat}</p>}
                  <Citations items={c.citations} pack={pack} />
                </div>
              </details>
            ))}
          </section>
        );
      })}
    </main>
  );
}
