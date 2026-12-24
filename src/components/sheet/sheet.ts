import { css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { Dialog } from '../dialog/dialog-core.js';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../dialog/dialog-parts.js';
import {
  legacyDescriptionStyles,
  legacyFooterStyles,
  legacyHeaderStyles,
  LegacyModalContent,
  legacyTitleStyles,
} from '../_internal/legacy-modal.js';
import { tokensMotion } from '../../styles/index.js';

export type SheetSide = 'top' | 'right' | 'bottom' | 'left';

/**
 * Holds the open state of a sheet.
 *
 * @element shadcn-sheet
 * @slot - Sheet trigger and content.
 * @fires sheet-open-change - Before a user action opens or closes it.
 * Cancelable. Detail `{ open, reason }`.
 * @fires open - Deprecated: use `sheet-open-change`. Does not bubble.
 * @fires close - Deprecated: use `sheet-open-change`. Does not bubble.
 */
@customElement('shadcn-sheet')
export class Sheet extends Dialog {
  protected override readonly openChangeEvent = 'sheet-open-change';
}

/** @element shadcn-sheet-trigger @slot - Trigger control. */
@customElement('shadcn-sheet-trigger') export class SheetTrigger extends DialogTrigger {}
/** @element shadcn-sheet-close @slot - Close control. */
@customElement('shadcn-sheet-close') export class SheetClose extends DialogClose {}

/**
 * Modal panel attached to an edge of the viewport.
 * @element shadcn-sheet-content
 * @slot - Sheet content.
 * @csspart overlay - Modal backdrop.
 * @csspart content - Sheet panel.
 * @cssprop --sheet-size - Panel width or height.
 */
@customElement('shadcn-sheet-content')
export class SheetContent extends LegacyModalContent {
  static override styles = [
    LegacyModalContent.styles,
    tokensMotion,
    css`
      /* Or focusing the panel while it is still off screen would scroll it into place. */
      dialog,
      dialog:modal {
        overflow: clip;
      }

      .panel {
        position: absolute;
        max-height: 100%;
        overflow-y: auto;
        gap: var(--spacing-4);
        padding: var(--spacing-6);
      }

      :host([side='right']) .panel { inset: 0 0 0 auto; width: min(var(--sheet-size, 24rem), 85vw); border-width: 0 0 0 1px; }
      :host([side='left']) .panel { inset: 0 auto 0 0; width: min(var(--sheet-size, 24rem), 85vw); border-width: 0 1px 0 0; }
      :host([side='top']) .panel { inset: 0 0 auto; min-height: var(--sheet-size, 16rem); border-width: 0 0 1px; }
      :host([side='bottom']) .panel { inset: auto 0 0; min-height: var(--sheet-size, 16rem); border-width: 1px 0 0; }

      @keyframes shadcn-sheet-out-right { to { transform: translateX(100%); } }
      @keyframes shadcn-sheet-out-left { to { transform: translateX(-100%); } }
      @keyframes shadcn-sheet-out-top { to { transform: translateY(-100%); } }
      @keyframes shadcn-sheet-out-bottom { to { transform: translateY(100%); } }

      :host([side='right']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-right var(--transition-base); }
      :host([side='left']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-left var(--transition-base); }
      :host([side='top']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-top var(--transition-base); }
      :host([side='bottom']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-bottom var(--transition-base); }
      :host([side='right']) dialog[data-state='closed'] .panel { animation: shadcn-sheet-out-right var(--transition-base) forwards; }
      :host([side='left']) dialog[data-state='closed'] .panel { animation: shadcn-sheet-out-left var(--transition-base) forwards; }
      :host([side='top']) dialog[data-state='closed'] .panel { animation: shadcn-sheet-out-top var(--transition-base) forwards; }
      :host([side='bottom']) dialog[data-state='closed'] .panel { animation: shadcn-sheet-out-bottom var(--transition-base) forwards; }
    `,
  ];
  /** Viewport edge from which the sheet appears. */
  @property({ type: String, reflect: true }) side: SheetSide = 'right';
  protected readonly titleElement = 'shadcn-sheet-title';
  protected readonly descriptionElement = 'shadcn-sheet-description';
}

/** @element shadcn-sheet-title @slot - Sheet heading. */
@customElement('shadcn-sheet-title') export class SheetTitle extends DialogTitle {
  static override styles = legacyTitleStyles;
}
/** @element shadcn-sheet-description @slot - Sheet description. */
@customElement('shadcn-sheet-description') export class SheetDescription extends DialogDescription {
  static override styles = legacyDescriptionStyles;
}
/** @element shadcn-sheet-header @slot - Sheet title and description. */
@customElement('shadcn-sheet-header') export class SheetHeader extends DialogHeader {
  static override styles = legacyHeaderStyles;
}
/** @element shadcn-sheet-footer @slot - Sheet actions. */
@customElement('shadcn-sheet-footer') export class SheetFooter extends DialogFooter {
  static override styles = legacyFooterStyles;
}

declare global { interface HTMLElementTagNameMap {
  'shadcn-sheet': Sheet; 'shadcn-sheet-trigger': SheetTrigger; 'shadcn-sheet-close': SheetClose; 'shadcn-sheet-content': SheetContent; 'shadcn-sheet-title': SheetTitle; 'shadcn-sheet-description': SheetDescription; 'shadcn-sheet-header': SheetHeader; 'shadcn-sheet-footer': SheetFooter;
} }
