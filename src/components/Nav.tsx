import { owner } from '../data/portfolio';

const links = [
  { label: owner, href: '#top' },
  { label: 'Work', href: '#work' },
  { label: 'Contact', href: '#contact' },
];

interface NavProps {
  /**
   * Every panel carries its own copy, so the menu changes colour exactly where the line between
   * two worlds crosses it. Only the first copy is announced and reachable by keyboard.
   */
  isCopy: boolean;
}

export function Nav({ isCopy }: NavProps) {
  return (
    <nav className="nav" aria-hidden={isCopy || undefined}>
      {links.map(({ label, href }) => (
        <a key={href} href={href} tabIndex={isCopy ? -1 : undefined}>
          {label}
        </a>
      ))}
    </nav>
  );
}
