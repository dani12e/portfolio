import { describe, expect, it } from 'vitest';
import { Timeline } from './timeline';

// A hero, two projects with details, and a contact panel.
const timeline = new Timeline([false, true, true, false]);

describe('Timeline', () => {
  it('shows one panel at a time while at rest', () => {
    expect(timeline.transitionAt(0)).toEqual({ from: 0, to: 1, progress: 0 });
    expect(timeline.transitionAt(1.45)).toEqual({ from: 1, to: 2, progress: 0 });
  });

  it('opens the details fully before the line comes through', () => {
    expect(timeline.detailsAt(1, 1)).toBe(0);
    expect(timeline.detailsAt(1, 1.45)).toBe(1);
    expect(timeline.transitionAt(1.6).progress).toBe(0);
    expect(timeline.transitionAt(1.8).progress).toBeGreaterThan(0);
  });

  it('completes the line before the next panel starts', () => {
    expect(timeline.transitionAt(0.97).progress).toBe(1);
    expect(timeline.transitionAt(1.98).progress).toBe(1);
  });

  it('stays on the last panel', () => {
    expect(timeline.transitionAt(3)).toEqual({ from: 3, to: 3, progress: 0 });
    expect(timeline.transitionAt(9).from).toBe(3);
  });

  it('settles on a name, on its details, or on the next panel', () => {
    expect(timeline.restingPlace(1.1)).toBe(1);
    expect(timeline.restingPlace(1.3)).toBe(1.45);
    expect(timeline.restingPlace(1.9)).toBe(2);
    expect(timeline.restingPlace(0.3)).toBe(0);
    expect(timeline.restingPlace(0.5)).toBe(1);
  });
});
