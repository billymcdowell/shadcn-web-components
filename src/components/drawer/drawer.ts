import { css } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { Dialog } from '../dialog/dialog-core.js';
import { DialogClose, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '../dialog/dialog-parts.js';
import { onByDefault } from '../_internal/boolean-converter.js';
import {
  legacyDescriptionStyles,
  legacyFooterStyles,
  legacyHeaderStyles,
  LegacyModalContent,
  legacyTitleStyles,
} from '../_internal/legacy-modal.js';
import { tokensMotion } from '../../styles/index.js';

export type DrawerDirection = 'top' | 'right' | 'bottom' | 'left';

/**
 * Modal drawer rooted at a viewport edge.
 * @element shadcn-drawer
 * @slot - Drawer trigger and content.
 * @fires drawer-open-change - Before a user action opens or closes it.
 * Cancelable. Detail `{ open, reason }`.
 * @fires open - Deprecated: use `drawer-open-change`. Does not bubble.
 * @fires close - Deprecated: use `drawer-open-change`. Does not bubble.
 */
@customElement('shadcn-drawer')
export class Drawer extends Dialog {
  protected override readonly openChangeEvent = 'drawer-open-change';

  /** Whether Escape and a press outside may close the drawer. Turn it off with `dismissible="false"`. */
  @property({ reflect: true, converter: onByDefault }) dismissible = true;
}

/** @element shadcn-drawer-trigger @slot - Trigger control. */
@customElement('shadcn-drawer-trigger') export class DrawerTrigger extends DialogTrigger {}
/** @element shadcn-drawer-close @slot - Close control. */
@customElement('shadcn-drawer-close') export class DrawerClose extends DialogClose {}

/**
 * Modal drawer surface.
 * @element shadcn-drawer-content
 * @slot - Drawer content.
 * @csspart overlay - Modal backdrop.
 * @csspart content - Drawer panel.
 * @cssprop --drawer-size - Drawer width or maximum height.
 */
@customElement('shadcn-drawer-content')
export class DrawerContent extends LegacyModalContent {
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
        overflow-y: auto;
        gap: var(--spacing-4);
        padding: var(--spacing-4);
      }

      :host([direction='bottom']) .panel { inset: auto 0 0; max-height: var(--drawer-size, 85vh); border-radius: var(--radius-xl) var(--radius-xl) 0 0; border-width: 1px 0 0; }
      :host([direction='top']) .panel { inset: 0 0 auto; max-height: var(--drawer-size, 85vh); border-radius: 0 0 var(--radius-xl) var(--radius-xl); border-width: 0 0 1px; }
      :host([direction='left']) .panel { inset: 0 auto 0 0; width: min(var(--drawer-size, 24rem), 85vw); border-radius: 0 var(--radius-xl) var(--radius-xl) 0; border-width: 0 1px 0 0; }
      :host([direction='right']) .panel { inset: 0 0 0 auto; width: min(var(--drawer-size, 24rem), 85vw); border-radius: var(--radius-xl) 0 0 var(--radius-xl); border-width: 0 0 0 1px; }
      :host([direction='bottom']) .panel::before, :host([direction='top']) .panel::before { content: ''; align-self: center; width: 3rem; height: .25rem; border-radius: var(--radius-full); background: var(--muted); }

      @keyframes shadcn-drawer-out-right { to { transform: translateX(100%); } }
      @keyframes shadcn-drawer-out-left { to { transform: translateX(-100%); } }
      @keyframes shadcn-drawer-out-top { to { transform: translateY(-100%); } }
      @keyframes shadcn-drawer-out-bottom { to { transform: translateY(100%); } }

      :host([direction='right']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-right var(--transition-base); }
      :host([direction='left']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-left var(--transition-base); }
      :host([direction='top']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-top var(--transition-base); }
      :host([direction='bottom']) dialog[data-state='open'] .panel { animation: shadcn-slide-in-from-bottom var(--transition-base); }
      :host([direction='right']) dialog[data-state='closed'] .panel { animation: shadcn-drawer-out-right var(--transition-base) forwards; }
      :host([direction='left']) dialog[data-state='closed'] .panel { animation: shadcn-drawer-out-left var(--transition-base) forwards; }
      :host([direction='top']) dialog[data-state='closed'] .panel { animation: shadcn-drawer-out-top var(--transition-base) forwards; }
      :host([direction='bottom']) dialog[data-state='closed'] .panel { animation: shadcn-drawer-out-bottom var(--transition-base) forwards; }
    `,
  ];
  /** Viewport edge from which the drawer appears. */
  @property({ type: String, reflect: true }) direction: DrawerDirection = 'bottom';
  /** Whether Escape and a press outside may close the drawer. Turn it off with `dismissible="false"`. */
  @property({ converter: onByDefault }) dismissible = true;
  protected readonly titleElement = 'shadcn-drawer-title';
  protected readonly descriptionElement = 'shadcn-drawer-description';

  private get canDismiss() {
    return this.dismissible && (this.root as Drawer | undefined)?.dismissible !== false;
  }

  protected override get dismissOnOutsidePress() {
    return this.canDismiss && super.dismissOnOutsidePress;
  }

  protected override get dismissOnEscape() {
    return this.canDismiss;
  }
}

/** @element shadcn-drawer-title @slot - Drawer heading. */
@customElement('shadcn-drawer-title') export class DrawerTitle extends DialogTitle {
  static override styles = legacyTitleStyles;
}
/** @element shadcn-drawer-description @slot - Drawer description. */
@customElement('shadcn-drawer-description') export class DrawerDescription extends DialogDescription {
  static override styles = legacyDescriptionStyles;
}
/** @element shadcn-drawer-header @slot - Drawer title and description. */
@customElement('shadcn-drawer-header') export class DrawerHeader extends DialogHeader {
  static override styles = legacyHeaderStyles;
}
/** @element shadcn-drawer-footer @slot - Drawer actions. */
@customElement('shadcn-drawer-footer') export class DrawerFooter extends DialogFooter {
  static override styles = legacyFooterStyles;
}

declare global { interface HTMLElementTagNameMap {
  'shadcn-drawer': Drawer; 'shadcn-drawer-trigger': DrawerTrigger; 'shadcn-drawer-close': DrawerClose; 'shadcn-drawer-content': DrawerContent; 'shadcn-drawer-title': DrawerTitle; 'shadcn-drawer-description': DrawerDescription; 'shadcn-drawer-header': DrawerHeader; 'shadcn-drawer-footer': DrawerFooter;
} }
