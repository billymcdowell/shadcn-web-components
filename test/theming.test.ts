import { css, html, LitElement } from 'lit';
import { commands } from 'vitest/browser';
import { describe, expect, test } from 'vitest';
import '../src/components/calendar/index.js';
import '../src/components/button/index.js';
import '../src/components/dropdown-menu/index.js';
import '../src/components/input/index.js';
import { tokensBase } from '../src/styles/index.js';
import { click, get, mount, part } from './helpers.js';

const setOnPage = (name: string, value: string) => document.documentElement.style.setProperty(name, value);

async function buttonStyle(): Promise<CSSStyleDeclaration> {
  const page = await mount('<shadcn-button>Save</shadcn-button>');
  return getComputedStyle(part(get(page, 'shadcn-button'), 'button'));
}

describe('tokens set on the page', () => {
  test('--font-sans changes the font of components', async () => {
    setOnPage('--font-sans', 'monospace');

    expect((await buttonStyle()).fontFamily).toBe('monospace');
  });

  test('the spacing scale changes their padding', async () => {
    setOnPage('--spacing-2-5', '37px');

    expect((await buttonStyle()).paddingLeft).toBe('37px');
  });

  test('the type scale changes their font size', async () => {
    setOnPage('--font-size-sm', '23px');

    expect((await buttonStyle()).fontSize).toBe('23px');
  });

  test('the transition tokens change their timing', async () => {
    setOnPage('--transition-fast', '2s linear');
    const page = await mount('<shadcn-input></shadcn-input>');

    const style = getComputedStyle(part(get(page, 'shadcn-input'), 'input'));

    expect(style.transitionDuration).toMatch(/^2s(, 2s)*$/);
  });

  test('the shadow tokens change their shadows', async () => {
    setOnPage('--shadow-md', 'rgb(255, 0, 0) 0px 0px 0px 5px');
    const page = await mount(`
      <shadcn-dropdown-menu>
        <shadcn-dropdown-menu-trigger><shadcn-button>Options</shadcn-button></shadcn-dropdown-menu-trigger>
        <shadcn-dropdown-menu-content>
          <shadcn-dropdown-menu-item>Profile</shadcn-dropdown-menu-item>
        </shadcn-dropdown-menu-content>
      </shadcn-dropdown-menu>
    `);
    await click(get(page, 'shadcn-button'));
    const menu = get(get(page, 'shadcn-dropdown-menu-content').shadowRoot!, '[role="menu"]');

    expect(getComputedStyle(menu).boxShadow).toContain('rgb(255, 0, 0)');
  });
});

describe('data-theme on a container', () => {
  test('"light" applies the light theme inside it', async () => {
    const probe = '<div style="background-color: var(--background)">Text</div>';
    document.documentElement.setAttribute('data-theme', 'light');
    const onRoot = getComputedStyle(get(await mount(probe), 'div')).backgroundColor;
    document.documentElement.removeAttribute('data-theme');

    const inside = await mount(`<div data-theme="light">${probe}</div>`);

    expect(getComputedStyle(get(inside, '[data-theme] > div')).backgroundColor).toBe(onRoot);
  });
});

/** How light a computed colour renders, from 0 (black) to 255 (white). */
function lightness(color: string): number {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return (red + green + blue) / 3;
}

/** 'light' or 'dark', from the fill of a default button, which is the reverse of its surroundings. */
function themeAround(button: Element): 'light' | 'dark' {
  return lightness(getComputedStyle(part(button, 'button')).backgroundColor) < 128 ? 'light' : 'dark';
}

const themes = (page: Element) => [...page.querySelectorAll('shadcn-button')].map(themeAround);

