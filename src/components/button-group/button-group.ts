import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { FormElement } from '../_internal/form-element.js';
import { isJoinTarget, joinStyles } from '../_internal/join.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { OverlayTrigger } from '../_internal/overlay-trigger.js';

export type ButtonGroupOrientation = 'horizontal' | 'vertical';

interface Joinable {
  joinable?: boolean;
  joinGrows?: boolean;
}

/**
 * Buttons and fields joined into one control. It takes `shadcn-button`,
 * `shadcn-toggle`, `shadcn-input`, `shadcn-input-group`,
 * `shadcn-native-select`, native buttons and fields, and a button wrapped in
 * the trigger of a dropdown menu, popover or tooltip. Put a button group inside
 * a button group to keep sets apart.
 *
 * Name the group with `aria-label` or `aria-labelledby`.
 *
 * @element shadcn-button-group
 *
 * @slot - The controls, `shadcn-button-group-text` and `shadcn-button-group-separator`.
 *
 * @csspart button-group - The row or column.
 *
 * @cssprop --button-group-gap - Space between the items.
 */
@customElement('shadcn-button-group')
export class ButtonGroup extends LitElement {
  static styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .button-group {
      display: flex;
      flex: 1 1 auto;
      align-items: stretch;
      gap: var(--button-group-gap, 0px);
      min-width: 0;
    }

    .vertical {
      flex-direction: column;
    }

    .nested {
      gap: var(--button-group-gap, var(--spacing-2));
    }

    .horizontal ::slotted([data-join-grow]) {
      flex: 1 1 auto;
      min-width: 0;
    }

    /*
     * Native controls, which the page has styled, so these have to win. Elements
     * of this library square their own box.
     */
    ::slotted(:is(a, button, input, select, textarea)[data-join~='start']) {
      border-start-start-radius: 0 !important;
      border-end-start-radius: 0 !important;
      border-inline-start-width: 0 !important;
    }

    ::slotted(:is(a, button, input, select, textarea)[data-join~='end']) {
      border-start-end-radius: 0 !important;
      border-end-end-radius: 0 !important;
    }

    ::slotted(:is(a, button, input, select, textarea)[data-join~='top']) {
      border-start-start-radius: 0 !important;
      border-start-end-radius: 0 !important;
      border-block-start-width: 0 !important;
    }

