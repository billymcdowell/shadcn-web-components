import { describe, expect, test } from 'vitest';
import '../src/components/button/index.js';
import '../src/components/dropdown-menu/index.js';
import '../src/components/input/index.js';
import { click, get, mount, part } from './helpers.js';

const setOnPage = (name: string, value: string) => document.documentElement.style.setProperty(name, value);

async function buttonStyle(): Promise<CSSStyleDeclaration> {
  const page = await mount('<shadcn-button>Save</shadcn-button>');
  return getComputedStyle(part(get(page, 'shadcn-button'), 'button'));
}

describe('tokens set on the page', () => {
  test.fails('--font-sans changes the font of components', async () => {
    setOnPage('--font-sans', 'monospace');

    expect((await buttonStyle()).fontFamily).toBe('monospace');
  });

  test.fails('the spacing scale changes their padding', async () => {
    setOnPage('--spacing-4', '37px');

    expect((await buttonStyle()).paddingLeft).toBe('37px');
  });

  test.fails('the type scale changes their font size', async () => {
    setOnPage('--font-size-sm', '23px');

    expect((await buttonStyle()).fontSize).toBe('23px');
  });

  test.fails('the transition tokens change their timing', async () => {
    setOnPage('--transition-fast', '2s linear');
    const page = await mount('<shadcn-input></shadcn-input>');

    const style = getComputedStyle(part(get(page, 'shadcn-input'), 'input'));

    expect(style.transitionDuration).toBe('2s, 2s');
  });

  test.fails('the shadow tokens change their shadows', async () => {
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
  test.fails('"light" applies the light theme inside it', async () => {
    const probe = '<div style="background-color: var(--background)">Text</div>';
    document.documentElement.setAttribute('data-theme', 'light');
    const onRoot = getComputedStyle(get(await mount(probe), 'div')).backgroundColor;
    document.documentElement.removeAttribute('data-theme');

    const inside = await mount(`<div data-theme="light">${probe}</div>`);

    expect(getComputedStyle(get(inside, '[data-theme] > div')).backgroundColor).toBe(onRoot);
  });
});
