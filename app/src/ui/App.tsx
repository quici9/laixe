import { useCallback, useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db } from '../core/db';
import { currentConfigs, finishExam, remaining, startExam, type ExamRun } from '../core/exam';
import { makePlan, reviewSeconds, type Plan } from '../core/plan';
import { replay } from '../core/schedule';
import { measure, type Progress } from '../core/progress';
import { dayKey, isOver, startSession, type Session } from '../core/session';
import type { ExamConfig, ExamResult, Pack, Question, Review } from '../core/types';
import { CardsScreen } from './CardsScreen';
import { ConfusingScreen } from './ConfusingScreen';
import { DataScreen } from './DataScreen';
import { ExamResultScreen } from './ExamResultScreen';
import { ExamScreen } from './ExamScreen';
import { ExamsScreen } from './ExamsScreen';
import { Home } from './Home';
import { InstallGuide, SafetyNote } from './Notices';
import { useOfflineProgress } from './offline';
import { isIosBrowserTab, packUrl } from './platform';
import { PracticeScreen } from './PracticeScreen';
import { ProgressScreen } from './ProgressScreen';
import { SessionScreen } from './SessionScreen';
import { Tabbed, type Tab } from './Tabs';

type Loaded = {
  pack: Pack;
  byId: Map<string, Question>;
  deviceId: string;
  reviews: Review[];
  minutes: number;
  session: Session | null;
  plan: Plan;
  progress: Progress;
  exams: ExamResult[];
  examConfigs: ExamConfig[];
  examConfig: ExamConfig;
  run: ExamRun | null;
  /** An exam whose time ran out while the app was closed. */
  expired: ExamResult | null;
  lastBackupAt: string | undefined;
  safetyNoteSeen: boolean;
};

async function loadPack(): Promise<Pack> {
  const response = await fetch(packUrl('pack.json'));
  if (!response.ok) throw new Error(`pack: ${response.status}`);
  return response.json();
}

/** The time of a mock exam runs on while the app is closed; hand it in if it has run out. */
async function settleExam(pack: Pack, byId: Map<string, Question>, deviceId: string) {
  const run = (await db.get('exam')) ?? null;
  const config = pack.exams.find((c) => c.id === run?.configId);
  if (!run) return { run: null, expired: null };
  if (!config) {
    // Its rules left the app with an update: it can neither go on nor be graded.
    await db.dropRun(run.id);
    return { run: null, expired: null };
  }
  if (remaining(run, new Date()) > 0) return { run, expired: null };
  const { result, reviews } = finishExam(run, config, byId, new Date(), deviceId);
  return { run: null, expired: await db.saveExam(result, reviews) };
}

async function loadState(pack: Pack): Promise<Loaded> {
  await db.settlePending();
  const byId = new Map(pack.questions.map((q) => [q.id, q]));
  const deviceId = await db.deviceId();
  const { run, expired } = await settleExam(pack, byId, deviceId);
  const [reviews, exams, minutes, stored, lastBackupAt, safetyNoteSeen, chosenConfig] = await Promise.all([
    db.reviews.orderBy('at').toArray(),
    db.exams.toArray(),
    db.get('minutes'),
    db.get('session'),
    db.get('lastBackupAt'),
    db.get('safetyNoteSeen'),
    db.get('examConfig'),
  ]);
  const now = new Date();
  const known = reviews.filter((r) => byId.has(r.questionId));
  const cards = replay(known);
  const examConfigs = currentConfigs(pack.exams, dayKey(now));
  const examConfig = examConfigs.find((c) => c.id === chosenConfig) ?? examConfigs[0]!;
  const length = minutes ?? 12;
  return {
    pack, byId, deviceId, reviews, minutes: length,
    session: stored?.day === dayKey(now) ? stored : null,
    plan: makePlan({ pack, cards, now, minutes: length, reviews, secondsPerReview: reviewSeconds(reviews) }),
    progress: measure({ pack, cards, reviews: known, exams, config: examConfig }),
    exams, examConfigs, examConfig, run, expired,
    lastBackupAt,
    safetyNoteSeen: safetyNoteSeen ?? false,
  };
}

const isTab = (screen: string): screen is Tab => ['home', 'practice', 'exams', 'progress'].includes(screen);