describe('light and dark', () => {
  test('a page with no theme set is light', async () => {
    const page = await mount('<shadcn-button>Save</shadcn-button>');

    expect(themes(page)).toEqual(['light']);
    expect(lightness(getComputedStyle(document.body).backgroundColor)).toBeGreaterThan(250);
    expect(getComputedStyle(document.documentElement).colorScheme).toBe('light');
  });

  test.each([
    ['class', 'class="dark"', 'class="light"'],
    ['data-theme', 'data-theme="dark"', 'data-theme="light"'],
  ])('%s switches any element, however deeply nested', async (_name, dark, light) => {
    const save = '<shadcn-button>Save</shadcn-button>';
    const page = await mount(
      `<div ${dark}>${save}<div ${light}>${save}<div ${dark}>${save}<div ${light}>${save}</div></div></div></div>${save}`,
    );

    expect(themes(page)).toEqual(['dark', 'light', 'dark', 'light', 'light']);
  });

  test('a themed element sets its colour scheme and the colour of its text', async () => {
    const page = await mount('<div class="dark"><p>Dark</p><div data-theme="light"><p>Light</p></div></div>');
    const [dark, light] = page.querySelectorAll('p');

    expect(getComputedStyle(dark).colorScheme).toBe('dark');
    expect(lightness(getComputedStyle(dark).color)).toBeGreaterThan(200);
    expect(getComputedStyle(light).colorScheme).toBe('light');
    expect(lightness(getComputedStyle(light).color)).toBeLessThan(60);
  });

  test('a dark root element can be switched back inside', async () => {
    document.documentElement.classList.add('dark');
    const page = await mount('<shadcn-button>A</shadcn-button><div class="light"><shadcn-button>B</shadcn-button></div>');

    expect(themes(page)).toEqual(['dark', 'light']);
  });
});

describe('a theme pasted from ui.shadcn.com', () => {
  const theme = `<style>
    :root {
      --radius: 1rem;
      --background: rgb(250, 240, 230);
      --primary: rgb(120, 0, 0);
    }
    .dark {
      --background: rgb(10, 20, 30);
      --primary: rgb(0, 200, 0);
    }
  </style>`;
  const fill = (button: Element) => getComputedStyle(part(button, 'button')).backgroundColor;

  test('replaces the light and dark colours and the radius', async () => {
    const page = await mount(`${theme}
      <shadcn-button>Light</shadcn-button>
      <div class="dark"><shadcn-button>Dark</shadcn-button></div>`);
    const [light, dark] = page.querySelectorAll('shadcn-button');

    expect(fill(light)).toBe('rgb(120, 0, 0)');
    expect(fill(dark)).toBe('rgb(0, 200, 0)');
    expect(getComputedStyle(part(light, 'button')).borderTopLeftRadius).toBe('16px');
    expect(getComputedStyle(part(dark, 'button')).borderTopLeftRadius).toBe('16px');
  });

  test('applies when the root element is dark', async () => {
    document.documentElement.classList.add('dark');
    const page = await mount(`${theme}<shadcn-button>Dark</shadcn-button>`);

    expect(fill(get(page, 'shadcn-button'))).toBe('rgb(0, 200, 0)');
  });
});

describe('the radius scale', () => {
  const steps = ['sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl'];
  const probes = steps.map((step) => `<div style="border-radius: var(--radius-${step})"></div>`).join('');
  const radii = (root: Element) =>
    [...root.querySelectorAll('div:empty')].map((probe) => getComputedStyle(probe).borderTopLeftRadius);

  test('is a set of multiples of --radius', async () => {
    const page = await mount(probes);

    expect(radii(page)).toEqual(['6px', '8px', '10px', '14px', '18px', '22px', '26px']);
  });

  test('follows --radius set on a themed element', async () => {
    const page = await mount(`
      <style>.round { --radius: 20px }</style>
      <div class="dark round">${probes}</div>`);

    expect(radii(page)).toEqual(['12px', '16px', '20px', '28px', '36px', '44px', '52px']);
  });

  test('follows --radius set inline on a container or a component', async () => {
    const page = await mount(`
      <div style="--radius: 0px"><shadcn-button>Square</shadcn-button></div>
      <shadcn-button style="--radius: 20px">Round</shadcn-button>`);
    const corners = [...page.querySelectorAll('shadcn-button')].map(
      (button) => getComputedStyle(part(button, 'button')).borderTopLeftRadius,
    );

    expect(corners).toEqual(['0px', '20px']);
  });

  test('can follow a stylesheet rule without changing theme', async () => {
    const page = await mount(`
      <style>.round { --radius: 20px }</style>
      <div class="dark"><div class="round" data-theme="inherit"><shadcn-button>Round</shadcn-button></div></div>`);
    const button = get(page, 'shadcn-button');

    expect(getComputedStyle(part(button, 'button')).borderTopLeftRadius).toBe('20px');
    expect(themeAround(button)).toBe('dark');
  });

  test('lets a page set one step', async () => {
    setOnPage('--radius-lg', '3px');

    expect((await buttonStyle()).borderTopLeftRadius).toBe('3px');
  });
});

