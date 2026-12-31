import { useEffect, useState } from 'react';
import type { Pack } from '../core/types';
import { packUrl } from './platform';

/** Also named in vite.config.ts, where the service worker serves figures from it. */
const CACHE = 'laixe-figures';
const PARALLEL = 10;

/**
 * Download every figure for offline use. Many at once, because the service worker's own
 * precache fetches one file at a time (two minutes on GitHub Pages); finished files are kept,
 * so an interrupted download continues at the next start.
 */
async function downloadFigures(pack: Pack, onProgress: (done: number, total: number) => void): Promise<void> {
  const wanted = new Set(pack.questions.flatMap((q) =>
    q.images.map((f) => new URL(packUrl(`images/${f}`), location.href).href)));
  const cache = await caches.open(CACHE);
  const have = new Set<string>();
  for (const { url } of await cache.keys()) {
    if (wanted.has(url)) have.add(url);
    else await cache.delete(url);
  }
  let done = have.size;
  onProgress(done, wanted.size);
  const queue = [...wanted].filter((url) => !have.has(url));
  const worker = async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      await cache.add(url);
      onProgress(++done, wanted.size);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
}

/** Percentage ready for offline use; 100 means a full session works without a network. */
export function useOfflineProgress(pack: Pack | undefined): number {
  const [percent, setPercent] = useState(0);
  const [controlled, setControlled] = useState(() => Boolean(navigator.serviceWorker?.controller));

  useEffect(() => {
    const update = () => setControlled(Boolean(navigator.serviceWorker?.controller));
    navigator.serviceWorker?.addEventListener('controllerchange', update);
    return () => navigator.serviceWorker?.removeEventListener('controllerchange', update);
  }, []);

  useEffect(() => {
    if (!pack || !('serviceWorker' in navigator) || !('caches' in window)) return;
    let running = false;
    let finished = false;
    const start = async () => {
      if (running || finished || document.visibilityState !== 'visible') return;
      running = true;
      try {
        await downloadFigures(pack, (done, total) => setPercent(Math.floor((done / total) * 100)));
        finished = true;
      } catch (error) {
        console.warn('Figures not complete yet; will retry', error);
      } finally {
        running = false;
      }
    };
    const retry = () => void start();
    retry();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', retry);
    };
  }, [pack]);

  return controlled ? percent : Math.min(percent, 99);
}