export function App() {
  const [pack, setPack] = useState<Pack>();
  const [state, setState] = useState<Loaded>();
  const [failed, setFailed] = useState(false);
  const [screen, setScreen] = useState<Tab | 'session' | 'data' | 'confusing' | 'cards' | 'exam' | 'result'>('home');
  const [opened, setOpened] = useState<ExamResult | null>(null);
  const [showInstall, setShowInstall] = useState(isIosBrowserTab);
  const offlinePercent = useOfflineProgress(pack);
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();

  const reload = useCallback(async () => {
    try {
      setFailed(false);
      const current = pack ?? (await loadPack());
      setPack(current);
      const next = await loadState(current);
      setState(next);
      if (next.expired) {
        setOpened(next.expired);
        setScreen('result');
      } else if (next.run) setScreen('exam');
      return !next.expired && !next.run;
    } catch (error) {
      console.error(error);
      setFailed(true);
      return false;
    }
  }, [pack]);

  useEffect(() => {
    void reload();
    void navigator.storage?.persist?.().catch(() => false);
    // Only on start; later reloads are explicit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A plan made yesterday is stale when the app returns from the background.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && isTab(screen)) void reload();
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

  /** A running exam takes over the screen; its clock does not wait. */
  const goTo = async (tab: Tab) => {
    if (await reload()) {
      setScreen(tab);
      window.scrollTo(0, 0);
    }
  };

  const beginExam = async () => {
    const random = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
    // The rules may have changed at midnight since this screen was drawn; show them before the clock starts.
    const fresh = await loadState(state.pack);
    if (fresh.examConfig.id !== state.examConfig.id) return setState(fresh);
    const { pack: current, examConfig } = fresh;
    const run = await db.beginRun(startExam(examConfig, current.id, current.questions, new Date(), crypto.randomUUID(), random));
    setState({ ...fresh, run });
    setScreen('exam');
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
        pack={state.pack}
        deviceId={state.deviceId}
        onExit={() => void goTo('home')}
      />
    );
  }
  const running = state.pack.exams.find((c) => c.id === state.run?.configId);
  if (screen === 'exam' && state.run && running) {
    return (
      <ExamScreen
        key={state.run.id}
        initial={state.run}
        config={running}
        byId={state.byId}
        deviceId={state.deviceId}
        onFinish={(result) => { setOpened(result); setScreen('result'); }}
        onGone={() => void goTo('exams')}
      />
    );
  }
  if (screen === 'result' && opened) {
    return (
      <ExamResultScreen
        exam={opened}
        config={state.pack.exams.find((c) => c.id === opened.configId)}
        byId={state.byId}
        pack={state.pack}
        onBack={() => void goTo('exams')}
      />
    );
  }
  if (screen === 'confusing') {
    return <ConfusingScreen pack={state.pack} byId={state.byId} onBack={() => void goTo('practice')} />;
  }
  if (screen === 'cards') return <CardsScreen pack={state.pack} onBack={() => void goTo('practice')} />;
  if (screen === 'data') {
    return (
      <DataScreen
        minutes={state.minutes}
        lastBackupAt={state.lastBackupAt}
        packTitle={state.pack.title}
        onBack={() => void goTo('home')}
      />
    );
  }
  const tab = isTab(screen) ? screen : 'home';
  return (
    <Tabbed tab={tab} onTab={(next) => void goTo(next)}>
      {tab === 'home' && (
        <Home
          plan={state.plan}
          session={state.session}
          minutes={state.minutes}
          learned={state.progress.learned}
          total={state.progress.total}
          firstReviewAt={state.reviews[0]?.at}
          lastBackupAt={state.lastBackupAt}
          offlinePercent={offlinePercent}
          onUpdate={needRefresh ? update : undefined}
          onBegin={() => void begin().catch(() => setFailed(true))}
          onData={() => setScreen('data')}
        />
      )}
      {tab === 'practice' && (
        <PracticeScreen pack={state.pack} onConfusing={() => setScreen('confusing')} onCards={() => setScreen('cards')} />
      )}
      {tab === 'exams' && (
        <ExamsScreen
          configs={state.examConfigs}
          config={state.examConfig}
          exams={state.exams}
          learned={state.progress.learned}
          total={state.progress.total}
          onConfig={(id) => void db.set('examConfig', id).then(reload)}
          onStart={() => void beginExam().catch(() => setFailed(true))}
          onOpen={(exam) => { setOpened(exam); setScreen('result'); }}
        />
      )}
      {tab === 'progress' && <ProgressScreen progress={state.progress} config={state.examConfig} />}
    </Tabbed>
  );
}
