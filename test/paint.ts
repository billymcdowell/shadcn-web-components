/** What an element looks like, for tests of effects that only show in pixels. */
import { page } from 'vitest/browser';
import { frame, settle } from './helpers.ts';

export interface Paint {
  /** The lightness, 0 to 255, of the pixel at a point of the element in CSS pixels. */
  at(x: number, y: number): number;
  /** How many pixels differ clearly from the top left one. */
  marked(): number;
  data: string;
}

export async function paint(element: Element): Promise<Paint> {
  await settle();
  await frame();
  const data = await page.screenshot({ element, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas.');
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const scale = canvas.width / element.getBoundingClientRect().width;
  const lightness = (index: number) => (pixels[index] + pixels[index + 1] + pixels[index + 2]) / 3;
  return {
    data,
    at: (x, y) => lightness((Math.floor(y * scale) * canvas.width + Math.floor(x * scale)) * 4),
    marked: () => {
      let count = 0;
      for (let index = 0; index < pixels.length; index += 4) {
        if (Math.abs(lightness(index) - lightness(0)) > 40) count += 1;
      }
      return count;
    },
  };
}
