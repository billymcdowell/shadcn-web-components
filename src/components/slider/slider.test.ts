import { describe, expect, test } from 'vitest';
import { get, mount, part } from '../../../test/helpers.js';
import './index.js';

describe('shadcn-slider', () => {
  test.fails('its value is part of the form data', async () => {
    const page = await mount('<form><shadcn-slider name="volume" value="30"></shadcn-slider></form>');

    expect(new FormData(get<HTMLFormElement>(page, 'form')).getAll('volume')).toEqual(['30']);
  });

  test.fails('right to left, a low value puts the thumb on the right', async () => {
    const page = await mount('<div dir="rtl" style="width: 300px"><shadcn-slider value="10"></shadcn-slider></div>');
    const slider = part(get(page, 'shadcn-slider'), 'slider');

    const track = slider.getBoundingClientRect();
    const thumb = get(slider, '[role="slider"]').getBoundingClientRect();

    expect(thumb.x + thumb.width / 2).toBeGreaterThan(track.x + track.width / 2);
  });
});
