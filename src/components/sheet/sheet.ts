import { css, html, nothing } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import '../button/button.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import { xIcon } from '../_internal/icons.js';
import { dimmedOverlayStyles, LabelledModalContent, modalStyles } from '../_internal/modal.js';
import { Dialog } from '../dialog/dialog-core.js';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../dialog/dialog-parts.js';

/** `inline-start` and `inline-end` follow the text direction. */
export type SheetSide = 'top' | 'right' | 'bottom' | 'left' | 'inline-start' | 'inline-end';

/**
 * Holds the open state of a sheet.
 *
 * @element shadcn-sheet
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} sheet-open-change - Before a
 * user action opens or closes it. Cancelable. Detail `{ open, reason }`.
 * @fires open - Deprecated: use `sheet-open-change`. Does not bubble.
 * @fires close - Deprecated: use `sheet-open-change`. Does not bubble.
 */
@customElement('shadcn-sheet')
export class Sheet extends Dialog {
  protected override readonly openChangeEvent = 'sheet-open-change';
}

/**
 * Opens its sheet.
 *
 * @element shadcn-sheet-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-sheet-trigger')
export class SheetTrigger extends DialogTrigger {}

/**
 * Closes its sheet.
 *
 * @element shadcn-sheet-close
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-sheet-close')
export class SheetClose extends DialogClose {}

/**
 * The modal panel along one edge of the viewport, with a close button in its
 * corner. Content taller than the viewport scrolls inside it. The header and
 * footer have padding; the panel has none, so give your own content some.
 *
 * @element shadcn-sheet-content
 *
 * @slot - Header, content and footer. Only the header and footer have padding.
 *
 * @csspart overlay - The dimmed layer behind the panel.
 * @csspart content - The panel.
 * @csspart close - The close button in the corner.
 *
 * @cssprop --sheet-size - Width of a panel at the side, 75% and at most 24rem by
 * default; least height of one at the top or bottom.
 */
@customElement('shadcn-sheet-content')
export class SheetContent extends LabelledModalContent {
  static override styles = [
    modalStyles,
    dimmedOverlayStyles,
    css`
      /* Or focusing the panel while it is still off to the side would scroll it into place. */
      dialog,
      dialog:modal {
        overflow: clip;
      }

      .panel {
        position: absolute;
        display: flex;
        flex-direction: column;
        gap: var(--spacing-4);
        max-width: 100%;
        max-height: 100%;
        overflow-y: auto;
        background: var(--popover);
        background-clip: padding-box;
        color: var(--popover-foreground);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
        box-shadow: var(--shadow-lg);
      }

      ::slotted(*) {
        flex-shrink: 0;
      }

      :host(:is([side='left'], [side='right'], [side='inline-start'], [side='inline-end'])) .panel {
        top: 0;
        bottom: 0;
        width: var(--sheet-size, 75%);
      }

      @media (min-width: 640px) {
        :host(:is([side='left'], [side='right'], [side='inline-start'], [side='inline-end'])) .panel {
          max-width: var(--sheet-size, 24rem);
        }
      }

      :host([side='right']) .panel {
        right: 0;
        border-left: 1px solid var(--border);
        --_from-x: 2.5rem;
      }

      :host([side='left']) .panel {
        left: 0;
        border-right: 1px solid var(--border);
        --_from-x: -2.5rem;
      }

      :host([side='inline-start']) .panel {
        inset-inline-start: 0;
        border-inline-end: 1px solid var(--border);
        --_from-x: -2.5rem;
      }

      :host([side='inline-start']) .panel:dir(rtl) {
        --_from-x: 2.5rem;
      }

      :host([side='inline-end']) .panel {
        inset-inline-end: 0;
        border-inline-start: 1px solid var(--border);
        --_from-x: 2.5rem;
      }

      :host([side='inline-end']) .panel:dir(rtl) {
        --_from-x: -2.5rem;
      }

      :host(:is([side='top'], [side='bottom'])) .panel {
        left: 0;
        right: 0;
        min-height: var(--sheet-size, auto);
      }

      :host([side='top']) .panel {
        top: 0;
        border-bottom: 1px solid var(--border);
        --_from-y: -2.5rem;
      }

      :host([side='bottom']) .panel {
        bottom: 0;
        border-top: 1px solid var(--border);
        --_from-y: 2.5rem;
      }

      .close {
        position: absolute;
        inset-block-start: 0.75rem;
        inset-inline-end: 0.75rem;
      }

      .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }

      @keyframes shadcn-sheet-in {
        from {
          opacity: 0;
          transform: translate(var(--_from-x, 0), var(--_from-y, 0));
        }
      }

      @keyframes shadcn-sheet-out {
        to {
          opacity: 0;
          transform: translate(var(--_from-x, 0), var(--_from-y, 0));
        }
      }

      dialog[data-state='open'] .panel {
        animation: shadcn-sheet-in 200ms ease-in-out;
      }

      dialog[data-state='closed'] .panel {
        animation: shadcn-sheet-out 200ms ease-in-out forwards;
      }

      dialog[data-state] .overlay {
        animation-duration: 150ms;
      }
    `,
  ];

