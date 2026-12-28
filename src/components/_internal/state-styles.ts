/**
 * The focus, invalid and chosen looks, as declarations to interpolate inside the rule
 * that selects the state:
 *
 *     css`input:focus-visible { ${focusStyle} }
 *         input[aria-invalid='true'] { ${invalidStyle} }`
 *
 * Both colour the border, so the element needs one, transparent if it has no
 * visible border. An element can be both: write the invalid rule after the
 * focus rule, with at least the same specificity.
 */
import { css } from 'lit';

export const focusStyle = css`
  /* Forced colours drop box shadows but paint this outline. */
  outline: 2px solid transparent;
  outline-offset: 2px;
  border-color: var(--ring);
  box-shadow: 0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent);
  /* An invalid control keeps its colour, and says with more of it that it has the focus. */
  --_invalid-border: var(--destructive);
  --_invalid-ring: 50%;
`;

export const invalidStyle = css`
  border-color: var(
    --_invalid-border,
    light-dark(var(--destructive), color-mix(in oklab, var(--destructive) 50%, transparent))
  );
  box-shadow: 0 0 0 3px
    light-dark(
      color-mix(in oklab, var(--destructive) var(--_invalid-ring, 20%), transparent),
      color-mix(in oklab, var(--destructive) var(--_invalid-ring, 40%), transparent)
    );
`;

/** For `@media (forced-colors: active)`, which drops the background that says what is chosen. */
export const chosenStyle = css`
  forced-color-adjust: none;
  background: Highlight;
  color: HighlightText;
  /* Of the focus: inside, where it shows on the highlight and nothing clips it. */
  outline-color: HighlightText;
  outline-offset: -4px;
`;

/** Where a background says what is chosen, or how much. A printer drops it, and a ticked box looks empty. */
export const printedStyle = css`
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
`;
