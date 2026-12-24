import { css } from 'lit';
import { customElement } from 'lit/decorators.js';
import {
  legacyDescriptionStyles,
  legacyFooterStyles,
  legacyHeaderStyles,
  LegacyModalContent,
  legacyTitleStyles,
} from '../_internal/legacy-modal.js';
import { Dialog } from '../dialog/dialog-core.js';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../dialog/dialog-parts.js';

/**
 * Modal confirmation dialog requiring an explicit action or cancellation. A
 * press outside does not close it; Escape does.
 *
 * @element shadcn-alert-dialog
 * @slot - Alert dialog trigger and content.
 * @fires alert-dialog-open-change - Before a user action opens or closes it.
 * Cancelable. Detail `{ open, reason }`.
 * @fires open - Deprecated: use `alert-dialog-open-change`. Does not bubble.
 * @fires close - Deprecated: use `alert-dialog-open-change`. Does not bubble.
 */
@customElement('shadcn-alert-dialog')
export class AlertDialog extends Dialog {
  protected override readonly openChangeEvent = 'alert-dialog-open-change';
}

/** @element shadcn-alert-dialog-trigger @slot - Trigger control. */
@customElement('shadcn-alert-dialog-trigger') export class AlertDialogTrigger extends DialogTrigger {}

/**
 * Modal alert dialog surface. Backdrop interaction intentionally does not dismiss it.
 * @element shadcn-alert-dialog-content
 * @slot - Alert dialog content.
 * @csspart overlay - Modal backdrop.
 * @csspart content - Alert dialog panel.
 */
@customElement('shadcn-alert-dialog-content')
export class AlertDialogContent extends LegacyModalContent {
  static override styles = [
    LegacyModalContent.styles,
    css`
      .panel {
        flex-shrink: 0;
        width: min(32rem, calc(100% - 2rem));
        margin: auto;
        gap: var(--spacing-4);
        padding: var(--spacing-6);
        border-radius: var(--radius-lg);
      }

      @keyframes shadcn-alert-in {
        from {
          opacity: 0;
          transform: scale(0.95);
        }
      }

      @keyframes shadcn-alert-out {
        to {
          opacity: 0;
          transform: scale(0.95);
        }
      }

      dialog[data-state='open'] .panel {
        animation: shadcn-alert-in var(--transition-base);
      }

      dialog[data-state='closed'] .panel {
        animation: shadcn-alert-out var(--transition-base) forwards;
      }
    `,
  ];

  protected readonly titleElement = 'shadcn-alert-dialog-title';
  protected readonly descriptionElement = 'shadcn-alert-dialog-description';
  protected override readonly dialogRole = 'alertdialog';

  protected override get dismissOnOutsidePress() {
    return false;
  }
}

/** @element shadcn-alert-dialog-title @slot - Alert dialog heading. */
@customElement('shadcn-alert-dialog-title') export class AlertDialogTitle extends DialogTitle {
  static override styles = legacyTitleStyles;
}
/** @element shadcn-alert-dialog-description @slot - Consequence or supporting description. */
@customElement('shadcn-alert-dialog-description') export class AlertDialogDescription extends DialogDescription {
  static override styles = legacyDescriptionStyles;
}
/** @element shadcn-alert-dialog-header @slot - Title and description. */
@customElement('shadcn-alert-dialog-header') export class AlertDialogHeader extends DialogHeader {
  static override styles = legacyHeaderStyles;
}
/** @element shadcn-alert-dialog-footer @slot - Cancel and action controls. */
@customElement('shadcn-alert-dialog-footer') export class AlertDialogFooter extends DialogFooter {
  static override styles = legacyFooterStyles;
}
/** @element shadcn-alert-dialog-cancel @slot - Cancellation control. */
@customElement('shadcn-alert-dialog-cancel') export class AlertDialogCancel extends DialogClose {}
/** @element shadcn-alert-dialog-action @slot - Confirmation control. */
@customElement('shadcn-alert-dialog-action') export class AlertDialogAction extends DialogClose {}

declare global { interface HTMLElementTagNameMap {
  'shadcn-alert-dialog': AlertDialog; 'shadcn-alert-dialog-trigger': AlertDialogTrigger; 'shadcn-alert-dialog-content': AlertDialogContent; 'shadcn-alert-dialog-title': AlertDialogTitle; 'shadcn-alert-dialog-description': AlertDialogDescription; 'shadcn-alert-dialog-header': AlertDialogHeader; 'shadcn-alert-dialog-footer': AlertDialogFooter; 'shadcn-alert-dialog-cancel': AlertDialogCancel; 'shadcn-alert-dialog-action': AlertDialogAction;
} }
