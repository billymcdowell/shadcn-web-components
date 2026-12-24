import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, LitElement, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import { FloatingContent } from '../_internal/floating-content.js';
import { floatingStyles } from '../_internal/floating.js';
import { NamingController } from '../_internal/naming.js';
import { OverlayRoot, type OpenChangeDetail, type OpenChangeReason } from '../_internal/overlay-root.js';
import { TriggerController, triggerStyles } from '../_internal/trigger.js';

export type { OpenChangeDetail, OpenChangeReason };

/**
 * The shape of the popover context value.
 * Contains the open state and methods to control it, as a user action would.
 */
export interface PopoverContextValue {
  open: boolean;
  openPopover: () => void;
  close: () => void;
  toggle: () => void;
  /** The element that holds the state, for the popover's own parts. */
  root?: OverlayRoot;
}

/**
 * The popover context key.
 * Used to provide and consume popover state across the component tree.
 */
export const popoverContext = createContext<PopoverContextValue>('shadcn-popover');

/**
 * Holds the open state of a popover. It has no box of its own.
 *
 * Setting `open` from a script fires nothing. A user action fires
 * `popover-open-change` first, on this element; `preventDefault()` keeps the
 * popover as it is. The event bubbles, so check `event.target` when popovers are
 * nested.
 *
 * @element shadcn-popover
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} popover-open-change - Before a user
 * action opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-press`, `close-press`, `escape-key`, `outside-press` or
 * `focus-out`.
 * @fires close - Deprecated: use `popover-open-change`. Does not bubble.
 */
@customElement('shadcn-popover')
export class Popover extends OverlayRoot {
  protected readonly openChangeEvent: string = 'popover-open-change';

  private readonly provider = new ContextProvider(this, { context: popoverContext, initialValue: this.contextValue() });

  private contextValue(): PopoverContextValue {
    return {
      open: this.open,
      openPopover: () => void this.requestOpenChange(true, 'trigger-press'),
      close: () => void this.requestOpenChange(false, 'close-press'),
      toggle: () => void this.requestOpenChange(!this.open, 'trigger-press'),
      root: this,
    };
  }

  protected override openChangedByUser(open: boolean): void {
    if (!open) this.dispatchEvent(new CustomEvent('close'));
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // A new value each time, so the parts render again.
    this.provider.setValue(this.contextValue());
  }

  override render() {
    return html`<slot></slot>`;
  }
}

let contentIds = 0;

