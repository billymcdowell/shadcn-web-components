import { css, html, LitElement, render } from 'lit';
import { commands } from 'vitest/browser';
import { describe, expect, test } from 'vitest';
import { accessibleNodes, get, mount, press, settle } from '../../../test/helpers.js';
import { isRtl } from './direction.js';
import { exitAnimation } from './exit-animation.js';
import * as icons from './icons.js';
import { focusStyle, invalidStyle } from './state-styles.js';

class StateProbe extends LitElement {
  static styles = css`
    input { border: 1px solid var(--input); }
    input:focus-visible { ${focusStyle} }
    input[aria-invalid='true'] { ${invalidStyle} }
  `;
  render() {
    return html`<input aria-label="Plain" /><input aria-label="Wrong" aria-invalid="true" />`;
  }
}
customElements.define('test-state-styles', StateProbe);

async function inputs(theme: string) {
  const page = await mount(`<div class="${theme}"><test-state-styles></test-state-styles></div>`);
  return [...get(page, 'test-state-styles').shadowRoot!.querySelectorAll('input')];
}

describe('focus and invalid styles', () => {
  test.each(['light', 'dark'])('in the %s theme, focus adds a 3px ring and colours the border', async (theme) => {
    const [plain] = await inputs(theme);
    const before = getComputedStyle(plain).borderTopColor;
    expect(getComputedStyle(plain).boxShadow).toBe('none');

    await press('{Tab}');

    const style = getComputedStyle(plain);
    expect(style.boxShadow).toContain('0px 0px 0px 3px');
    expect(style.borderTopColor).not.toBe(before);
  });

  test.each(['light', 'dark'])('in the %s theme, invalid shows without focus and keeps its red with it', async (theme) => {
    const [plain, wrong] = await inputs(theme);
    const resting = { shadow: getComputedStyle(wrong).boxShadow, border: getComputedStyle(wrong).borderTopColor };
    expect(resting.shadow).toContain('0px 0px 0px 3px');
    expect(resting.border).not.toBe(getComputedStyle(plain).borderTopColor);

    wrong.focus();
    await press('{Shift>}{Tab}{/Shift}{Tab}');

    expect(wrong.matches(':focus-visible')).toBe(true);
    expect(getComputedStyle(wrong).boxShadow).not.toBe(resting.shadow);
    wrong.style.color = 'var(--destructive)';
    expect(getComputedStyle(wrong).borderTopColor).toBe(getComputedStyle(wrong).color);
  });

  test('invalid differs between the themes', async () => {
    const [, light] = await inputs('light');
    const [, dark] = await inputs('dark');

    expect(getComputedStyle(light).boxShadow).not.toBe(getComputedStyle(dark).boxShadow);
  });
});

describe('icons', () => {
  test('are hidden from assistive technology unless given a label', async () => {
    const page = await mount('<button aria-label="Close"></button><div></div>');
    render(icons.xIcon(), get(page, 'button'));
    render(icons.searchIcon('Search'), get(page, 'div'));
    await settle();

    const images = (await accessibleNodes(page)).filter((node) => node.role === 'image' || node.role === 'img');

    expect(images.map((node) => node.name)).toEqual(['Search']);
    expect(get(page, 'button svg').getAttribute('aria-hidden')).toBe('true');
  });

  test('every one draws something at 1rem', async () => {
    const page = await mount('<div></div>');
    const all = Object.values(icons);
    render(
      all.map((icon) => icon()),
      get(page, 'div'),
    );

    const drawn = [...page.querySelectorAll('svg')].map((element) => ({
      size: element.getBoundingClientRect().width,
      shapes: element.getBBox().width > 0,
    }));

    expect(drawn).toHaveLength(all.length);
    expect(drawn.filter((icon) => icon.size !== 16 || !icon.shapes)).toEqual([]);
  });
});

describe('isRtl', () => {
  test('follows the computed direction', async () => {
    const page = await mount(`
      <div dir="rtl"><p>a</p><div dir="ltr"><p>b</p></div></div>
      <div style="direction: rtl"><p>c</p></div>
      <p>d</p>`);

    expect([...page.querySelectorAll('p')].map(isRtl)).toEqual([true, false, true, false]);
  });
});

describe('exitAnimation', () => {
  const styles = `<style>
    @keyframes test-leave { to { opacity: 0; } }
    @keyframes test-turn { to { rotate: 360deg; } }
    .leaving { animation: test-leave 200ms forwards; }
    .spinning { animation: test-turn 1s infinite; }
  </style>`;

  async function panel() {
    const page = await mount(`${styles}<div id="panel"><span class="spinning">o</span></div>`);
    return get(page, '#panel');
  }

  async function settled(promise: Promise<void>) {
    let done = false;
    void promise.then(() => (done = true));
    await new Promise((resolve) => setTimeout(resolve, 0));
    return () => done;
  }

  test('resolves when the animation has run, ignoring endless ones', async () => {
    const element = await panel();
    element.classList.add('leaving');

    const exit = exitAnimation(element);
    const done = await settled(exit);
    expect(done()).toBe(false);
    await exit;

    expect(getComputedStyle(element).opacity).toBe('0');
  });

  test('resolves at once under reduced motion', async () => {
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    const element = await panel();
    element.classList.add('leaving');

    const done = await settled(exitAnimation(element));

    expect(done()).toBe(true);
  });

  test('resolves at once when nothing animates', async () => {
    const done = await settled(exitAnimation(await panel()));

    expect(done()).toBe(true);
  });

  test('resolves when the animation is cancelled', async () => {
    const element = await panel();
    element.classList.add('leaving');
    const exit = exitAnimation(element);

    element.classList.remove('leaving');

    await expect(exit).resolves.toBeUndefined();
  });
});
