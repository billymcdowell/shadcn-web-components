/**
 * The hook for controls that are joined into one, as in a button group or a
 * toggle group with no spacing. The group writes `data-join` on each element,
 * naming the sides that touch a neighbour: `start` and `end` in a row, `top`
 * and `bottom` in a column. The element squares those corners itself and drops
 * the border of its leading side, so the two borders do not double.
 *
 * A joined box has the radius of `--radius-lg` on its outer corners, whatever
 * size it has on its own, so that a row of small buttons matches the rest.
 *
 * Buttons and text fields built on `FormElement` take part without doing
 * anything. Any other element lists `joinStyles` in its styles, marks its box
 * with `data-join-target` and declares `static joinable = true`, and
 * `static joinGrows = true` as well if it takes the width that is left in a row.
 */
import { css } from 'lit';

export const joinStyles = css`
  :host([data-join]) [data-join-target] {
    border-radius: var(--button-border-radius, var(--toggle-border-radius, var(--radius-lg)));
  }

  :host([data-join~='start']) [data-join-target] {
    border-start-start-radius: 0;
    border-end-start-radius: 0;
    border-inline-start-width: 0;
  }

  :host([data-join~='end']) [data-join-target] {
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }

  :host([data-join~='top']) [data-join-target] {
    border-start-start-radius: 0;
    border-start-end-radius: 0;
    border-block-start-width: 0;
  }

  :host([data-join~='bottom']) [data-join-target] {
    border-end-start-radius: 0;
    border-end-end-radius: 0;
  }

  /* The focus ring is not covered by the next one. */
  :host([data-join]) [data-join-target]:focus-visible,
  :host([data-join]) [data-join-target]:focus-within {
    position: relative;
    z-index: 1;
  }
`;

/** Controls with a box of their own to square. A checkbox or a slider thumb keeps its shape. */
export const isJoinTarget = (control: Element): boolean =>
  control.matches('button, a, select, textarea, input:not([type="checkbox"], [type="radio"], [type="range"])');
