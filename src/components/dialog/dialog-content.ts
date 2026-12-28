import { css, html, LitElement, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../button/button.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { xIcon } from '../_internal/icons.js';
import { ModalContent, modalStyles } from '../_internal/modal.js';

/**
 * The modal panel. It is a native `dialog` in the browser's top layer, named by
 * `shadcn-dialog-title` and described by `shadcn-dialog-description`; an
 * `aria-label` on this element wins over the title.
 *
 * When it opens, focus goes to the element with `autofocus`, else the first one
 * Tab would stop on, else the panel. When it closes, focus returns to the
 * trigger.
 *
 * @element shadcn-dialog-content
 *
 * @slot - Dialog content.
 *
 * @csspart overlay - The dimmed layer behind the panel. A nested dialog has none.
 * @csspart content - The panel.
 * @csspart close - The close button in the corner.
 */
@customElement('shadcn-dialog-content')
export class DialogContent extends ModalContent {
  static override styles = [
    modalStyles,
    css`
      dialog {
        padding-block: var(--spacing-4);
      }

      .overlay {
        background: rgb(0 0 0 / 0.1);
        -webkit-backdrop-filter: blur(4px);
        backdrop-filter: blur(4px);
      }

      .panel {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        flex-shrink: 0;
        gap: var(--spacing-4);
        width: 100%;
        max-width: calc(100% - 2rem);
        margin: auto;
        padding: var(--spacing-4);
        border-radius: var(--radius-xl);
        background: var(--popover);
        color: var(--popover-foreground);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
        box-shadow: 0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent);
      }

      @media (min-width: 640px) {
        .panel {
          max-width: 24rem;
        }
      }

      .close {
        position: absolute;
        inset-block-start: var(--spacing-2);
        inset-inline-end: var(--spacing-2);
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      @keyframes shadcn-modal-zoom-in {
        from {
          opacity: 0;
          transform: scale(0.95);
        }
      }

      @keyframes shadcn-modal-zoom-out {
        to {
          opacity: 0;
          transform: scale(0.95);
        }
      }

      dialog[data-state='open'] .panel {
        animation: shadcn-modal-zoom-in 100ms ease;
      }

      dialog[data-state='closed'] .panel {
        animation: shadcn-modal-zoom-out 100ms ease forwards;
      }
    `,
  ];

  protected readonly titleElement = 'shadcn-dialog-title';
  protected readonly descriptionElement = 'shadcn-dialog-description';

  /** Whether there is a close button in the corner. Turn it off with `show-close-button="false"`. */
  @property({ attribute: 'show-close-button', converter: onByDefault }) showCloseButton = true;

  /** What the close button is called. */
  @property({ type: String, attribute: 'close-label' }) closeLabel = 'Close';

  protected override renderPanel() {
    return html`<slot></slot>${this.showCloseButton
        ? html`<shadcn-button
            class="close"
            part="close"
            variant="ghost"
            size="icon-sm"
            @click=${() => this.root?.requestOpenChange(false, 'close-press')}
            >${xIcon()}<span class="sr-only">${this.closeLabel}</span></shadcn-button
          >`
        : nothing}`;
  }
}

/**
 * Deprecated: `shadcn-dialog-content` draws its own overlay and is already in
 * the top layer. This passes its content through, so old markup keeps working.
 *
 * @element shadcn-dialog-portal
 *
 * @deprecated Remove it and keep its content.
 * @slot - Dialog content.
 */
@customElement('shadcn-dialog-portal')
export class DialogPortal extends LitElement {
  static override styles = css`
    :host {
      display: contents;
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * Deprecated: `shadcn-dialog-content` draws its own overlay, styled with
 * `::part(overlay)`. This draws nothing.
 *
 * @element shadcn-dialog-overlay
 *
 * @deprecated Remove it.
 * @slot - Passed through.
 */
@customElement('shadcn-dialog-overlay')
export class DialogOverlay extends LitElement {
  static override styles = css`
    :host {
      display: contents;
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-dialog-content': DialogContent;
    'shadcn-dialog-portal': DialogPortal;
    'shadcn-dialog-overlay': DialogOverlay;
  }
}
