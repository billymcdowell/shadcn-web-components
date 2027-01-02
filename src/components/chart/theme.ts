import { css } from 'lit';

/** The colours and type of the page where the chart is, as a canvas can use them. */
export interface ChartPalette {
  text: string;
  muted: string;
  grid: string;
  border: string;
  background: string;
  track: string;
  series: string[];
  font: string;
}

/** The variables whose change the chart has to follow. */
const themed = [
  '--_text',
  '--_muted',
  '--_grid',
  '--_border',
  '--_background',
  '--_track',
  ...Array.from({ length: 5 }, (_, index) => `--chart-${index + 1}`),
];

export const probeStyles = css`
  .probe {
    position: absolute;
    width: max-content;
    font-size: 12px;
    white-space: nowrap;
    visibility: hidden;
    pointer-events: none;
    font-family: var(--font-sans);
    transition: box-shadow 1ms;
    /* Forced colours would give every series the same one. */
    forced-color-adjust: none;
    --_text: var(--foreground);
    --_muted: var(--muted-foreground);
    /* Half of the dark border, which is itself faint, would not be seen. */
    --_grid: light-dark(color-mix(in oklab, var(--border) 50%, transparent), var(--border));
    --_border: var(--border);
    --_background: var(--background);
    --_track: var(--muted);
  }

  /* Its width tells one font from another: no event says in every browser that a font has loaded. */
  .probe::before {
    content: '0Mwil';
  }

  @media (forced-colors: active) {
    .probe {
      --_text: CanvasText;
      --_muted: CanvasText;
      --_grid: GrayText;
      --_border: CanvasText;
      --_background: Canvas;
      --_track: Canvas;
    }
  }
`;

/**
 * Sets what the probe watches. Its shadow changes, and with it starts a
 * transition, whenever one of these colours does, whatever caused it: a class
 * on an ancestor, a media query or a new stylesheet.
 */
export function watch(probe: HTMLElement, properties: readonly string[]): void {
  const shadow = [...themed, ...properties].map((name) => `0 0 0 0 var(${name}, transparent)`).join();
  if (probe.style.boxShadow !== shadow) probe.style.boxShadow = shadow;
}

/**
 * Turns a CSS colour, which may use `var()`, `light-dark()` or `color-mix()`,
 * into the one it stands for here. A canvas understands no variables.
 */
export function resolveColor(probe: HTMLElement, value: string): string {
  probe.style.color = '';
  probe.style.color = value;
  const color = probe.style.color ? getComputedStyle(probe).color : value;
  probe.style.color = '';
  return color;
}

/** How wide some letters are in the font of the page, or `auto` while the chart is hidden. */
export const lettersWidth = (probe: HTMLElement): string => getComputedStyle(probe).width;

export function readPalette(probe: HTMLElement): ChartPalette {
  const color = (value: string) => resolveColor(probe, value);
  return {
    text: color('var(--_text)'),
    muted: color('var(--_muted)'),
    grid: color('var(--_grid)'),
    border: color('var(--_border)'),
    background: color('var(--_background)'),
    track: color('var(--_track)'),
    series: Array.from({ length: 5 }, (_, index) => color(`var(--chart-${index + 1})`)),
    font: getComputedStyle(probe).fontFamily,
  };
}
