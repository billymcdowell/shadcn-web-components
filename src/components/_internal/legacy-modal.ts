/**
 * The look Alert Dialog, Sheet and Drawer had before the modal base, kept until
 * they are restyled to current shadcn. Nothing else should use this.
 */
import { css, type CSSResultGroup } from 'lit';
import { property } from 'lit/decorators.js';
import { ModalContent, modalStyles } from './modal.js';

export abstract class LegacyModalContent extends ModalContent {
  static override styles: CSSResultGroup = [
    modalStyles,
    css`
      .overlay {
        background: oklch(0 0 0 / 80%);
      }

      .panel {
        display: flex;
        flex-direction: column;
        border: 1px solid var(--border);
        background: var(--background);
        color: var(--foreground);
        box-shadow:
          0 20px 25px -5px oklch(0 0 0 / 0.2),
          0 8px 10px -6px oklch(0 0 0 / 0.2);
      }

      dialog[data-state='open'] .overlay {
        animation-duration: var(--transition-base);
      }

      dialog[data-state='closed'] .overlay {
        animation-duration: var(--transition-base);
      }
    `,
  ];

  /**
   * The accessible name.
   *
   * @deprecated Use the `aria-label` attribute or `ariaLabel`.
   */
  @property({ attribute: false })
  get accessibleLabel(): string {
    return this.getAttribute('aria-label') ?? '';
  }

  set accessibleLabel(value: string) {
    if (value) this.setAttribute('aria-label', value);
    else this.removeAttribute('aria-label');
  }
}

export const legacyTitleStyles = css`
  :host {
    display: block;
    margin: 0;
    font-size: var(--font-size-lg);
    font-weight: var(--font-semibold);
    line-height: 1.5;
    letter-spacing: -0.025em;
    color: var(--foreground);
  }

  h2 {
    margin: 0;
    font: inherit;
  }
`;

export const legacyDescriptionStyles = css`
  :host {
    display: block;
    margin: 0;
    font-size: var(--font-size-sm);
    color: var(--muted-foreground);
    line-height: 1.5;
  }
`;

export const legacyHeaderStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    text-align: center;
  }

  @media (min-width: 640px) {
    :host {
      text-align: start;
    }
  }
`;

export const legacyFooterStyles = css`
  /* The base footer's wrapper is not wanted here: the host lays its content out. */
  .band {
    display: contents;
  }

  :host {
    display: flex;
    flex-direction: column-reverse;
    gap: var(--spacing-2);
  }

  @media (min-width: 640px) {
    :host {
      flex-direction: row;
      justify-content: flex-end;
    }
  }
`;
