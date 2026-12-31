import { useRef, useState } from 'react';
import type { Question } from '../core/types';
import { packUrl } from './platform';

/** The question's figure; a tap opens it full screen. `again` is the small copy beside an explanation. */
export function Figure({ question, again = false }: { question: Question; again?: boolean }) {
  const zoom = useRef<HTMLDialogElement>(null);
  const [large, setLarge] = useState(false);
  if (!question.images[0]) return null;
  const src = packUrl(`images/${question.images[0]}`);
  const alt = `Hình của câu ${question.number}`;
  return (
    <>
      <button className={again ? 'figure again' : 'figure'} onClick={() => zoom.current?.showModal()} aria-label={again ? 'Xem lại hình' : 'Phóng to hình'}>
        <img src={src} alt={again ? '' : alt} />
      </button>
      <dialog className="zoom" ref={zoom} onClose={() => setLarge(false)} aria-label="Hình phóng to">
        <div className={large ? 'large' : undefined}>
          <img src={src} alt={alt} onClick={() => setLarge(!large)} />
        </div>
        <button className="secondary" onClick={() => zoom.current?.close()}>Đóng</button>
      </dialog>
    </>
  );
}
