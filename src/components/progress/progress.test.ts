import { describe, expect, test } from 'vitest';
import { accessibleNames, axeViolations, get, mount, part, settle } from '../../../test/helpers.js';
import './index.js';
import type { Progress } from './progress.js';

const progress = (page: Element) => get<Progress>(page, 'shadcn-progress');
const bar = (page: Element) => part(progress(page), 'track');
const aria = (page: Element) =>
  ['aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'].map((name) => bar(page).getAttribute(name));
const names = (page: Element) => accessibleNames(page, 'progressbar');
/** How much of the track the indicator covers. */
const filled = (page: Element) => {
  const indicator = part(progress(page), 'indicator');
  for (const animation of indicator.getAnimations()) animation.finish();
  const track = bar(page).getBoundingClientRect();
  const box = indicator.getBoundingClientRect();
  return (Math.min(box.right, track.right) - Math.max(box.left, track.left)) / track.width;
};
const valueText = (page: Element) => part(get(page, 'shadcn-progress-value'), 'value').textContent;
/** What is shown, with what the page put in the value. */
const shown = (page: Element) => {
  const value = get(page, 'shadcn-progress-value');
  return value.textContent?.trim() || part(value, 'value').textContent?.trim();
};

describe('shadcn-progress', () => {
  test('is a progressbar with its values, a percentage and a default name', async () => {
    const page = await mount('<shadcn-progress value="64"></shadcn-progress>');

    expect(await names(page)).toEqual(['Progress']);
    expect(aria(page)).toEqual(['0', '100', '64', '64%']);
    expect(filled(page)).toBeCloseTo(0.64, 2);
    expect(progress(page).dataset.slot).toBe('progress');
    expect(progress(page).hasAttribute('data-progressing')).toBe(true);
  });

  test('works between min and max', async () => {
    const page = await mount('<shadcn-progress min="10" max="30" value="15" locale="en-US"></shadcn-progress>');

    expect(aria(page)).toEqual(['10', '30', '15', '25%']);
    expect(filled(page)).toBeCloseTo(0.25, 2);
  });

  test('uses the language of the browser for a locale it cannot read', async () => {
    const page = await mount('<shadcn-progress value="64" locale="en_US"></shadcn-progress>');

    expect(aria(page)).toEqual(['0', '100', '64', '64%']);
  });

  test.each([
    ['-5', '0'],
    ['250', '100'],
    ['nonsense', '0'],
  ])('keeps a value of %s inside the range', async (value, expected) => {
    const page = await mount(`<shadcn-progress value="${value}"></shadcn-progress>`);

    expect(bar(page).getAttribute('aria-valuenow')).toBe(expected);
  });

  test('is complete at max', async () => {
    const page = await mount('<shadcn-progress value="100"></shadcn-progress>');

    expect(progress(page).hasAttribute('data-complete')).toBe(true);
    expect(progress(page).hasAttribute('data-progressing')).toBe(false);
  });

  test('is named by its label, which the page can override', async () => {
    const page = await mount(`
      <shadcn-progress value="1"><shadcn-progress-label>Upload</shadcn-progress-label></shadcn-progress>
      <shadcn-progress value="1" aria-label="Download"><shadcn-progress-label>File</shadcn-progress-label></shadcn-progress>
      <p id="name">Sync</p><shadcn-progress value="1" aria-labelledby="name"></shadcn-progress>`);

    expect(await names(page)).toEqual(['Upload', 'Download', 'Sync']);
  });

  test('is renamed by a label that arrives later, and by the label property', async () => {
    const page = await mount('<shadcn-progress value="1"></shadcn-progress><shadcn-progress></shadcn-progress>');
    const [first, second] = page.querySelectorAll('shadcn-progress');

    first.innerHTML = '<shadcn-progress-label>Copying</shadcn-progress-label>';
    second.label = 'Saving';
    await settle();

    expect(await names(page)).toEqual(['Copying', 'Saving']);
  });

  test('shows the formatted value beside its label', async () => {
    const page = await mount(`
      <div style="width: 300px"><shadcn-progress value="33" locale="en-US">
        <shadcn-progress-label>Upload</shadcn-progress-label><shadcn-progress-value></shadcn-progress-value>
      </shadcn-progress></div>`);
    const label = get(page, 'shadcn-progress-label').getBoundingClientRect();
    const value = get(page, 'shadcn-progress-value').getBoundingClientRect();
    const track = bar(page).getBoundingClientRect();

    expect(valueText(page)).toBe('33%');
    expect(value.right).toBeCloseTo(track.right, 0);
    expect(value.top).toBeCloseTo(label.top, 0);
    expect(track.top - label.bottom).toBeCloseTo(12, 0);

    progress(page).value = 50;
    await settle();
    expect(valueText(page)).toBe('50%');
  });

  test('formats the value as asked, or says the text it is given', async () => {
    const page = await mount('<shadcn-progress value="3" max="10" locale="en-US"><shadcn-progress-value></shadcn-progress-value></shadcn-progress>');

    progress(page).format = { style: 'unit', unit: 'gigabyte' };
    await settle();
    expect([shown(page), aria(page)[3]]).toEqual(['3 GB', '3 GB']);

    progress(page).valueText = '3 of 10 files';
    await settle();
    expect([shown(page), aria(page)[3]]).toEqual(['3 of 10 files', '3 of 10 files']);
  });

  test('a value element with content of its own keeps it', async () => {
    const page = await mount('<shadcn-progress value="40"><shadcn-progress-value>Almost</shadcn-progress-value></shadcn-progress>');

    expect(shown(page)).toBe('Almost');
    expect(get(page, 'shadcn-progress-value').getBoundingClientRect().width).toBeGreaterThan(0);
  });

  test.each([
    ['the attribute', '<shadcn-progress indeterminate></shadcn-progress>'],
    ['a null value', '<shadcn-progress></shadcn-progress>'],
  ])('is indeterminate with %s', async (_, markup) => {
    const page = await mount(markup.replace('></', '><shadcn-progress-value></shadcn-progress-value></'));
    if (!progress(page).indeterminate) progress(page).value = null;
    await settle();

    expect(aria(page)).toEqual(['0', '100', null, null]);
    expect(valueText(page)).toBe('');
    expect(progress(page).hasAttribute('data-indeterminate')).toBe(true);
    // A bar that had a value may still be in the transition away from it.
    const names = (part(progress(page), 'indicator').getAnimations() as CSSAnimation[]).map((each) => each.animationName);
    expect(names).toContain('shadcn-progress-slide');
  });

  test('has the thin track of the current look', async () => {
    const page = await mount('<shadcn-progress value="1"></shadcn-progress>');

    expect(bar(page).getBoundingClientRect().height).toBe(4);
  });

  test('passes axe in light and dark', async () => {
    const page = await mount(`
      <shadcn-progress value="40"><shadcn-progress-label>Upload</shadcn-progress-label><shadcn-progress-value></shadcn-progress-value></shadcn-progress>
      <shadcn-progress indeterminate aria-label="Loading"></shadcn-progress>`);

    expect(await axeViolations(page)).toEqual([]);
  });
});
