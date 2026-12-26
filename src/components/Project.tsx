import type { ProjectPanel } from '../data/portfolio';
import { TitleLines } from './TitleLines';

/**
 * A project in two steps: its name, then the role and results. The `data-part` elements are moved
 * between the two by the stage as the page scrolls (see scene/panelMotion.ts).
 */
export function Project({ panel }: { panel: ProjectPanel }) {
  const { title, summary, role, highlights, link } = panel;
  return (
    <>
      <h2 data-part="title">
        <TitleLines lines={title} />
      </h2>
      <p data-part="summary">{summary}</p>
      <p data-part="role" className="role">
        {role}
      </p>
      <ul data-part="highlights" className="highlights">
        {highlights.map(({ label, text }) => (
          <li key={text}>
            {label && <b>{label} </b>}
            {text}
          </li>
        ))}
      </ul>
      {link && (
        <a data-part="link" className="visit" href={link.href}>
          <span>{link.label}</span>
        </a>
      )}
    </>
  );
}
