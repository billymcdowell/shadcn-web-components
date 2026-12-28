import { css, html, LitElement, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { customElement, defineElements } from '../_internal/define.js';
import { DisclosurePanel, panelStyles } from '../_internal/disclosure.js';
import { closestOfType, flatDescendants, flatParent } from '../_internal/focus.js';
import { chevronRightIcon } from '../_internal/icons.js';
import { mirrorAttribute, NamingController } from '../_internal/naming.js';
import { shimmer } from '../../styles/shimmer.js';

export type TraceStatus = 'running' | 'error' | 'pending';

export interface TraceCollapsibleOpenChangeDetail {
  open: boolean;
  reason: 'trigger-press' | 'find-in-page';
}

let contentIds = 0;

const ring = css`color-mix(in oklab, var(--ring) 50%, transparent)`;

/**
 * A list of lines: the steps an agent takes, the sources it read, the tasks of a
 * plan. Each child is one item of the list, whether it is a `shadcn-trace-line`,
 * a `shadcn-trace-collapsible`, or a link, dialog or sheet around a line.
 *
 * Lines can be added while an answer streams in. Nothing already there moves or
 * animates.
 *
 * `aria-label` or `aria-labelledby` set on the element names the list.
 *
 * @element shadcn-trace
 *
 * @slot - Lines, collapsible lines, and links or triggers around lines.
 *
 * @csspart trace - The list.
 */
@customElement('shadcn-trace')
export class Trace extends LitElement {
  /*
   * Each child gets a slot of its own inside a list item, so that a link or a
   * dialog trigger keeps its own role and no attribute is put on it.
   */
  static override shadowRootOptions: ShadowRootInit = { ...LitElement.shadowRootOptions, slotAssignment: 'manual' };

  static override styles = css`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .list {
      display: flex;
      flex-direction: column;
      gap: var(--spacing-2);
      min-width: 0;
    }

    .item {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
    }

    .item[hidden] {
      display: none;
    }

    ::slotted(*) {
      min-width: 0;
      max-width: 100%;
    }

    /* A link or a button around a line is that line, not underlined text. */
    ::slotted(a),
    ::slotted(button) {
      display: flex;
      width: fit-content;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      text-decoration: none !important;
      cursor: pointer;
      outline: none;
    }

    ::slotted(a:focus-visible),
    ::slotted(button:focus-visible) {
      outline: 3px solid ${ring} !important;
    }
  `;

  private rows: Node[] = [];

  private readonly observer = new MutationObserver((records) => {
    // Only the children and what hides them: text streaming deeper down is not ours.
    const ours = records.some(({ type, target }) =>
      type === 'childList' ? target === this : target.parentNode === this,
    );
    if (ours) this.requestUpdate();
  });

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('[role="list"]') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.observer.observe(this, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer.disconnect();
    super.disconnectedCallback();
  }

  private findRows(): Node[] {
    return [...this.childNodes].filter((node) =>
      node instanceof Element ? !node.matches('script, style, template') : node instanceof Text && node.data.trim(),
    );
  }

  override render() {
    this.rows = this.findRows();
    return html`<div part="trace" class="list" role="list">
      ${repeat(
        this.rows,
        (node) => node,
        (node) =>
          html`<div class="item" role="listitem" ?hidden=${node instanceof HTMLElement && node.hidden}>
            <slot></slot>
          </div>`,
      )}
    </div>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const slots = this.renderRoot.querySelectorAll('slot');
    this.rows.forEach((node, index) => slots[index].assign(node as Element | Text));
  }
}

/**
 * One line: an icon, a title and, if you want, a description and an icon at the
 * end. On its own it is plain text. To make it do something, wrap it in a link,
 * a `shadcn-trace-collapsible-trigger`, or the trigger of a dialog, sheet,
 * drawer or popover.
 *
 * Status is shown with colour and motion, so say it in the title too: "Running
 * pnpm build", "Failed to run pnpm lint".
 *
 * @element shadcn-trace-line
 *
 * @slot - `shadcn-trace-icon`, `shadcn-trace-title` and `shadcn-trace-description`.
 *
 * @csspart line - The row.
 */
@customElement('shadcn-trace-line')
export class TraceLine extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      width: fit-content;
      min-width: 0;
      max-width: 100%;
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      text-align: start;
      color: var(--_trace-line-color, var(--muted-foreground));
    }

    :host([hidden]) {
      display: none;
    }

    /*
     * Set when the pointer comes over a line that is inside a link or a button.
     * No line has a transition before that, so none fades in as it arrives.
     */
    :host([data-action]) {
      transition: color var(--transition-fast);
    }

    :host([data-action]:hover) {
      color: var(--foreground);
    }

    :host([status='error']),
    :host([status='error'][data-action]:hover) {
      color: var(--destructive);
    }

    /* The words stay readable; only the icon fades. */
    :host([status='pending']) {
      --_trace-icon-opacity: 0.5;
    }

    .line {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      min-width: 0;
      max-width: 100%;
    }

    @media (prefers-reduced-motion: reduce) {
      :host([data-action]) {
        transition: none;
      }
    }
  `;

  /** `running`, `error` or `pending`. Without it the work is done. */
  @property({ type: String, reflect: true }) status?: TraceStatus | null;

  constructor() {
    super();
    this.addEventListener('pointerenter', () => this.toggleAttribute('data-action', this.isWrappedInControl()));
  }

  private isWrappedInControl(): boolean {
    for (let node = flatParent(this); node; node = flatParent(node)) {
      if (node instanceof Trace || node instanceof TraceCollapsibleContent) return false;
      if (node instanceof Element && node.matches('a[href], button, summary, [role="button"], [role="link"]')) {
        return true;
      }
    }
    return false;
  }

  /** @internal Tells the parts what they are part of. */
  updateParts(): void {
    let titled = false;
    for (const part of this.querySelectorAll('*')) {
      if (closestOfType(part, TraceLine) !== this) continue;
      if (part instanceof TraceTitle) {
        titled = true;
        part.running = this.status === 'running';
      } else if (part instanceof TraceIcon) {
        part.toggleAttribute('data-trailing', titled);
      }
    }
    closestOfType(this, TraceCollapsibleTrigger)?.requestUpdate();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.updateParts();
  }

  override render() {
    return html`<span part="line" class="line"><slot @slotchange=${() => this.updateParts()}></slot></span>`;
  }
}

/**
 * The icon of a line. It is decoration: screen readers pass over it, so the
 * title has to say what it shows. Before the title it names the action; after
 * it, it says what a press does.
 *
 * @element shadcn-trace-icon
 *
 * @slot - An icon or a `shadcn-spinner`.
 *
 * @csspart icon - The box around the icon.
 */
@customElement('shadcn-trace-icon')
export class TraceIcon extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      flex: none;
      vertical-align: middle;
      opacity: var(--_trace-icon-opacity, 1);
    }

    :host([hidden]) {
      display: none;
    }

    .icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 1rem;
      height: 1rem;
    }

    /* Closer to the title it follows. */
    :host([data-trailing]) .icon {
      margin-inline-start: calc(var(--spacing-1) * -1);
    }

    ::slotted(svg) {
      width: 1rem;
      height: 1rem;
      pointer-events: none;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    closestOfType(this, TraceLine)?.requestUpdate();
  }

  override render() {
    return html`<span part="icon" class="icon" aria-hidden="true"><slot></slot></span>`;
  }
}

