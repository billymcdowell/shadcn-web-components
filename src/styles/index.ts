import { css } from 'lit';
import { tokensBase } from './tokens-base.js';
import { tokensMotion } from './tokens-motion.js';

export { tokensBase } from './tokens-base.js';
export { tokensMotion } from './tokens-motion.js';
export { noScrollbar } from './no-scrollbar.js';
export { registerScrollFadeProperties, scrollFade } from './scroll-fade.js';
export { shimmer } from './shimmer.js';
export { typeset } from './typeset.js';

export const focusRing = css`
  outline: 2px solid transparent;
  outline-offset: 2px;

  &:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }
`;

/**
 * `tokensBase` and `tokensMotion` together.
 *
 * @deprecated Load `styles/tokens.css` on the page, and use `tokensMotion` for
 * the keyframes.
 */
export const tokens = [tokensBase, tokensMotion];
