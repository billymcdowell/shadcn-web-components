import { ContextConsumer, ContextProvider, createContext } from '@lit/context';
import { css, html, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { floatingStyles, type Align, type Side } from '../_internal/floating.js';
import { HoverContent, HoverRoot, hoverStyles, HoverTrigger } from '../_internal/hover-overlay.js';
import type { OpenChangeDetail, OpenChangeReason } from '../_internal/overlay-root.js';

export type { OpenChangeDetail, OpenChangeReason };
export type HoverCardSide = Side;
export type HoverCardAlign = Align;

const hoverCardContext = createContext<{ root: HoverCard }>('shadcn-hover-card');

/**
 * A preview of what a link leads to, shown when the pointer rests on the trigger
 * or keyboard focus reaches it. It has no box of its own.
 *
 * Setting `open` from a script fires nothing. A user action fires
 * `hover-card-open-change` first, on this element; `preventDefault()` keeps it
 * as it is.
 *
 * @element shadcn-hover-card
 *
 * @slot - The trigger, then the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} hover-card-open-change - Before a user
 * action opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-hover`, `trigger-focus`, `escape-key`, `outside-press` or
 * `focus-out`.
 */
@customElement('shadcn-hover-card')
export class HoverCard extends HoverRoot {
  protected readonly openChangeEvent: string = 'hover-card-open-change';

  /** How long the pointer rests on the trigger before it opens, in milliseconds. */
  @property({ type: Number, attribute: 'open-delay' }) openDelay = 300;

  /** How long after the pointer left it closes, in milliseconds. */
  @property({ type: Number, attribute: 'close-delay' }) closeDelay = 200;

  private readonly context = new ContextProvider(this, { context: hoverCardContext, initialValue: { root: this } });

  protected get openWait(): number {
    return this.openDelay;
  }

  protected get closeWait(): number {
    return this.closeDelay;
  }

  /** Focus that was in the card goes to its trigger. */
  override focusTargets(before: Element | null): (Element | null | undefined)[] {
    return [this.triggers[0]?.control, before];
  }

  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    // A new value each time, so the parts render again.
    this.context.setValue({ root: this });
  }

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * Shows its card on hover and keyboard focus. Wrap your own control, usually a
 * link. Pressing it does what the control does.
 *
 * @element shadcn-hover-card-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-hover-card-trigger')
export class HoverCardTrigger extends HoverTrigger {
  static override styles: CSSResultGroup = [
    HoverTrigger.styles,
    css`
      /* A link in a sentence still wraps with it. */
      :host {
        display: inline;
      }
    `,
  ];

  private readonly consumer = new ContextConsumer(this, { context: hoverCardContext, subscribe: true });

  protected get root(): HoverCard | undefined {
    return this.consumer.value?.root;
  }

  /**
   * Whether the card is open.
   *
   * @deprecated Read `open` on the `shadcn-hover-card`.
   */
  get open(): boolean {
    return this.root?.open === true;
  }
}

/**
 * The card. It is in the browser's top layer, so no ancestor clips it. It does
 * not take focus when it opens; Tab goes into it from the trigger, so write it
 * after the trigger. Escape closes it and puts focus back on the trigger.
 *
 * @element shadcn-hover-card-content
 *
 * @slot - Preview content.
 *
 * @csspart content - The card. Style this, not the element.
 *
 * @cssprop --hover-card-width - Width of the card, 16rem by default.
 * @cssprop --available-width - Set on the card: room to the viewport's edge.
 * @cssprop --available-height - Set on the card: room to the viewport's edge.
 * @cssprop --transform-origin - Set on the card: the point nearest the trigger.
 */
@customElement('shadcn-hover-card-content')
export class HoverCardContent extends HoverContent {
  static override styles = [
    floatingStyles,
    hoverStyles,
    css`
      .surface {
        width: var(--hover-card-width, 16rem);
        max-width: var(--available-width);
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

      .surface:popover-open {
        display: block;
      }
    `,
  ];

  private readonly consumer = new ContextConsumer(this, { context: hoverCardContext, subscribe: true });

  constructor() {
    super();
    this.alignOffset = 4;
  }

  protected get root(): HoverCard | undefined {
    return this.consumer.value?.root;
  }

  protected override get returnsFocus(): boolean {
    return true;
  }

  /**
   * Whether the card is open.
   *
   * @deprecated Set `open` on the `shadcn-hover-card`.
   */
  get open(): boolean {
    return this.root?.open === true;
  }

  set open(value: boolean) {
    const { root } = this;
    if (root) root.open = value;
  }

  protected override renderSurface() {
    return html`<slot></slot><span class="bridge" aria-hidden="true"></span>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-hover-card': HoverCard;
    'shadcn-hover-card-trigger': HoverCardTrigger;
    'shadcn-hover-card-content': HoverCardContent;
  }
}