/**
 * What happened, as a sentence on one line. It is cut off with an ellipsis when
 * there is no room, and shimmers while its line is running.
 *
 * @element shadcn-trace-title
 *
 * @slot - Text.
 *
 * @csspart title - The box around the text.
 */
@customElement('shadcn-trace-title')
export class TraceTitle extends LitElement {
  static override styles = [
    shimmer,
    css`
      :host {
        display: block;
        min-width: 0;
      }

      :host([hidden]) {
        display: none;
      }

      .title {
        display: block;
        /* Holds text hidden for sight only, such as "(opens in a new tab)". */
        position: relative;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    `,
  ];

  /** @internal Set by the line. */
  @state() running = false;

  override connectedCallback(): void {
    super.connectedCallback();
    closestOfType(this, TraceLine)?.requestUpdate();
  }

  override render() {
    return html`<span part="title" class="title ${this.running ? 'shimmer' : ''}"><slot></slot></span>`;
  }
}

/**
 * Secondary text after the title, such as a count or a duration. It is never cut
 * off.
 *
 * @element shadcn-trace-description
 *
 * @slot - Text.
 *
 * @csspart description - The box around the text.
 */
@customElement('shadcn-trace-description')
export class TraceDescription extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex: none;
      font-variant-numeric: tabular-nums;
      color: var(--muted-foreground);
    }

    :host([hidden]) {
      display: none;
    }
  `;

  override render() {
    return html`<span part="description"><slot></slot></span>`;
  }
}

/**
 * A line that opens to show more. Put a `shadcn-trace-collapsible-trigger` and a
 * `shadcn-trace-collapsible-content` in it. The content stays in the page while
 * closed, so nested lines keep their state.
 *
 * It starts closed; add `open` to start open. Setting `open` from a script fires
 * nothing. A user action fires `trace-collapsible-open-change` first, on this
 * element, and `preventDefault()` keeps it as it is. The event bubbles, so check
 * `event.target` when lines are nested.
 *
 * @element shadcn-trace-collapsible
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<TraceCollapsibleOpenChangeDetail>} trace-collapsible-open-change -
 * Before a user opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-press` or `find-in-page`.
 *
 * @csspart collapsible - The box around the trigger and content.
 */
