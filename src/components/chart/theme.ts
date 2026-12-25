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
  '--foreground',
  '--muted-foreground',
  '--border',
  '--background',
  '--muted',
  ...Array.from({ length: 5 }, (_, index) => `--chart-${index + 1}`),
];

export const probeStyles = css`
  .probe {
    position: absolute;
    visibility: hidden;
    pointer-events: none;
    font-family: var(--font-sans);
    transition: box-shadow 1ms;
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

export function readPalette(probe: HTMLElement): ChartPalette {
  const color = (value: string) => resolveColor(probe, value);
  return {
    text: color('var(--foreground)'),
    muted: color('var(--muted-foreground)'),
    // Half of the dark border, which is itself faint, would not be seen.
    grid: color('light-dark(color-mix(in oklab, var(--border) 50%, transparent), var(--border))'),
    border: color('var(--border)'),
    background: color('var(--background)'),
    track: color('var(--muted)'),
    series: Array.from({ length: 5 }, (_, index) => color(`var(--chart-${index + 1})`)),
    font: getComputedStyle(probe).fontFamily,
  };
}
