import { useCallback, useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db } from '../core/db';
import { makePlan, reviewSeconds, type Plan } from '../core/plan';
import { replay } from '../core/schedule';
import { dayKey, isOver, startSession, type Session } from '../core/session';
import type { Pack, Question, Review } from '../core/types';
import { DataScreen } from './DataScreen';
import { Home } from './Home';
import { InstallGuide, SafetyNote } from './Notices';
import { isIosBrowserTab, packUrl } from './platform';
import { SessionScreen } from './SessionScreen';

type Loaded = {
  pack: Pack;
  byId: Map<string, Question>;
  deviceId: string;
  reviews: Review[];
  minutes: number;
  session: Session | null;
  plan: Plan;
  learned: number;
  lastBackupAt: string | undefined;
  safetyNoteSeen: boolean;
};

async function loadPack(): Promise<Pack> {
  const response = await fetch(packUrl('pack.json'));
  if (!response.ok) throw new Error(`pack: ${response.status}`);
  return response.json();
}

async function loadState(pack: Pack): Promise<Loaded> {
  await db.settlePending();
  const [reviews, deviceId, minutes, stored, lastBackupAt, safetyNoteSeen] = await Promise.all([
    db.reviews.orderBy('at').toArray(),
    db.deviceId(),
    db.get('minutes'),
    db.get('session'),
    db.get('lastBackupAt'),
    db.get('safetyNoteSeen'),
  ]);
  const now = new Date();
  const byId = new Map(pack.questions.map((q) => [q.id, q]));
  const cards = replay(reviews.filter((r) => byId.has(r.questionId)));
  const length = minutes ?? 12;
  return {
    pack, byId, deviceId, reviews, minutes: length,
    session: stored?.day === dayKey(now) ? stored : null,
    plan: makePlan({ pack, cards, now, minutes: length, secondsPerReview: reviewSeconds(reviews) }),
    learned: cards.size,
    lastBackupAt,
    safetyNoteSeen: safetyNoteSeen ?? false,
  };
}

export function App() {
  const [pack, setPack] = useState<Pack>();
  const [state, setState] = useState<Loaded>();
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState<'home' | 'session' | 'data'>('home');
  const [showInstall, setShowInstall] = useState(isIosBrowserTab);
  const [offlineCapable, setOfflineCapable] = useState(() => Boolean(navigator.serviceWorker?.controller));
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();

  const reload = useCallback(async () => {
    try {
      setFailed(false);
      const current = pack ?? (await loadPack());
      setPack(current);
      setState(await loadState(current));
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }, [pack]);

  useEffect(() => {
    void reload();
    void navigator.storage?.persist?.().catch(() => false);
    // Only on start; later reloads are explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only a page controlled by the service worker gets its figures from the offline store.
  useEffect(() => {
    const update = () => setOfflineCapable(Boolean(navigator.serviceWorker?.controller));
    navigator.serviceWorker?.addEventListener('controllerchange', update);
    return () => navigator.serviceWorker?.removeEventListener('controllerchange', update);
  }, []);

  // A plan made yesterday is stale when the app returns from the background.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && screen === 'home') void reload();
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [reload, screen]);

  if (failed) {
    return (
      <main className="page notice">
        <h1>Chưa mở được dữ liệu</h1>
        <p>Kiểm tra kết nối mạng ở lần mở đầu tiên, rồi thử lại. Tiến độ đã lưu không bị ảnh hưởng.</p>
        <button className="primary" onClick={() => void reload()}>Thử lại</button>
      </main>
    );
  }
  if (!state) return <main className="page notice" aria-busy="true"><p>Đang mở…</p></main>;
  if (showInstall) return <InstallGuide onSkip={() => setShowInstall(false)} />;
  if (!state.safetyNoteSeen) {
    return (
      <SafetyNote
        onDone={() => void db.set('safetyNoteSeen', true).then(() => setState({ ...state, safetyNoteSeen: true }))}
      />
    );
  }

  const update = () => {
    // The plugin does not reload a page that was opened before any service worker existed.
    navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
    void updateServiceWorker(true);
  };

  const goHome = async () => {
    await reload();
    setScreen('home');
  };

  const begin = async () => {
    // Never reuse the plan on screen: midnight may have passed since it was drawn.
    const fresh = await loadState(state.pack);
    let session = fresh.session;
    if (!session || isOver(session)) {
      const queue = [...fresh.plan.reviews, ...fresh.plan.fresh].map((q) => q.id);
      session = startSession(queue, fresh.minutes, new Date());
      await db.set('session', session);
    }
    setState({ ...fresh, session });
    if (session.current && fresh.byId.has(session.current)) setScreen('session');
  };

  if (screen === 'session' && state.session) {
    return (
      <SessionScreen
        initial={state.session}
        byId={state.byId}
        packId={state.pack.id}
        deviceId={state.deviceId}
        onExit={() => void goHome()}
      />
    );
  }
  if (screen === 'data') {
    return (
      <DataScreen
        minutes={state.minutes}
        lastBackupAt={state.lastBackupAt}
        packTitle={state.pack.title}
        onBack={() => void goHome()}
      />
    );
  }
  return (
    <Home
      plan={state.plan}
      session={state.session}
      minutes={state.minutes}
      learned={state.learned}
      total={state.pack.questions.length}
      firstReviewAt={state.reviews[0]?.at}
      lastBackupAt={state.lastBackupAt}
      offlineCapable={offlineCapable}
      onUpdate={needRefresh ? update : undefined}
      onBegin={() => void begin().catch(() => setFailed(true))}
      onData={() => setScreen('data')}
    />
  );
}