@customElement('shadcn-trace-collapsible')
export class TraceCollapsible extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .collapsible {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
    }
  `;

  private _open = false;

  /** Whether the detail is shown. */
  @property({ type: Boolean, reflect: true })
  get open(): boolean {
    return this._open;
  }

  set open(value: boolean) {
    this._open = Boolean(value);
    this.updateParts();
  }

  /** Stops a user from opening or closing it. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** @internal Something a user did. Returns whether it happened. */
  request(open: boolean, reason: TraceCollapsibleOpenChangeDetail['reason']): boolean {
    if (this.disabled || open === this.open) return false;
    const allowed = this.dispatchEvent(
      new CustomEvent<TraceCollapsibleOpenChangeDetail>('trace-collapsible-open-change', {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { open, reason },
      }),
    );
    if (allowed) this.open = open;
    return allowed;
  }

  /** The parts of this one, not those of one nested in it. */
  private get parts(): (TraceCollapsibleTrigger | TraceCollapsibleContent)[] {
    return flatDescendants(this).filter(
      (element): element is TraceCollapsibleTrigger | TraceCollapsibleContent =>
        (element instanceof TraceCollapsibleTrigger || element instanceof TraceCollapsibleContent) &&
        closestOfType(element, TraceCollapsible) === this,
    );
  }

  /** @internal */
  get trigger(): TraceCollapsibleTrigger | undefined {
    return this.parts.find((part) => part instanceof TraceCollapsibleTrigger);
  }

  /** @internal */
  get content(): TraceCollapsibleContent | undefined {
    return this.parts.find((part) => part instanceof TraceCollapsibleContent);
  }

  /** @internal Renders the parts again, after a change here or among them. */
  updateParts(): void {
    this.parts.forEach((part) => part.requestUpdate());
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.state = this.open ? 'open' : 'closed';
    this.updateParts();
  }

  override render() {
    return html`<div part="collapsible" class="collapsible">
      <slot @slotchange=${() => this.updateParts()}></slot>
    </div>`;
  }
}

/**
 * The button that opens and closes its line. Put a `shadcn-trace-line` in it,
 * with no link or control of its own. It adds a chevron after the line.
 *
 * `aria-label` set on the element names the button.
 *
 * @element shadcn-trace-collapsible-trigger
 *
 * @slot - A `shadcn-trace-line`.
 *
 * @csspart collapsible-trigger - The button.
 * @csspart icon - The box around the chevron.
 */
@customElement('shadcn-trace-collapsible-trigger')
export class TraceCollapsibleTrigger extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      min-width: 0;
      max-width: 100%;
    }

    :host([hidden]) {
      display: none;
    }

    button {
      display: flex;
      align-items: center;
      gap: var(--spacing-1);
      min-width: 0;
      max-width: 100%;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--radius-md);
      background: transparent;
      color: var(--muted-foreground);
      font: inherit;
      font-size: var(--font-size-sm);
      text-align: start;
      cursor: pointer;
      outline: none;
      transition: color var(--transition-fast);
    }

    button:hover {
      color: var(--foreground);
      --_trace-line-color: var(--foreground);
    }

    button.error {
      color: var(--destructive);
    }

    button:focus-visible {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      box-shadow: 0 0 0 3px ${ring};
    }

    button:disabled {
      cursor: default;
      opacity: 0.5;
    }

    ::slotted(*) {
      min-width: 0;
    }

    .chevron {
      display: flex;
      flex: none;
      align-items: center;
      justify-content: center;
      width: 1rem;
      height: 1rem;
      transition: transform var(--transition-fast);
    }

    .chevron:dir(rtl) svg {
      transform: scaleX(-1);
    }

    [aria-expanded='true'] .chevron {
      transform: rotate(90deg);
    }

    [aria-expanded='true'] .chevron:dir(rtl) {
      transform: rotate(-90deg);
    }

    @media (prefers-reduced-motion: reduce) {
      button,
      .chevron {
        transition: none;
      }
    }
  `;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('button') });
  }

  private get root(): TraceCollapsible | undefined {
    return closestOfType(this, TraceCollapsible);
  }

  // Looked for in the light DOM, which is there at the first render: a failed
  // line would otherwise start grey and fade to red.
  private get status(): TraceStatus | null | undefined {
    const line = this.querySelector('shadcn-trace-line');
    return line instanceof TraceLine ? line.status : undefined;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector('button')?.focus(options);
  }

  override click(): void {
    this.renderRoot.querySelector('button')?.click();
  }

  private handleClick(): void {
    this.root?.request(!this.root.open, 'trigger-press');
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const button = this.renderRoot.querySelector('button')!;
    const content = this.root?.open ? this.root.content : undefined;
    if (content && !content.id) content.id = `shadcn-trace-content-${(contentIds += 1)}`;
    // An id cannot be followed out of a shadow root; an element reference can.
    if ('ariaControlsElements' in button) {
      if (content) button.ariaControlsElements = [content];
      else mirrorAttribute(button, 'aria-controls', null);
    }
  }

  override render() {
    return html`<button
      part="collapsible-trigger"
      type="button"
      class=${this.status === 'error' ? 'error' : ''}
      aria-expanded=${String(Boolean(this.root?.open))}
      ?disabled=${Boolean(this.root?.disabled)}
      @click=${this.handleClick}
    >
      <slot @slotchange=${() => this.requestUpdate()}></slot>
      <span part="icon" class="chevron" aria-hidden="true">${chevronRightIcon()}</span>
    </button>`;
  }
}

