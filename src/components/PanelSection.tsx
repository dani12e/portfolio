import type { Panel } from '../data/portfolio';
import { Contact } from './Contact';
import { Hero } from './Hero';
import { Nav } from './Nav';
import { Project } from './Project';

interface PanelSectionProps {
  panel: Panel;
  isFirst: boolean;
}

/** One stop on the scroll: a tall section, and the full-screen panel shown while it passes. */
export function PanelSection({ panel, isFirst }: PanelSectionProps) {
  return (
    <section id={panel.id} className={`section section--${panel.kind} tone-${panel.tone}`}>
      <div className={`panel panel--${panel.kind}`} data-panel>
        <Nav isCopy={!isFirst} />
        <PanelContent panel={panel} />
      </div>
    </section>
  );
}

function PanelContent({ panel }: { panel: Panel }) {
  switch (panel.kind) {
    case 'hero':
      return <Hero panel={panel} />;
    case 'project':
      return <Project panel={panel} />;
    case 'contact':
      return <Contact panel={panel} />;
  }
}
