import type { Pack } from '../core/types';

type Props = { pack: Pack; onConfusing: () => void; onCards: () => void };

export function PracticeScreen({ pack, onConfusing, onCards }: Props) {
  return (
    <main className="page">
      <h1>Luyện</h1>
      <div className="rows">
        <button onClick={onConfusing}>
          <b>Các câu dễ nhầm</b>
          <span className="hint">{pack.groups.length} nhóm biển báo, mốc số và quy tắc hay bị lẫn, đặt cạnh nhau.</span>
        </button>
        {pack.cards.length > 0 && (
          <button onClick={onCards}>
            <b>Luật và hậu quả</b>
            <span className="hint">{pack.cards.length} thẻ về hình sự, mức phạt, trừ điểm và phòng tai nạn. Không phải câu hỏi chính thức.</span>
          </button>
        )}
      </div>
    </main>
  );
}
