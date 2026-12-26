import type { HeroPanel } from '../data/portfolio';
import { TitleLines } from './TitleLines';

export function Hero({ panel }: { panel: HeroPanel }) {
  return (
    <>
      <h1>
        <TitleLines lines={panel.title} />
      </h1>
      <p>{panel.summary}</p>
    </>
  );
}
