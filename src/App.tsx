import { useRef } from 'react';
import { PanelSection } from './components/PanelSection';
import { panels } from './data/portfolio';
import { useHorseStage } from './hooks/useHorseStage';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const { status, playing, play } = useHorseStage(canvasRef, mainRef, panels);

  return (
    <div className={status === 'ready' ? 'page page--staged' : 'page'}>
      <canvas
        ref={canvasRef}
        className="world"
        role="img"
        aria-label="A galloping horse that changes for each part of the page"
      />
      <main ref={mainRef}>
        {panels.map((panel, index) => (
          <PanelSection key={panel.id} panel={panel} isFirst={index === 0} />
        ))}
      </main>
      {status === 'ready' && !playing && (
        <button type="button" className="motion-button" onClick={play}>
          Turn the animation on
        </button>
      )}
      {status === 'unavailable' && (
        <p className="notice">
          This browser can't show the 3D scene. Turning on hardware acceleration in its settings
          usually fixes that.
        </p>
      )}
    </div>
  );
}