/**
 * Opens and closes its popover. Wrap your own control, such as a
 * `shadcn-button`, or put text in it and it becomes the button itself.
 *
 * @element shadcn-popover-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-popover-trigger')
export class PopoverTrigger extends LitElement {
  static override styles = triggerStyles;

  /** Disables a trigger that holds only text. A control is disabled itself. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  private readonly context = new ContextConsumer(this, {
    context: popoverContext,
    subscribe: true,
    callback: (value) => value.root?.addTrigger(this),
  });

  private readonly trigger = new TriggerController(this, {
    press: () => {
      const root = this.context.value?.root;
      root?.pressTrigger(this, !root.open);
    },
    aria: () => {
      const root = this.context.value?.root;
      const content = root?.contentElement;
      if (content && !content.id) content.id = `shadcn-popover-content-${(contentIds += 1)}`;
      return {
        'aria-haspopup': 'dialog',
        'aria-expanded': String(root?.open === true),
        'aria-controls': root?.open && content ? content.id : null,
      };
    },
  });

  /** The control the trigger wraps, or the trigger itself. */
  get control(): HTMLElement {
    return this.trigger.control;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.context.value?.root?.addTrigger(this);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.context.value?.root?.removeTrigger(this);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.context.value?.open ? 'open' : 'closed';
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The floating panel, anchored to the trigger. It is in the browser's top layer,
 * so no ancestor clips it. It has `role="dialog"`, is named by
 * `shadcn-popover-title` (without one, by the trigger) and described by
 * `shadcn-popover-description`; an `aria-label` on this element wins.
 *
 * Focus moves in when it opens. It is not modal: Tab can leave it, and leaving
 * closes it.
 *
 * @element shadcn-popover-content
 *
 * @slot - Popover content.
 *
 * @csspart content - The panel. Style this, not the element.
 *
 * @cssprop --available-width - Set on the panel: room to the viewport's edge.
 * @cssprop --available-height - Set on the panel: room to the viewport's edge.
 * @cssprop --anchor-width - Set on the panel: width of the trigger.
 * @cssprop --anchor-height - Set on the panel: height of the trigger.
 * @cssprop --transform-origin - Set on the panel: the point nearest the trigger.
 */
@customElement('shadcn-popover-content')
export class PopoverContent extends FloatingContent {
  static override styles = [
    floatingStyles,
    css`
      :host {
        display: contents;
      }

      :host([hidden]) {
        display: none;
      }

      .surface {
        width: 18rem;
        max-width: var(--available-width);
        max-height: var(--available-height);
        overflow: auto;
        padding: var(--spacing-2-5);
        border-radius: var(--radius-lg);
        background: var(--popover);
        color: var(--popover-foreground);
        font-size: var(--font-size-sm);
        line-height: 1.25rem;
        box-shadow:
          0 0 0 1px color-mix(in oklab, var(--foreground) 10%, transparent),
          var(--shadow-md);
      }

      /* Content taller than the room scrolls instead of being squashed. */
      ::slotted(*) {
        flex-shrink: 0;
      }

      /* A \`display\` without this would show it while closed. */
      .surface:popover-open {
        display: flex;
        flex-direction: column;
        gap: var(--spacing-2-5);
      }
    `,
  ];

  protected override readonly surfaceRole = 'dialog';

  private readonly context = new ContextConsumer(this, { context: popoverContext, subscribe: true });

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.surface,
      labelledBy: () => {
        const trigger = this.context.value?.root?.triggers[0] as PopoverTrigger | undefined;
        return [this.ownPart('shadcn-popover-title') ?? trigger?.control];
      },
      describedBy: () => [this.ownPart('shadcn-popover-description')],
    });
  }

  protected get root(): OverlayRoot | undefined {
    return this.context.value?.root;
  }

  protected override get takesFocus(): boolean {
    return true;
  }

  protected override get dismissOnFocusOut(): boolean {
    return true;
  }

  private ownPart(tag: string): Element | undefined {
    return [...this.querySelectorAll(tag)].find((element) => element.parentElement?.closest(this.localName) === this);
  }
}

/**
 * Groups the title and the description.
 *
 * @element shadcn-popover-header
 *
 * @slot - Title and description.
 */
@customElement('shadcn-popover-header')
export class PopoverHeader extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-0-5);
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * The heading of a popover. It names the popover.
 *
 * @element shadcn-popover-title
 *
 * @slot - Heading text.
 */
@customElement('shadcn-popover-title')
export class PopoverTitle extends LitElement {
  static override styles = css`
    :host {
      display: block;
      font-weight: var(--font-medium);
    }

    h2 {
      margin: 0;
      font: inherit;
    }
  `;

  override render() {
    return html`<h2><slot></slot></h2>`;
  }
}

/**
 * Supporting text. It describes the popover.
 *
 * @element shadcn-popover-description
 *
 * @slot - Description text.
 */
@customElement('shadcn-popover-description')
export class PopoverDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      color: var(--muted-foreground);
    }
  `;

  override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-popover': Popover;
    'shadcn-popover-trigger': PopoverTrigger;
    'shadcn-popover-content': PopoverContent;
    'shadcn-popover-header': PopoverHeader;
    'shadcn-popover-title': PopoverTitle;
    'shadcn-popover-description': PopoverDescription;
  }
}
