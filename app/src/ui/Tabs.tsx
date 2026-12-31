import type { ReactNode } from 'react';

export type Tab = 'home' | 'practice' | 'exams' | 'progress';

const TABS: { id: Tab; name: string; icon: string }[] = [
  { id: 'home', name: 'Hôm nay', icon: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z' },
  { id: 'practice', name: 'Luyện', icon: 'M4 5h7v14H4zM13 5h7v14h-7z' },
  { id: 'exams', name: 'Thi thử', icon: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
  { id: 'progress', name: 'Tiến độ', icon: 'M5 20v-7M12 20V4M19 20v-10' },
];

export function Tabbed({ tab, onTab, children }: { tab: Tab; onTab: (tab: Tab) => void; children: ReactNode }) {
  return (
    <div className="tabbed">
      {children}
      <nav className="tabs" aria-label="Các phần của ứng dụng">
        {TABS.map((t) => (
          <button key={t.id} aria-current={t.id === tab ? 'page' : undefined} onClick={() => onTab(t.id)}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
            {t.name}
          </button>
        ))}
      </nav>
    </div>
  );
}
