import type { ContactPanel } from '../data/portfolio';

export function Contact({ panel }: { panel: ContactPanel }) {
  return (
    <>
      <h2>{panel.title}</h2>
      <a className="email" href={`mailto:${panel.email}`}>
        {panel.email}
      </a>
      <p>
        {panel.links.map(({ label, href, download }) => (
          <a key={href} href={href} download={download}>
            {label}
          </a>
        ))}
      </p>
    </>
  );
}