  /** The edge it comes from. */
  @property({ type: String, reflect: true }) side: SheetSide = 'right';

  /** Whether there is a close button in the corner. Turn it off with `show-close-button="false"`. */
  @property({ attribute: 'show-close-button', converter: onByDefault }) showCloseButton = true;

  /** What the close button is called. */
  @property({ type: String, attribute: 'close-label' }) closeLabel = 'Close';

  protected readonly titleElement = 'shadcn-sheet-title';
  protected readonly descriptionElement = 'shadcn-sheet-description';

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
 * The heading of a sheet. It names the sheet.
 *
 * @element shadcn-sheet-title
 *
 * @slot - Heading text.
 */
@customElement('shadcn-sheet-title')
export class SheetTitle extends DialogTitle {
  static override styles = css`
    ${DialogTitle.styles}

    :host {
      color: var(--foreground);
      line-height: 1.5rem;
    }
  `;
}

/**
 * Supporting text. It describes the sheet.
 *
 * @element shadcn-sheet-description
 *
 * @slot - Description text.
 */
@customElement('shadcn-sheet-description')
export class SheetDescription extends DialogDescription {}

/**
 * Groups the title and the description at the top.
 *
 * @element shadcn-sheet-header
 *
 * @slot - Title and description.
 */
@customElement('shadcn-sheet-header')
export class SheetHeader extends DialogHeader {
  static override styles = css`
    :host {
      display: block;
    }

    :host([hidden]) {
      display: none;
    }

    .header {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-0-5);
      padding: var(--spacing-4);
    }
  `;

  override render() {
    return html`<div class="header"><slot></slot></div>`;
  }
}

/**
 * The actions, at the bottom of the panel.
 *
 * @element shadcn-sheet-footer
 *
 * @slot - Actions.
 *
 * @csspart close - The close button shown by `show-close-button`.
 */
@customElement('shadcn-sheet-footer')
export class SheetFooter extends DialogFooter {
  /* It takes the room that is left and keeps its content at the end of it. */
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 0 auto;
      justify-content: flex-end;
    }

    :host([hidden]) {
      display: none;
    }

    .band {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      padding: var(--spacing-4);
    }
  `;
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-sheet': Sheet;
    'shadcn-sheet-trigger': SheetTrigger;
    'shadcn-sheet-close': SheetClose;
    'shadcn-sheet-content': SheetContent;
    'shadcn-sheet-title': SheetTitle;
    'shadcn-sheet-description': SheetDescription;
    'shadcn-sheet-header': SheetHeader;
    'shadcn-sheet-footer': SheetFooter;
  }
}
