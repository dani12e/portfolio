import { clamp, ease } from './math';

/**
 * The scroll as one number: 0 is the first panel, 1 the second, and the part after the point is
 * how far the visitor is on the way to the next one.
 *
 * A project has two steps before the line to the next world comes through: its name, then its
 * details. Panels without details go straight to the line.
 */
export interface Transition {
  from: number;
  to: number;
  /** How far the line between the two has crossed the screen, 0 to 1. */
  progress: number;
}

const DETAILS = { start: 0.08, length: 0.2 };
const WIPE_AFTER_DETAILS = { start: 0.63, length: 0.34 };
const WIPE = { start: 0.22, length: 0.74 };
/** Where a project rests while its details are shown. */
const DETAILS_REST = 0.45;

const progressIn = (value: number, { start, length }: { start: number; length: number }) =>
  clamp((value - start) / length, 0, 1);

export class Timeline {
  private readonly hasDetails: readonly boolean[];

  constructor(hasDetails: readonly boolean[]) {
    this.hasDetails = hasDetails;
  }

  get last(): number {
    return this.hasDetails.length - 1;
  }

  transitionAt(position: number): Transition {
    const from = clamp(Math.floor(position), 0, this.last);
    if (from === this.last) return { from, to: from, progress: 0 };
    const wipe = this.hasDetails[from] ? WIPE_AFTER_DETAILS : WIPE;
    return { from, to: from + 1, progress: ease(progressIn(position - from, wipe)) };
  }

  /** How far the details of a panel are open, 0 to 1. */
  detailsAt(panel: number, position: number): number {
    return this.hasDetails[panel] ? progressIn(position - panel, DETAILS) : 0;
  }

  /** The nearest place to rest once the visitor stops scrolling. */
  restingPlace(position: number): number {
    const panel = Math.min(this.last, Math.floor(position));
    const passed = position - panel;
    if (!this.hasDetails[panel]) return Math.round(position + 0.09);
    if (passed < 0.16) return panel;
    return passed < 0.76 ? panel + DETAILS_REST : panel + 1;
  }
}