describe('tokens set on a container', () => {
  test('reach the components inside it', async () => {
    const page = await mount('<div style="--spacing-2-5: 37px"><shadcn-button>Save</shadcn-button></div>');

    expect(getComputedStyle(part(get(page, 'shadcn-button'), 'button')).paddingLeft).toBe('37px');
  });

  test('include a component size variable', async () => {
    const page = await mount('<div style="--calendar-cell-size: 50px"><shadcn-calendar></shadcn-calendar></div>');
    const day = get(get(page, 'shadcn-calendar').shadowRoot!, '.day');

    expect(getComputedStyle(day).width).toBe('50px');
  });
});

describe('reduced motion', () => {
  test('stops transitions even where the page sets its own timing', async () => {
    setOnPage('--transition-fast', '2s linear');
    await commands.emulateMedia({ reducedMotion: 'reduce' });
    const page = await mount('<shadcn-input></shadcn-input>');

    expect(getComputedStyle(part(get(page, 'shadcn-input'), 'input')).transitionDuration).toMatch(/^0s(, 0s)*$/);
  });
});

describe('no component', () => {
  const tokenNames = [
    '--spacing-2', '--spacing-4', '--radius-md', '--radius-lg', '--font-sans', '--font-mono',
    '--font-size-sm', '--font-medium', '--leading-normal', '--tracking-tight', '--shadow-md',
    '--transition-fast', '--animation-spin-duration',
  ];

  test('redeclares a shared token on itself', async () => {
    const folders = import.meta.glob<Record<string, unknown>>('../src/components/*/index.ts', { eager: true });
    const tags = Object.values(folders)
      .flatMap((exports) => Object.values(exports))
      .flatMap((value) => (typeof value === 'function' ? (customElements.getName(value as CustomElementConstructor) ?? []) : []));
    for (const name of tokenNames) setOnPage(name, '7px');

    const page = await mount(tags.map((tag) => `<${tag}></${tag}>`).join(''));
    const redeclared = [...page.children].flatMap((element) =>
      tokenNames
        .filter((name) => getComputedStyle(element).getPropertyValue(name) !== '7px')
        .map((name) => `${element.localName} ${name}`),
    );

    expect(tags.length).toBeGreaterThan(150);
    expect(redeclared).toEqual([]);
  });
});

class TokensBaseProbe extends LitElement {
  static styles = [tokensBase, css`:host { display: block; }`];
  render() {
    return html`<slot></slot>`;
  }
}
customElements.define('test-tokens-base', TokensBaseProbe);

describe('the deprecated tokensBase', () => {
  test('holds the same values as tokens.css', async () => {
    const names = [...tokensBase.cssText.matchAll(/(--[a-z0-9-]+):/g)].map((match) => match[1]);
    const page = await mount('<test-tokens-base></test-tokens-base><div style="display: block"></div>');
    const [probe, plain] = page.children;

    const differing = [...new Set(names)].filter(
      (name) => getComputedStyle(probe).getPropertyValue(name) !== getComputedStyle(plain).getPropertyValue(name),
    );

    expect(names.length).toBeGreaterThan(40);
    expect(differing).toEqual([]);
  });
});
