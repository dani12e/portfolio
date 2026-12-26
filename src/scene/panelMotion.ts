import { clamp, ease, mix } from './math';

const PARTS = ['title', 'summary', 'role', 'highlights', 'link'] as const;
type Part = (typeof PARTS)[number];

interface ScreenSize {
  width: number;
  height: number;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/**
 * Moves the text of one project between its two steps. First the name, summary and role. Then the
 * name shrinks, the summary goes, and the highlights slide in one after the other.
 */
export class ProjectMotion {
  private readonly parts: Partial<Record<Part, HTMLElement>> = {};
  private readonly items: HTMLElement[];
  /** Top of each part in the first and second step. */
  private tops: Record<Part, [number, number]> | null = null;
  private titleScale = 1;
  private applied = -1;

  /** Returns nothing for a panel without highlights. */
  static from(panel: HTMLElement): ProjectMotion | null {
    return panel.querySelector('[data-part="highlights"]') ? new ProjectMotion(panel) : null;
  }

  private constructor(panel: HTMLElement) {
    for (const name of PARTS) {
      this.parts[name] = panel.querySelector<HTMLElement>(`[data-part="${name}"]`) ?? undefined;
    }
    this.items = [...panel.querySelectorAll<HTMLElement>('[data-part="highlights"] > li')];
  }

  /** Works out both steps for this screen size. Call again when the size or the font changes. */
  measure({ width, height }: ScreenSize) {
    const upright = width <= 800 || width <= height;
    const heightOf = (part: Part) => this.parts[part]?.offsetHeight ?? 0;
    const hasLink = Boolean(this.parts.link);
    const [title, summary, role, highlights, link] = PARTS.map(heightOf);
    const gap = upright
      ? { title: 14, summary: 4, role: 18, details: 12, link: 18 }
      : { title: 28, summary: 8, role: 30, details: 20, link: 30 };
    this.titleScale = upright ? 0.52 : 0.5;

    const first = [title, gap.title, summary, gap.summary, role, hasLink ? gap.role : 0, link];
    const second = [
      title * this.titleScale,
      gap.title * 0.8,
      role,
      gap.details,
      highlights,
      hasLink ? gap.link : 0,
      link,
    ];
    // Upright screens keep the text at the bottom, under the horse. Wide ones centre it.
    const top = (column: number[], bottom: number) =>
      upright ? height * bottom - sum(column) : Math.max(90, height * 0.5 - sum(column) / 2);
    const firstTop = top(first, 0.91);
    const secondTop = top(second, 0.95);
    const inFirst = (count: number) => firstTop + sum(first.slice(0, count));
    const inSecond = (count: number) => secondTop + sum(second.slice(0, count));

    this.tops = {
      title: [firstTop, secondTop],
      summary: [inFirst(2), inSecond(1)],
      role: [inFirst(4), inSecond(2)],
      highlights: [inSecond(4) + 30, inSecond(4)],
      link: [inFirst(6), inSecond(6)],
    };
    this.applied = -1;
  }

  /** `openness` is 0 for the name and 1 for the details. */
  apply(openness: number) {
    if (!this.tops || this.applied === openness) return;
    this.applied = openness;
    const eased = ease(openness);

    for (const name of PARTS) {
      const element = this.parts[name];
      if (!element) continue;
      const top = mix(...this.tops[name], eased).toFixed(1);
      const scale = name === 'title' ? ` scale(${mix(1, this.titleScale, eased).toFixed(4)})` : '';
      element.style.transform = `translateY(${top}px)${scale}`;
    }

    const { summary, highlights } = this.parts;
    if (summary) summary.style.opacity = String(clamp(1 - openness * 2.6, 0, 1));
    if (highlights) highlights.style.visibility = openness > 0.5 ? '' : 'hidden';
    this.items.forEach((item, index) => {
      const shown = ease(clamp((openness - 0.56 - index * 0.1) / 0.24, 0, 1));
      item.style.opacity = String(shown);
      item.style.transform = `translateY(${((1 - shown) * 22).toFixed(1)}px)`;
    });
  }
}
