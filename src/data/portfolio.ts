/**
 * Everything the site says. Each entry is one full-screen panel, in scroll order.
 * To add a project, add an entry here and pick the 3D world it runs through.
 */
export type WorldName =
  'studio' | 'farm' | 'delivery' | 'night' | 'crystal' | 'gold' | 'steel' | 'herd';

/** Colour of the text over that world. */
export type Tone = 'light' | 'dark';

interface PanelBase {
  id: string;
  world: WorldName;
  tone: Tone;
}

export interface HeroPanel extends PanelBase {
  kind: 'hero';
  title: string[];
  summary: string;
}

export interface Highlight {
  /** Optional name in bold above the text, such as an employer. */
  label?: string;
  text: string;
}

export interface ProjectPanel extends PanelBase {
  kind: 'project';
  /** One string per line of the title. */
  title: string[];
  summary: string;
  role: string;
  highlights: Highlight[];
  link?: { label: string; href: string };
}

export interface ContactPanel extends PanelBase {
  kind: 'contact';
  title: string;
  email: string;
  links: { label: string; href: string; download?: string }[];
}

export type Panel = HeroPanel | ProjectPanel | ContactPanel;

export const owner = 'Gbede Daniel';

export const panels: Panel[] = [
  {
    kind: 'hero',
    id: 'top',
    world: 'studio',
    tone: 'dark',
    title: ['Gbede', 'Daniel'],
    summary: 'Mechanical engineer turned full-stack developer. Lagos, Nigeria.',
  },
  {
    kind: 'project',
    id: 'work',
    world: 'farm',
    tone: 'light',
    title: ['Help_', 'Agric'],
    summary: 'A platform for investing in agriculture.',
    role: 'Primary developer, since 2026',
    highlights: [
      { text: 'Took it from first build to a live product' },
      {
        text: 'Built the Java and Spring Boot services behind onboarding, portfolios and transactions',
      },
      { text: 'Made every page clear and easy to use' },
    ],
    link: { label: 'Visit Help_Agric', href: 'https://help-agric.onrender.com' },
  },
  {
    kind: 'project',
    id: 'evermarkit',
    world: 'delivery',
    tone: 'dark',
    title: ['Ever', 'Markit'],
    summary: 'Last-mile distribution in Nigeria.',
    role: 'Director and lead developer',
    highlights: [
      { text: 'Built the React platform and keep it running' },
      { text: 'Added a KYC intake form and a PHP blog' },
      { text: 'Lead daily operations, recruitment and partnerships' },
    ],
    link: { label: 'Visit EverMarkit', href: 'https://evermakit.com/' },
  },
  {
    kind: 'project',
    id: 'serenity-suites',
    world: 'night',
    tone: 'light',
    title: ['Serenity', 'Suites'],
    summary: 'Book a short-let and pay online.',
    role: 'Designer and developer',
    highlights: [
      { text: 'Designed it in Figma and built it in React' },
      { text: 'Set up booking, room listings and guest information' },
      { text: 'Added payments with Paystack and Flutterwave' },
    ],
    link: { label: 'Visit Serenity Suites', href: 'https://serenitysuites.netlify.app/' },
  },
  {
    kind: 'project',
    id: 'alrid',
    world: 'crystal',
    tone: 'dark',
    title: ['ALRID', 'Nigeria'],
    summary: 'The corporate site of a solid minerals company.',
    role: 'Lead developer, since 2026',
    highlights: [
      { text: 'Built the full multi-page site in React and maintain it' },
      { text: 'Gave operations, market analysis, finance and ESG reporting a clear home' },
      { text: 'Support the founder with business operations' },
    ],
    link: { label: 'Visit ALRID', href: 'https://alrid.netlify.app/' },
  },
  {
    kind: 'project',
    id: 'co-fund',
    world: 'gold',
    tone: 'light',
    title: ['Co-Fund'],
    summary: 'A fintech app, built at CDMware.',
    role: 'Backend developer, 2025 to 2026',
    highlights: [
      { text: 'Developed the backend services in Spring Boot' },
      { text: 'Designed the API contracts for the Flutter app team' },
      { text: 'Integrated Flutterwave payments and supported deployment on Render' },
    ],
  },
  {
    kind: 'project',
    id: 'education',
    world: 'steel',
    tone: 'light',
    title: ['B.Eng.', '4.17/5'],
    summary: 'Mechanical Engineering, Benson Idahosa University. Second Class Upper, 2025.',
    role: 'Field experience, 2023 to 2026',
    highlights: [
      {
        label: 'QSTC Services',
        text: 'Inspected, troubleshot and helped install fire suppression systems',
      },
      { label: 'NPDC', text: 'Helped inspect and maintain pumps, compressors and pipelines' },
      {
        label: 'NNPC Enserv',
        text: 'Supported preventive maintenance and safety inspections',
      },
    ],
  },
  {
    kind: 'contact',
    id: 'contact',
    world: 'herd',
    tone: 'light',
    title: "Let's build something.",
    email: 'danielgbede2@gmail.com',
    links: [
      { label: 'Download CV', href: './gbede-daniel-cv.pdf', download: 'Gbede-Daniel-CV.pdf' },
      { label: '+234 903 791 9639', href: 'tel:+2349037919639' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/gbede-daniel-582a8721a/' },
      { label: 'GitHub', href: 'https://github.com/dani12e' },
    ],
  },
];
