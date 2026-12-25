import { commands } from 'vitest/browser';
import { describe, expect, test, vi } from 'vitest';
import { get, mount, part, press } from '../../../test/helpers.js';
import './index.js';
import type { Carousel } from './index.js';

async function setup(attributes = '') {
  await commands.emulateMedia({ reducedMotion: 'reduce' });
  const page = await mount(`<div style="width:300px; margin:60px"><shadcn-carousel ${attributes}>
    <shadcn-carousel-autoplay></shadcn-carousel-autoplay>
    <shadcn-carousel-content>
      ${[1, 2, 3].map((n) => `<shadcn-carousel-item><div style="height:50px">${n}</div></shadcn-carousel-item>`).join('')}
    </shadcn-carousel-content>
  </shadcn-carousel></div>`);
  const carousel = get<Carousel>(page, 'shadcn-carousel');
  await vi.waitFor(() => expect(carousel.count).toBe(3));
  return carousel;
}

describe('shadcn-carousel with reduced motion', () => {
  test('jumps to the next slide', async () => {
    const carousel = await setup();
    const viewport = part(get(carousel, 'shadcn-carousel-content'), 'viewport');
    viewport.focus();
    await press('{ArrowRight}');
    expect(viewport.scrollLeft).toBe(316);
  });

  test('does not move on by itself', async () => {
    const carousel = await setup('autoplay autoplay-delay="50"');
    expect(carousel.playing).toBe(false);
    carousel.play();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(carousel.index).toBe(0);
    expect(get(carousel, 'shadcn-carousel-autoplay').getBoundingClientRect().height).toBe(0);
  });
});
