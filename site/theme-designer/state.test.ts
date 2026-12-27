import { afterEach, describe, expect, test, vi } from 'vitest';
import { defaultDesign, encodeDesign, normalizeDesign } from './engine.ts';
import { DesignerState, tryDelay } from './state.ts';

const blue = { brand: 'blue' } as const;

afterEach(() => vi.useRealTimers());

describe('trying a choice', () => {
  test('shows after the delay, changes nothing committed, and goes at once', () => {
    vi.useFakeTimers();
    const state = new DesignerState();
    const commits = vi.fn();
    state.addEventListener('commit', commits);
    state.tryOut(blue);
    expect(state.shown.brand).toBe('base');
    vi.advanceTimersByTime(tryDelay);
    expect(state.shown.brand).toBe('blue');
    expect(state.committed.brand).toBe('base');
    state.clearTry();
    expect(state.shown.brand).toBe('base');
    expect(commits).not.toHaveBeenCalled();
    expect(state.canUndo).toBe(false);
  });

  test('waits for the pointer to rest: each move starts the delay again', () => {
    vi.useFakeTimers();
    const state = new DesignerState();
    state.tryOut({ brand: 'red' });
    vi.advanceTimersByTime(tryDelay - 10);
    state.tryOut(blue);
    vi.advanceTimersByTime(tryDelay - 10);
    expect(state.shown.brand).toBe('base');
    vi.advanceTimersByTime(20);
    expect(state.shown.brand).toBe('blue');
  });

  test('a choice cleared before the delay never shows', () => {
    vi.useFakeTimers();
    const state = new DesignerState();
    state.tryOut(blue);
    state.clearTry();
    vi.advanceTimersByTime(200);
    expect(state.shown.brand).toBe('base');
  });
});

describe('history', () => {
  test('one commit is one step, and undo and redo walk them', () => {
    const state = new DesignerState();
    state.commit({ brand: 'blue' });
    state.commit({ radius: 0.3 });
    expect(state.undo()).toBe(true);
    expect(state.committed.radius).toBe(0.625);
    expect(state.committed.brand).toBe('blue');
    expect(state.redo()).toBe(true);
    expect(state.committed.radius).toBe(0.3);
    state.undo();
    state.commit({ brand: 'red' });
    expect(state.canRedo).toBe(false);
  });

  test('a drag is one step however many moves it has', () => {
    const state = new DesignerState();
    const commits = vi.fn();
    state.addEventListener('commit', commits);
    for (const radius of [0.1, 0.2, 0.3, 0.4]) state.drag({ radius });
    expect(state.shown.radius).toBe(0.4);
    expect(commits).not.toHaveBeenCalled();
    state.settle();
    expect(commits).toHaveBeenCalledTimes(1);
    state.undo();
    expect(state.committed.radius).toBe(0.625);
    expect(state.canUndo).toBe(false);
  });

  test('committing what is already there is not a step', () => {
    const state = new DesignerState();
    expect(state.commit({ radius: 0.625 })).toBe(false);
    expect(state.canUndo).toBe(false);
  });

  test('the commit event carries the code', () => {
    const state = new DesignerState();
    const seen: string[] = [];
    state.addEventListener('commit', (event) => seen.push((event as CustomEvent<{ code: string }>).detail.code));
    state.commit(blue);
    expect(seen).toEqual([encodeDesign({ ...defaultDesign, ...blue, chart: 'brand' })]);
  });
});

describe('shuffle and locks', () => {
  test('is one undo step and keeps locked rows', () => {
    const state = new DesignerState(() => 0.37);
    state.commit({ base: 'zinc', brand: 'red', radius: 0.3 });
    state.toggleLock('gray');
    state.toggleLock('radius');
    expect(state.shuffle()).toBe(true);
    expect(state.committed.base).toBe('zinc');
    expect(state.committed.radius).toBe(0.3);
    expect(state.committed.brand).not.toBe('red');
    state.undo();
    expect(state.committed.brand).toBe('red');
  });

  test('keeps colors set by hand', () => {
    const state = new DesignerState();
    state.setToken('light', 'primary', '#123456');
    state.shuffle();
    expect(state.committed.colors.light.primary).toBe('#123456');
  });

  test('gives a different design each time it can', () => {
    const state = new DesignerState();
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      state.shuffle();
      seen.add(state.code);
    }
    expect(seen.size).toBeGreaterThan(8);
  });
});

describe('tokens by hand', () => {
  test('set, switch the preview to the mode, and put back', () => {
    const state = new DesignerState();
    state.setToken('dark', 'border', '#445566');
    expect(state.mode).toBe('dark');
    expect(state.handSet()).toBe(1);
    state.setToken('dark', 'border', null);
    expect(state.handSet()).toBe(0);
  });
});

describe('a design from outside', () => {
  test('adopt is not a step; load is', () => {
    const state = new DesignerState();
    state.adopt(normalizeDesign({ radius: 1 }));
    expect(state.canUndo).toBe(false);
    state.load(normalizeDesign({ radius: 0.5 }));
    expect(state.canUndo).toBe(true);
  });

  test('a bad code shows the default and says why', () => {
    const state = new DesignerState();
    state.adopt(normalizeDesign({ radius: 1 }));
    state.fail('That is not a code.', true);
    expect(state.committed.radius).toBe(0.625);
    expect(state.problem).toBe('That is not a code.');
  });
});

describe('charts follow the brand', () => {
  test('a brand takes unset charts with it, in one step, also when tried', () => {
    vi.useFakeTimers();
    const state = new DesignerState();
    state.tryOut(blue);
    vi.advanceTimersByTime(tryDelay);
    expect(state.shown.chart).toBe('brand');
    state.commit(blue);
    expect(state.committed.chart).toBe('brand');
    state.undo();
    expect(state.committed.brand).toBe('base');
    expect(state.committed.chart).toBe('default');
  });

  test('charts the person chose are left alone, the library default too', () => {
    const state = new DesignerState();
    state.commit({ chart: 'default' });
    state.commit(blue);
    expect(state.committed.chart).toBe('default');
    const other = new DesignerState();
    other.commit({ chart: 'rose' });
    other.commit(blue);
    expect(other.committed.chart).toBe('rose');
  });
});