    ::slotted(:is(a, button, input, select, textarea)[data-join~='bottom']) {
      border-end-start-radius: 0 !important;
      border-end-end-radius: 0 !important;
    }
  `;

  /** Whether the items are in a row or a column. */
  @property({ type: String }) orientation: ButtonGroupOrientation = 'horizontal';

  @state() private nested = false;

  private joined = new Set<Element>();
  private readonly awaited = new WeakSet<Element>();
  private readonly observer = new MutationObserver(() => this.join());

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('.button-group') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer.observe(this, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
    this.join();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.observer.disconnect();
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has('orientation')) this.join();
  }

  /** Tells each item which of its sides touch a neighbour. */
  private join(): void {
    const items = [...this.children].filter(
      (child) => !child.hasAttribute('hidden') && !child.matches('template, script, style'),
    );
    this.nested = items.some((item) => item instanceof ButtonGroup);
    const vertical = this.orientation === 'vertical';
    const [before, after] = vertical ? ['top', 'bottom'] : ['start', 'end'];
    const joined = new Set<Element>();

    items.forEach((item, index) => {
      this.await(item);
      if (item instanceof ButtonGroupSeparator) item.groupOrientation = this.orientation;
      const target = this.nested ? undefined : this.joinableIn(item);
      if (!target) return;
      const sides = [index > 0 ? before : '', index < items.length - 1 ? after : ''].join(' ').trim();
      mirrorAttribute(target, 'data-join', sides);
      mirrorAttribute(target, 'data-join-grow', this.grows(target) ? '' : null);
      joined.add(target);
    });

    for (const element of this.joined) {
      if (joined.has(element)) continue;
      mirrorAttribute(element, 'data-join', null);
      mirrorAttribute(element, 'data-join-grow', null);
    }
    this.joined = joined;
  }

  /** The control in `element`: itself, or what a trigger or a `display: contents` wrapper holds. */
  private joinableIn(element: Element): Element | undefined {
    this.await(element);
    if ((element.constructor as Joinable).joinable || isJoinTarget(element)) return element;
    if (element instanceof FormElement) {
      if (element.shadowRoot?.querySelector('[data-join-target]')) return element;
      // The box of a select is an element of its own: its trigger.
      return [...element.children].find((child) => (this.await(child), (child.constructor as Joinable).joinable));
    }
    if (!(element instanceof OverlayTrigger) && getComputedStyle(element).display !== 'contents') return undefined;
    // Only the trigger of an overlay: what follows it is the content.
    const children = [...element.children];
    const next = children.find((child) => child instanceof OverlayTrigger) ?? children[0];
    return next && this.joinableIn(next);
  }

  private grows(element: Element): boolean {
    const box = element.shadowRoot?.querySelector('[data-join-target]') ?? element;
    return !!(element.constructor as Joinable).joinGrows || box.matches('input, textarea');
  }

  /** An element that has not rendered yet may turn out to hold the control. */
  private await(element: Element): void {
    if (!element.localName.includes('-') || this.awaited.has(element)) return;
    this.awaited.add(element);
    void customElements.whenDefined(element.localName).then(async () => {
      await (element as { updateComplete?: Promise<unknown> }).updateComplete;
      this.join();
    });
  }

  override render() {
    const nested = this.nested ? ' nested' : '';
    return html`<div part="button-group" class="button-group ${this.orientation}${nested}" role="group">
      <slot @slotchange=${this.join}></slot>
    </div>`;
  }
}

/**
 * Text, an icon or a label as one item of a button group.
 *
 * @element shadcn-button-group-text
 *
 * @slot - The text, label or icon.
 *
 * @csspart text - The bordered box.
 */
@customElement('shadcn-button-group-text')
export class ButtonGroupText extends LitElement {
  static joinable = true;

  static styles = [
    css`
      :host {
        display: inline-flex;
        vertical-align: middle;
      }

      :host([hidden]) {
        display: none;
      }

      .text {
        box-sizing: border-box;
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        gap: var(--spacing-2);
        padding-inline: var(--spacing-2-5);
        font-family: var(--font-sans);
        font-size: var(--font-size-sm);
        font-weight: var(--font-medium);
        line-height: 1.25rem;
        white-space: nowrap;
        color: var(--foreground);
        background-color: var(--muted);
        border: 1px solid var(--border);
        border-radius: var(--radius-lg);
      }

      ::slotted(svg) {
        width: 1rem;
        height: 1rem;
        flex-shrink: 0;
        pointer-events: none;
      }
    `,
    joinStyles,
  ];

  override render() {
    return html`<div part="text" class="text" data-join-target><slot></slot></div>`;
  }
}

/**
 * A line between two items of a button group. It runs across the group.
 *
 * @element shadcn-button-group-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-button-group-separator')
export class ButtonGroupSeparator extends LitElement {
  static styles = css`
    :host {
      display: flex;
    }

    :host([hidden]) {
      display: none;
    }

    :host([data-orientation='horizontal']) {
      flex-direction: column;
    }

    .separator {
      flex-shrink: 0;
      background-color: var(--input);
    }

    .vertical {
      width: 1px;
      margin-block: 1px;
    }

    .horizontal {
      height: 1px;
      margin-inline: 1px;
    }
  `;

  /** The direction of the line. Without it, the line runs across the group. */
  @property({ type: String }) orientation?: ButtonGroupOrientation;

  /** @internal Set by the group around it. */
  @property({ attribute: false }) groupOrientation: ButtonGroupOrientation = 'horizontal';

  private get direction(): ButtonGroupOrientation {
    return this.orientation ?? (this.groupOrientation === 'vertical' ? 'horizontal' : 'vertical');
  }

  protected override updated(): void {
    this.setAttribute('data-orientation', this.direction);
  }

  override render() {
    return html`<div
      part="separator"
      class="separator ${this.direction}"
      role="separator"
      aria-orientation=${this.direction}
    ></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-button-group': ButtonGroup;
    'shadcn-button-group-text': ButtonGroupText;
    'shadcn-button-group-separator': ButtonGroupSeparator;
  }
}
