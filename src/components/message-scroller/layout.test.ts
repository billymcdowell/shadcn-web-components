import { describe, expect, test } from 'vitest';
import {
  firstWhere,
  followTarget,
  itemChanges,
  modeAfterReaderScroll,
  openingPosition,
  scrollableEdges,
  scrollTarget,
  spacerHeight,
  type ReaderScroll,
} from './layout.js';

const view = { top: 500, height: 400, padStart: 16, padEnd: 16 };

describe('where an item is scrolled to', () => {
  const item = { top: 1000, height: 100 };

  test('start puts its top under the padding and the margin', () => {
    expect(scrollTarget(item, view, 'start', 0)).toBe(984);
    expect(scrollTarget(item, view, 'start', 24)).toBe(960);
  });

  test('end puts its bottom above them', () => {
    expect(scrollTarget(item, view, 'end', 0)).toBe(716);
    expect(scrollTarget(item, view, 'end', 24)).toBe(740);
  });

  test('center leaves as much above as below', () => {
    expect(scrollTarget(item, view, 'center', 0)).toBe(850);
  });

  test('nearest moves no further than it has to', () => {
    expect(scrollTarget({ top: 600, height: 100 }, view, 'nearest', 0)).toBe(500);
    expect(scrollTarget({ top: 100, height: 100 }, view, 'nearest', 0)).toBe(84);
    expect(scrollTarget(item, view, 'nearest', 0)).toBe(716);
  });

  test('never above the top', () => {
    expect(scrollTarget({ top: 10, height: 20 }, view, 'start', 64)).toBe(0);
  });
});

describe('the spacer and the end', () => {
  test('fills only what it takes to reach the place held open', () => {
    expect(spacerHeight(800, 400, 1000)).toBe(200);
    expect(spacerHeight(800, 400, 1199.5)).toBe(1);
    expect(spacerHeight(800, 400, 1300)).toBe(0);
    expect(spacerHeight(0, 400, 100)).toBe(0);
  });

  test('following goes to the end, and not back past a place held open', () => {
    expect(followTarget(1000, 400, 0)).toBe(600);
    expect(followTarget(1000, 400, 800)).toBe(800);
    expect(followTarget(100, 400, 0)).toBe(0);
  });

  test('which edges there is more beyond, within a threshold', () => {
    expect(scrollableEdges(0, 400, 1000, 8)).toEqual({ start: false, end: true });
    expect(scrollableEdges(300, 400, 1000, 8)).toEqual({ start: true, end: true });
    expect(scrollableEdges(592, 400, 1000, 8)).toEqual({ start: true, end: false });
    expect(scrollableEdges(8, 400, 300, 8)).toEqual({ start: false, end: false });
  });
});

describe('where a saved thread opens', () => {
  test('start and end are what they say', () => {
    expect(openingPosition('start', 100, 1000, 400)).toBe('start');
    expect(openingPosition('end', 100, 1000, 400)).toBe('end');
  });

  test('last-anchor goes to the last turn when it does not fit', () => {
    expect(openingPosition('last-anchor', 500, 1000, 400)).toBe('anchor');
  });

  test('and to the end when it does, or there is none', () => {
    expect(openingPosition('last-anchor', 700, 1000, 400)).toBe('end');
    expect(openingPosition('last-anchor', undefined, 1000, 400)).toBe('end');
  });
});

describe('what happened to the rows', () => {
  test('the first rows are a thread being opened', () => {
    expect(itemChanges([], ['a', 'b'])).toEqual({ initial: true, appended: [], prepended: [] });
  });

  test('rows after the last one that was there are new', () => {
    expect(itemChanges(['a', 'b'], ['a', 'b', 'c', 'd'])).toEqual({ initial: false, appended: ['c', 'd'], prepended: [] });
  });

  test('rows before the first are earlier messages', () => {
    expect(itemChanges(['c'], ['a', 'b', 'c', 'd'])).toEqual({ initial: false, appended: ['d'], prepended: ['a', 'b'] });
  });

  test('a row in place of the last one is new', () => {
    expect(itemChanges(['a', 'typing'], ['a', 'reply']).appended).toEqual(['reply']);
  });

  test('a row between others is neither', () => {
    expect(itemChanges(['a', 'c'], ['a', 'b', 'c'])).toEqual({ initial: false, appended: [], prepended: [] });
  });

  test('another thread altogether is opened afresh', () => {
    expect(itemChanges(['a', 'b'], ['x', 'y']).initial).toBe(true);
  });
});

describe('what a scroll by the reader means', () => {
  const scroll = (changes: Partial<ReaderScroll>): ReaderScroll => ({
    mode: 'following',
    top: 100,
    last: 600,
    atEnd: false,
    atLimit: false,
    autoScroll: true,
    ...changes,
  });

  test('away from the end lets go', () => {
    expect(modeAfterReaderScroll(scroll({}))).toBe('free');
  });

  test('a small step up lets go too, though it is still at the end', () => {
    expect(modeAfterReaderScroll(scroll({ top: 597, atEnd: true }))).toBe('free');
  });

  test('back down to the end follows again, when following is on', () => {
    expect(modeAfterReaderScroll(scroll({ mode: 'free', top: 600, last: 300, atEnd: true }))).toBe('following');
    expect(modeAfterReaderScroll(scroll({ mode: 'free', top: 600, last: 300, atEnd: true, autoScroll: false }))).toBe('free');
  });

  test('a position the browser clamped is not the reader moving', () => {
    expect(modeAfterReaderScroll(scroll({ mode: 'anchored', atLimit: true }))).toBe('anchored');
  });
});

test('firstWhere finds the first index that holds', () => {
  const values = [1, 3, 5, 7, 9];
  expect(firstWhere(values.length, (index) => values[index] > 4)).toBe(2);
  expect(firstWhere(values.length, () => false)).toBe(5);
  expect(firstWhere(0, () => true)).toBe(0);
});
