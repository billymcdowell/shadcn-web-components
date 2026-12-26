/**
 * The pickers that are not colors or fonts. Append-only: codes hold the index.
 */

/** @typedef {{ id: string, title: string, value: number }} Radius */
/** @typedef {{ id: string, title: string, values: Record<'sm' | 'md' | 'lg' | 'xl', string> }} Shadow */
/** @typedef {{ id: string, title: string, factor: number }} Spacing */

/** The stops on the radius slider, in rem. */
export const radii = /** @satisfies {readonly Radius[]} */ (/** @type {const} */ ([
  { id: 'none', title: 'None', value: 0 },
  { id: 'small', title: 'Small', value: 0.45 },
  { id: 'medium', title: 'Medium', value: 0.625 },
  { id: 'large', title: 'Large', value: 0.875 },
]));

export const radiusStep = 0.025;
export const radiusMax = 1.5;

/** Black at an opacity, which both modes can use. */
const shade = (/** @type {number} */ alpha) => `rgb(0 0 0 / ${alpha})`;

/** `default` is the shadows in `tokens.css`. */
export const shadows = /** @satisfies {readonly Shadow[]} */ (/** @type {const} */ ([
  {
    id: 'default',
    title: 'Default',
    values: {
      sm: `0 1px 3px 0 ${shade(0.1)}, 0 1px 2px -1px ${shade(0.1)}`,
      md: `0 4px 6px -1px ${shade(0.1)}, 0 2px 4px -2px ${shade(0.1)}`,
      lg: `0 10px 15px -3px ${shade(0.1)}, 0 4px 6px -4px ${shade(0.1)}`,
      xl: `0 20px 25px -5px ${shade(0.1)}, 0 8px 10px -6px ${shade(0.1)}`,
    },
  },
  { id: 'none', title: 'None', values: { sm: 'none', md: 'none', lg: 'none', xl: 'none' } },
  {
    id: 'soft',
    title: 'Soft',
    values: {
      sm: `0 1px 2px 0 ${shade(0.05)}`,
      md: `0 4px 12px -2px ${shade(0.06)}`,
      lg: `0 12px 28px -6px ${shade(0.08)}`,
      xl: `0 24px 48px -12px ${shade(0.1)}`,
    },
  },
  {
    id: 'strong',
    title: 'Strong',
    values: {
      sm: `0 1px 3px 0 ${shade(0.2)}, 0 1px 2px -1px ${shade(0.2)}`,
      md: `0 4px 6px -1px ${shade(0.2)}, 0 2px 4px -2px ${shade(0.2)}`,
      lg: `0 10px 15px -3px ${shade(0.25)}, 0 4px 6px -4px ${shade(0.25)}`,
      xl: `0 20px 25px -5px ${shade(0.3)}, 0 8px 10px -6px ${shade(0.3)}`,
    },
  },
]));

/** The scale in `tokens.css`, in px: `--spacing-1-5` is `'1-5'`. */
export const spacingScale = /** @type {const} */ ({
  '0-5': 2,
  '1': 4,
  '1-5': 6,
  '2': 8,
  '2-5': 10,
  '3': 12,
  '3-5': 14,
  '4': 16,
  '5': 20,
  '6': 24,
  '7': 28,
  '8': 32,
  '9': 36,
  '10': 40,
  '12': 48,
});

export const spacings = /** @satisfies {readonly Spacing[]} */ (/** @type {const} */ ([
  { id: 'default', title: 'Default', factor: 1 },
  { id: 'compact', title: 'Compact', factor: 0.875 },
  { id: 'roomy', title: 'Roomy', factor: 1.125 },
]));

/** A spacing token's value for a factor: whole and half pixels only, in rem. */
export function scaleSpacing(/** @type {number} */ px, /** @type {number} */ factor) {
  const scaled = Math.round((px * factor) / 0.5) * 0.5;
  return `${+(scaled / 16).toFixed(5)}rem`;
}