/**
 * The detail of a line, beside a rail. Its height animates, and while open it
 * grows with what is added to it. Closed, it is out of the Tab order and the
 * accessibility tree, and find in page still finds what is in it and opens it,
 * where the browser has `hidden="until-found"`.
 *
 * The element has no box of its own: style `::part(content)`.
 *
 * @element shadcn-trace-collapsible-content
 *
 * @slot - Text, lists, code blocks or anything else.
 *
 * @csspart panel - What opens and closes. Also named `collapsible-content`.
 * @csspart content - The box around the content, with the rail. Also named
 * `collapsible-content-inner`.
 */
@customElement('shadcn-trace-collapsible-content')
export class TraceCollapsibleContent extends DisclosurePanel {
  static override styles = [
    panelStyles,
    css`
      .panel {
        align-self: stretch;
        min-width: 0;
        /* The template's own line breaks would show under pre-wrap. */
        white-space: normal;
      }

      .content {
        position: relative;
        min-width: 0;
        padding-block: var(--spacing-2) var(--spacing-1);
        padding-inline: var(--spacing-6) var(--spacing-1);
        font-size: var(--font-size-sm);
        line-height: var(--leading-relaxed);
        overflow-wrap: break-word;
        color: var(--muted-foreground);
      }

      /* The rail, under the middle of the icon above. */
      .content::before {
        content: '';
        position: absolute;
        inset-block: var(--spacing-2) var(--spacing-1);
        inset-inline-start: calc(var(--spacing-2) - 1px);
        border-inline-start: 1px solid var(--border);
      }
    `,
  ];

  private get root(): TraceCollapsible | undefined {
    return closestOfType(this, TraceCollapsible);
  }

  protected get expanded(): boolean {
    return this.root?.open ?? false;
  }

  protected override get locked(): boolean {
    return Boolean(this.root?.disabled);
  }

  protected reveal(): boolean {
    return this.root?.request(true, 'find-in-page') ?? false;
  }

  protected get returnFocusTo(): HTMLElement | undefined {
    return this.root?.trigger;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
    // The trigger points at the content, which has only now come.
    this.root?.updateParts();
  }

  protected override firstUpdated(): void {
    this.renderRoot.querySelector('.panel')!.part.add('collapsible-content');
    this.renderRoot.querySelector('.content')!.part.add('collapsible-content-inner');
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-trace': Trace;
    'shadcn-trace-line': TraceLine;
    'shadcn-trace-icon': TraceIcon;
    'shadcn-trace-title': TraceTitle;
    'shadcn-trace-description': TraceDescription;
    'shadcn-trace-collapsible': TraceCollapsible;
    'shadcn-trace-collapsible-trigger': TraceCollapsibleTrigger;
    'shadcn-trace-collapsible-content': TraceCollapsibleContent;
  }
}
