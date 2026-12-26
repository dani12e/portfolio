import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import type { Panel } from '../data/portfolio';
import type { Stage } from '../scene/stage';

type StageStatus = 'loading' | 'ready' | 'unavailable';

const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Runs the 3D scene behind the page. React owns the text and the state; the stage owns everything
 * that changes on every frame. three.js is loaded on demand, so the text never waits for it.
 */
export function useHorseStage(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  mainRef: RefObject<HTMLElement | null>,
  panels: Panel[],
) {
  const [stage, setStage] = useState<Stage | null>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());

  useEffect(() => {
    const canvas = canvasRef.current;
    const main = mainRef.current;
    if (!canvas || !main) return;

    const loading = new AbortController();
    let created: Stage | undefined;

    const load = async () => {
      try {
        const { createStage } = await import('../scene/stage');
        created = await createStage({ canvas, main, panels, signal: loading.signal });
        setStage(created);
      } catch (error) {
        if (loading.signal.aborted) return;
        console.error('The 3D scene could not start.', error);
        setFailed(true);
      }
    };
    void load();

    return () => {
      loading.abort();
      created?.dispose();
      setStage(null);
    };
  }, [canvasRef, mainRef, panels]);

  // Runs once the staged layout is on the page, because the stage measures it.
  useLayoutEffect(() => {
    stage?.start(playing);
    // `playing` is only the starting value here. Later changes go through `play`.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const play = useCallback(() => {
    setPlaying(true);
    stage?.play();
  }, [stage]);

  const status: StageStatus = failed ? 'unavailable' : stage ? 'ready' : 'loading';
  return { status, playing, play };
}
