import { css, html, LitElement, nothing, svg, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import type { ButtonSize, ButtonVariant } from '../button/button.js';
import '../button/button.js';
import { customElement, defineElements } from '../_internal/define.js';
import { closestOfType } from '../_internal/focus.js';
import { checkIcon, xIcon } from '../_internal/icons.js';
import { NamingController } from '../_internal/naming.js';
import { registerScrollFadeProperties, scrollFade } from '../../styles/scroll-fade.js';
import { createShikiHighlighter, type CodeHighlighter, type CodeToken } from './highlighter.js';

export type CodeBlockVariant = 'default' | 'destructive';
export type CodeBlockSize = 'default' | 'sm';
export type CodeBlockLineVariant = 'default' | 'added' | 'removed' | 'highlighted';
export type CodeBlockFade = 'x' | 'y' | 'none';

export interface CodeBlockCopyDetail {
  value: string;
}

export interface CodeBlockCopyErrorDetail {
  error: unknown;
}

let shared: CodeHighlighter | null | undefined;
const sharedChanges = new EventTarget();

/**
 * Sets the highlighter of every code block that has none of its own. `null`
 * turns highlighting off. Without a call it is Shiki.
 */
export function setCodeHighlighter(highlighter: CodeHighlighter | null): void {
  shared = highlighter;
  sharedChanges.dispatchEvent(new Event('change'));
}

const sharedHighlighter = (): CodeHighlighter | null =>
  shared === undefined ? (shared = createShikiHighlighter()) : shared;

/** Languages that mean "leave it as it is", so no highlighter is loaded for them. */
const plainLanguages = new Set(['', 'text', 'txt', 'plain', 'plaintext']);

/** Long code is highlighted a few lines at a time, and the page gets a turn once this has passed. */
const msPerTurn = 12;
const linesPerStep = 20;

// Colour and cursor sequences of a terminal.
// eslint-disable-next-line no-control-regex
const escapes = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;

const ring = css`0 0 0 3px color-mix(in oklab, var(--ring) 50%, transparent)`;

/**
 * Code, terminal output, logs or a diff, with an optional header and footer.
 *
 * Put a `shadcn-code-block-content` in it, and a `shadcn-code-block-header`
 * with a title and actions if you want them. Actions put straight into the
 * block float over its top corner.
 *
 * @element shadcn-code-block
 *
 * @slot - Header, actions, content and footer.
 *
 * @csspart code-block - The bordered box.
 */
@customElement('shadcn-code-block')
export class CodeBlock extends LitElement {
  static override styles = css`
    :host {
      display: block;
      width: 100%;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .block {
      --_px: var(--spacing-3);
      --_py: var(--spacing-3);
      --_pt: var(--_py);
      --_pb: var(--_py);
      --_title-size: var(--font-size-sm);
      position: relative;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      min-width: 0;
      border: 1px solid var(--input);
      border-radius: var(--radius-lg);
      font-size: var(--font-size-sm);
      line-height: 1.25rem;
      color: var(--foreground);
      background-color: light-dark(transparent, color-mix(in oklab, var(--input) 30%, transparent));
    }

    .has-header {
      --_pt: var(--spacing-2);
    }

    .has-footer {
      --_pb: var(--spacing-2);
    }

    .sm {
      --_px: var(--spacing-2-5);
      --_py: var(--spacing-2-5);
      --_title-size: var(--font-size-xs);
      --_float-offset: var(--spacing-1-5);
      font-size: var(--font-size-xs);
      line-height: 1rem;
    }

    .sm.has-header {
      --_pt: var(--spacing-1-5);
    }

    .destructive {
      --_muted: var(--destructive);
      --_title: var(--destructive);
      border-color: light-dark(
        color-mix(in oklab, var(--destructive) 30%, transparent),
        color-mix(in oklab, var(--destructive) 40%, transparent)
      );
      color: var(--destructive);
      background-color: transparent;
    }

    .focused {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      box-shadow: ${ring};
    }

    .focused.default {
      border-color: var(--ring);
    }

    /* Floating actions. */
    .block:hover,
    :host(:focus-within) .block {
      --_float-opacity: 1;
    }
  `;

  /** `destructive` for errors and failed output. */
  @property({ type: String }) variant: CodeBlockVariant = 'default';

  /** `sm` is smaller and tighter, for tool output. */
  @property({ type: String }) size: CodeBlockSize = 'default';

  @state() private focused = false;
  @state() private hasHeader = false;
  @state() private hasFooter = false;

  constructor() {
    super();
    // The ring goes round the whole block when the keyboard is on its code.
    this.addEventListener('focusin', (event) => {
      const [target] = event.composedPath();
      this.focused = target instanceof HTMLPreElement && target.matches(':focus-visible');
    });
    this.addEventListener('focusout', () => (this.focused = false));
  }

  /** The text of its content, without line numbers. */
  get code(): string {
    return this.querySelector('shadcn-code-block-content')?.text ?? '';
  }

  private readChildren(): void {
    const children = [...this.children];
    this.hasHeader = children.some((child) => child.localName === 'shadcn-code-block-header');
    this.hasFooter = children.some((child) => child.localName === 'shadcn-code-block-footer');
  }

  override render() {
    const classes = [
      'block',
      this.variant === 'destructive' ? 'destructive' : 'default',
      this.size === 'sm' ? 'sm' : '',
      this.hasHeader ? 'has-header' : '',
      this.hasFooter ? 'has-footer' : '',
      this.focused ? 'focused' : '',
    ];
    return html`<div part="code-block" class=${classes.filter(Boolean).join(' ')}>
      <slot @slotchange=${this.readChildren}></slot>
    </div>`;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Known at the first render, so the padding does not change after it.
    this.readChildren();
  }
}

/**
 * The row above the code, for a title and actions. Wrap the title in a link to
 * make it one.
 *
 * @element shadcn-code-block-header
 *
 * @slot - A `shadcn-code-block-title` and `shadcn-code-block-actions`.
 *
 * @csspart header - The row.
 */
@customElement('shadcn-code-block-header')
export class CodeBlockHeader extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex: none;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .header {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      min-width: 0;
      padding-block-start: var(--_py, var(--spacing-3));
      padding-inline: var(--_px, var(--spacing-3));
      color: var(--_muted, var(--muted-foreground));
    }

    ::slotted(a) {
      min-width: 0;
      border-radius: var(--radius-sm);
      color: inherit;
      outline: none;
    }

    ::slotted(a:focus-visible) {
      /* Forced colours drop box shadows but paint this outline. */
      outline: 2px solid transparent;
      box-shadow: ${ring};
    }
  `;

  override render() {
    return html`<div part="header" class="header"><slot></slot></div>`;
  }
}

/**
 * A file name or a label, with an icon if you want one. It is cut off when there
 * is no room, and names the code under it for screen readers.
 *
 * @element shadcn-code-block-title
 *
 * @slot - Text, and an icon before it.
 *
 * @csspart title - The box around them.
 */
@customElement('shadcn-code-block-title')
export class CodeBlockTitle extends LitElement {
  static override styles = css`
    :host {
      display: block;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .title {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--font-sans);
      font-size: var(--_title-size, var(--font-size-sm));
      font-weight: var(--font-medium);
      color: var(--_title, var(--foreground));
    }

    /* A page reset would lay the icon on a line of its own, against the text. */
    ::slotted(svg) {
      display: inline-block !important;
      width: 0.875rem;
      height: 0.875rem;
      margin-inline-end: var(--spacing-1-5) !important;
      vertical-align: -0.125rem;
      pointer-events: none;
    }
  `;

  override render() {
    return html`<div part="title" class="title"><slot></slot></div>`;
  }
}

/**
 * Buttons at the end of the header. Put straight into a `shadcn-code-block`,
 * with no header, they float over its top corner and show on hover, on focus
 * and on touch screens.
 *
 * @element shadcn-code-block-actions
 *
 * @slot - Buttons, such as `shadcn-code-block-copy-button`.
 *
 * @csspart actions - The row of buttons.
 */
@customElement('shadcn-code-block-actions')
export class CodeBlockActions extends LitElement {
  static override styles = css`
    :host {
      display: flex;
      flex: 1 0 auto;
      justify-content: flex-end;
    }

    :host([hidden]) {
      display: none;
    }

    .actions {
      display: flex;
      align-items: center;
      gap: var(--spacing-1);
      margin-block: calc(var(--spacing-1) * -1);
      margin-inline-end: calc(var(--spacing-1-5) * -1);
    }

    :host([data-floating]) {
      position: absolute;
      inset-block-start: var(--_float-offset, var(--spacing-2));
      inset-inline-end: var(--_float-offset, var(--spacing-2));
      z-index: 1;
      opacity: var(--_float-opacity, 0);
      transition: opacity var(--transition-fast);
    }

    :host([data-floating]) .actions {
      margin: 0;
    }

    :host([data-floating]) ::slotted(*) {
      --button-bg: var(--background);
      --button-border: color-mix(in oklab, var(--foreground) 10%, transparent);
    }

    :host([data-floating]) ::slotted(*:hover) {
      --button-bg: var(--muted);
    }

    @media (pointer: coarse) {
      :host([data-floating]) {
        opacity: 1;
      }
    }

    @media (prefers-reduced-motion: reduce) {
      :host([data-floating]) {
        transition: none;
      }
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.requestUpdate();
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.toggleAttribute('data-floating', this.parentElement?.localName === 'shadcn-code-block');
  }

  override render() {
    return html`<div part="actions" class="actions"><slot></slot></div>`;
  }
}

/** Lucide `copy`. */
const copyIcon = () => html`<svg
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  ${svg`<rect width="14" height="14" x="8" y="8" rx="2" ry="2" /><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />`}
</svg>`;

/**
 * Copies its `value`, or without one the code of the block it is in. It says
 * "Copied", or that copying failed, to screen readers and with its icon.
 *
 * @element shadcn-code-block-copy-button
 *
 * @fires {CustomEvent<CodeBlockCopyDetail>} code-block-copy - Before copying.
 * Cancelable. Detail `{ value }`.
 * @fires {CustomEvent<CodeBlockCopyErrorDetail>} code-block-copy-error - The
 * clipboard refused. Detail `{ error }`.
 *
 * @csspart copy-button - The `shadcn-button`.
 * @csspart button - The native button.
 */
@customElement('shadcn-code-block-copy-button')
export class CodeBlockCopyButton extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    shadcn-button[variant='ghost']::part(button) {
      color: var(--button-color, var(--muted-foreground));
    }

    @media (hover: hover) {
      shadcn-button[variant='ghost']::part(button):hover {
        color: var(--button-color, var(--foreground));
      }
    }

    .announcement {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;

  /** The text to copy. Without it, the code of the block. */
  @property({ type: String }) value?: string | null;

  /** The look of the button, as on `shadcn-button`. */
  @property({ type: String }) variant: ButtonVariant = 'ghost';

  /** The size of the button, as on `shadcn-button`. */
  @property({ type: String }) size: ButtonSize = 'icon-xs';

  /** Whether it cannot be pressed. */
  @property({ type: Boolean, reflect: true }) disabled = false;

  /** The name of the button. */
  @property({ type: String }) label = 'Copy';

  /** Its name, and what is announced, after copying. */
  @property({ type: String, attribute: 'copied-label' }) copiedLabel = 'Copied';

  /** Its name, and what is announced, when copying fails. */
  @property({ type: String, attribute: 'failed-label' }) failedLabel = 'Copy failed';

  @state() private outcome?: 'copied' | 'failed';

  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('shadcn-button') });
  }

  override disconnectedCallback(): void {
    clearTimeout(this.timer);
    this.outcome = undefined;
    super.disconnectedCallback();
  }

  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector('shadcn-button')?.focus(options);
  }

  private async copy(): Promise<void> {
    const value = this.value ?? closestOfType(this, CodeBlock)?.code ?? '';
    const init = { bubbles: true, composed: true };
    const event = new CustomEvent<CodeBlockCopyDetail>('code-block-copy', { ...init, cancelable: true, detail: { value } });
    if (!this.dispatchEvent(event)) return;
    clearTimeout(this.timer);
    this.outcome = undefined;
    try {
      // Not there at all on a page served without HTTPS.
      await navigator.clipboard.writeText(value);
      this.outcome = 'copied';
    } catch (error) {
      this.outcome = 'failed';
      this.dispatchEvent(
        new CustomEvent<CodeBlockCopyErrorDetail>('code-block-copy-error', { ...init, detail: { error } }),
      );
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (this.outcome = undefined), 2000);
  }

  override render() {
    const message = this.outcome === 'copied' ? this.copiedLabel : this.outcome === 'failed' ? this.failedLabel : '';
    const icon = this.outcome === 'copied' ? checkIcon() : this.outcome === 'failed' ? xIcon() : copyIcon();
    return html`<shadcn-button
        part="copy-button"
        exportparts="button"
        variant=${this.variant}
        size=${this.size}
        ?disabled=${this.disabled}
        aria-label=${message || this.label}
        data-copied=${this.outcome === 'copied' ? '' : nothing}
        @click=${this.copy}
        >${icon}</shadcn-button
      ><span class="announcement" role="status">${message}</span>`;
  }
}

/** A highlighter asked to get ready for a language. */
interface Asked {
  highlighter: CodeHighlighter;
  language: string;
  loaded: boolean;
}

interface SourceLine {
  text: string;
  variant: CodeBlockLineVariant;
  /** Extra part names, from the line element. */
  part: string;
}

interface PaintedLine {
  row: HTMLSpanElement;
  content: HTMLSpanElement;
  text?: string;
  tokens?: CodeToken[];
  /** Which highlighting the tokens came from. */
  key?: object;
}

/** What has been highlighted of the whole lines, so that new ones carry on from there. */
interface Highlighted {
  key: object;
  text: string;
  lines: CodeToken[][];
  state?: unknown;
}

/** Text in markup is indented to fit its surroundings, which is not part of the code. */
function dedent(text: string): string {
  const lines = text.replace(/^[^\S\n]*\n/, '').trimEnd().split('\n');
  let indent = Infinity;
  for (const line of lines) {
    if (line.trim()) indent = Math.min(indent, line.length - line.trimStart().length);
  }
  if (indent === Infinity) indent = 0;
  return lines.map((line) => line.slice(indent)).join('\n');
}

/** Line numbers such as `1,3-5`. */
function ranges(value: string | null | undefined): (line: number) => boolean {
  const spans = (value ?? '').split(/[,\s]+/).flatMap((each) => {
    const match = /^(\d+)(?:-(\d+))?$/.exec(each);
    return match ? [[Number(match[1]), Number(match[2] ?? match[1])]] : [];
  });
  return (line) => spans.some(([from, to]) => line >= from && line <= to);
}

function paintTokens(content: HTMLElement, tokens: CodeToken[]): void {
  const nodes = tokens.map((token) => {
    const { color, darkColor, background, darkBackground, fontStyle, fontWeight, textDecoration } = token;
    // Text, whatever it looks like: nothing in the code becomes an element.
    if (!color && !background && !fontStyle && !fontWeight && !textDecoration) return document.createTextNode(token.content);
    const span = document.createElement('span');
    span.textContent = token.content;
    const set = (name: string, value?: string) => value && span.style.setProperty(name, value);
    set('--_c', color);
    set('--_d', darkColor);
    set('--_bg', background);
    set('--_dbg', darkBackground);
    set('font-style', fontStyle);
    set('font-weight', fontWeight);
    set('text-decoration', textDecoration);
    return span;
  });
  content.replaceChildren(...nodes);
}

/**
 * The code. It is always shown as text: nothing in it runs or becomes an
 * element.
 *
 * Give it the code in the `code` property or attribute. Without one it takes the
 * page's text: `shadcn-code-block-line` elements, a `<script type="text/plain">`,
 * a `<pre>`, or the text in it.
 *
 * With `language` it is highlighted by Shiki, an optional package, or by the
 * highlighter you give it. The plain code shows at once and highlighting moves
 * nothing. Code that grows is highlighted from the last whole line.
 *
 * Long lines scroll; `wrap` wraps them. Set `max-height` on the element to cap
 * it. The scrolling box takes focus, so the keyboard can scroll it, and is named
 * by `aria-label`, by the title of its block, or by `label`. It reads left to
 * right on every page. Selecting and copying it leaves the line numbers out.
 *
 * The element has `data-highlighted` once every line is highlighted.
 *
 * @element shadcn-code-block-content
 *
 * @slot - None is shown: the children are read as the code.
 *
 * @csspart content - The box that scrolls, a `pre`.
 * @csspart code - The `code` element.
 * @csspart line - One line. Also named `line-added`, `line-removed` or
 * `line-highlighted`, and by the `part` of its `shadcn-code-block-line`.
 * @csspart line-content - The text of one line.
 */
@customElement('shadcn-code-block-content')
export class CodeBlockContent extends LitElement {
  static override styles = [
    scrollFade,
    css`
      :host {
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
      }

      :host([hidden]) {
        display: none;
      }

      pre {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        margin: 0;
        padding: var(--_pt, var(--spacing-3)) 0 var(--_pb, var(--spacing-3));
        overflow: auto;
        font-family: var(--font-mono);
        font-size: inherit;
        line-height: var(--leading-relaxed);
        text-align: start;
        tab-size: var(--code-block-tab-size, 4);
        scrollbar-width: thin;
        outline: none;
      }

      /* Inside a block the ring is the block's. */
      pre.bare:focus-visible {
        --scroll-fade-mask: none;
        outline: 2px solid var(--ring);
        outline-offset: -2px;
      }

      code {
        display: block;
        min-width: max-content;
        min-height: 1lh;
        font: inherit;
        white-space: pre;
      }

      .wrap code {
        min-width: 0;
        white-space: pre-wrap;
        overflow-wrap: break-word;
      }

      /*
       * Inline, with real line breaks between: a selection copies as the code is,
       * blank lines and all.
       */
      .line {
        position: relative;
        display: inline-block;
        box-sizing: border-box;
        width: 100%;
        min-height: 1lh;
        padding-inline: var(--_px, var(--spacing-3));
        vertical-align: top;
      }

      .numbered .line {
        padding-inline-start: calc(
          var(--_px, var(--spacing-3)) + max(1.5rem, var(--_digits, 1) * 1ch) + var(--spacing-3)
        );
      }

      .numbered .line::before {
        position: absolute;
        inset-inline-start: var(--_px, var(--spacing-3));
        width: max(1.5rem, var(--_digits, 1) * 1ch);
        text-align: end;
        color: var(--muted-foreground);
        -webkit-user-select: none;
        user-select: none;
        content: attr(data-line);
        /* Not read out, where the browser can be told so. */
        content: attr(data-line) / '';
      }

      .highlighted,
      .added {
        background-color: var(--muted);
      }

      .removed {
        background-color: color-mix(in oklab, var(--destructive) 10%, transparent);
      }

      .numbered .highlighted::before,
      .numbered .added::before,
      .numbered .removed::before {
        color: color-mix(in oklab, var(--muted-foreground) 70%, var(--foreground));
      }

      .added::after,
      .removed::after {
        position: absolute;
        inset-block-start: 0;
        inset-inline-start: var(--spacing-1);
        color: var(--muted-foreground);
        -webkit-user-select: none;
        user-select: none;
        content: '+';
      }

      .removed::after {
        color: var(--destructive);
        content: '−';
      }

      .text span {
        color: light-dark(var(--_c, currentColor), var(--_d, var(--_c, currentColor)));
        background-color: light-dark(var(--_bg, transparent), var(--_dbg, var(--_bg, transparent)));
      }

      @media (forced-colors: active) {
        .highlighted,
        .added,
        .removed {
          outline: 1px solid;
          outline-offset: -1px;
        }
      }
    `,
  ];

  private _code?: string | null;

  /** The code. Without it, the text of the page inside the element. */
  @property({ type: String })
  get code(): string {
    return this._code ?? this.readPage();
  }

  set code(value: string | null | undefined) {
    this._code = value;
  }

  /** What to highlight it as, such as `ts`, `python` or `ansi`. Without one it is plain. */
  @property({ type: String }) language?: string | null;

  /** Wraps long lines instead of scrolling. */
  @property({ type: Boolean, reflect: true }) wrap = false;

  /** Numbers the lines. */
  @property({ type: Boolean, reflect: true, attribute: 'line-numbers' }) lineNumbers = false;

  /** The number of the first line. */
  @property({ type: Number, attribute: 'start-line' }) startLine = 1;

  /** Lines to call out, such as `2,5-7`, counted as the gutter counts them. */
  @property({ type: String, attribute: 'highlighted-lines' }) highlightedLines?: string | null;

  /** Lines a change added, counted the same way. */
  @property({ type: String, attribute: 'added-lines' }) addedLines?: string | null;

  /** Lines a change removed, counted the same way. */
  @property({ type: String, attribute: 'removed-lines' }) removedLines?: string | null;

  /**
   * Which edges fade while there is more to scroll to: `x`, `y` or `none`.
   * Without it `x`, or `y` when the lines wrap. Set `y` on a capped block.
   */
  @property({ type: String }) fade?: CodeBlockFade | null;

  /** The name of the scrolling box when nothing else names it. */
  @property({ type: String }) label = 'Code';

  /** A highlighter for this block alone. `null` leaves it plain. */
  @property({ attribute: false }) highlighter?: CodeHighlighter | null;

  private painted: PaintedLine[] = [];
  private highlighted?: Highlighted;
  private ready?: Asked;
  private turn?: ReturnType<typeof setTimeout>;

  private readonly observer = new MutationObserver(() => this.requestUpdate());
  private readonly changed = () => this.requestUpdate();

  constructor() {
    super();
    new NamingController(this, {
      target: () => this.renderRoot.querySelector('pre'),
      labelledBy: () => [closestOfType(this, CodeBlock)?.querySelector('shadcn-code-block-title')],
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    registerScrollFadeProperties();
    this.observer.observe(this, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['variant', 'part'],
    });
    sharedChanges.addEventListener('change', this.changed);
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    this.observer.disconnect();
    sharedChanges.removeEventListener('change', this.changed);
    clearTimeout(this.turn);
    super.disconnectedCallback();
  }

  /** The code as it is shown and copied: no colour codes, no last line break. */
  get text(): string {
    const shown = this.shown();
    return this.language?.toLowerCase() === 'ansi' ? shown.replace(escapes, '') : shown;
  }

  override focus(options?: FocusOptions): void {
    this.renderRoot.querySelector('pre')?.focus(options);
  }

  private shown(): string {
    return this.code.replace(/\r\n?/g, '\n').replace(/\n$/, '');
  }

  private lineElements(): Element[] {
    return [...this.children].filter((child) => child.localName === 'shadcn-code-block-line');
  }

  private readPage(): string {
    const lines = this.lineElements();
    if (lines.length) return lines.map((line) => (line.textContent ?? '').replace(/\n$/, '')).join('\n');
    const script = this.querySelector(':scope > script[type="text/plain"]');
    if (script) return dedent(script.textContent ?? '');
    const pre = this.querySelector(':scope > pre');
    if (pre) return pre.textContent ?? '';
    return dedent(this.textContent ?? '');
  }

  private sourceLines(): SourceLine[] {
    const text = this.text;
    const elements = this._code == null ? this.lineElements() : [];
    const highlighted = ranges(this.highlightedLines);
    const added = ranges(this.addedLines);
    const removed = ranges(this.removedLines);
    const start = this.startLine ?? 1;
    return (text || elements.length ? text.split('\n') : []).map((line, index) => {
      const element = elements[index];
      const number = start + index;
      const own = element?.getAttribute('variant') as CodeBlockLineVariant | null | undefined;
      const variant =
        own && own !== 'default'
          ? own
          : removed(number)
            ? 'removed'
            : added(number)
              ? 'added'
              : highlighted(number)
                ? 'highlighted'
                : 'default';
      return { text: line, variant, part: element?.getAttribute('part') ?? '' };
    });
  }

  /** The highlighter and language, once they are ready to use. */
  private highlighting(): Asked | undefined {
    const language = this.language?.toLowerCase() ?? '';
    if (plainLanguages.has(language)) return undefined;
    const highlighter = this.highlighter === undefined ? sharedHighlighter() : this.highlighter;
    if (!highlighter) return undefined;
    const { ready } = this;
    if (ready?.highlighter === highlighter && ready.language === language) return ready.loaded ? ready : undefined;
    const wanted: Asked = { highlighter, language, loaded: false };
    this.ready = wanted;
    highlighter.load(language).then(
      (loaded) => {
        if (!loaded || this.ready !== wanted) return;
        wanted.loaded = true;
        this.requestUpdate();
      },
      () => {},
    );
    return undefined;
  }

  /**
   * The tokens of each line, as far as they are known. Whole lines are
   * highlighted once, as many as fit in a turn; the last line, which may still
   * be arriving, each time.
   */
  private tokens(): { key: object; of: (line: number) => CodeToken[] | undefined; count: number } | undefined {
    clearTimeout(this.turn);
    const using = this.highlighting();
    if (!using) {
      this.highlighted = undefined;
      return undefined;
    }
    const { highlighter, language } = using;
    const source = this.shown();
    if (this.highlighted?.key !== using || !source.startsWith(this.highlighted.text)) {
      this.highlighted = { key: using, text: '', lines: [] };
    }
    const done = this.highlighted;
    try {
      const whole = source.lastIndexOf('\n') + 1;
      const from = performance.now();
      while (done.text.length < whole && performance.now() - from < msPerTurn) {
        let end = done.text.length;
        for (let line = 0; line < linesPerStep && end < whole; line += 1) end = source.indexOf('\n', end) + 1;
        const result = highlighter.highlight(source.slice(done.text.length, end - 1), language, done.state);
        done.lines.push(...result.lines);
        done.state = result.state;
        done.text = source.slice(0, end);
      }
      if (done.text.length < whole) this.turn = setTimeout(() => this.requestUpdate());
      const tail =
        done.text.length === whole && source
          ? highlighter.highlight(source.slice(whole), language, done.state).lines[0]
          : undefined;
      const last = done.lines.length;
      return {
        key: using,
        of: (line) => (line < last ? done.lines[line] : line === last ? tail : undefined),
        count: last + (tail ? 1 : 0),
      };
    } catch (error) {
      console.warn('shadcn-code-block could not highlight the code.', error);
      this.ready = { highlighter, language, loaded: false };
      this.highlighted = undefined;
      return undefined;
    }
  }

  /** Brings the lines up to date, touching only those that changed. */
  private paint(): void {
    const code = this.renderRoot.querySelector('code')!;
    const lines = this.sourceLines();
    const tokens = this.tokens();
    const start = this.startLine ?? 1;

    while (this.painted.length > lines.length) {
      const { row } = this.painted.pop()!;
      row.previousSibling?.remove();
      row.remove();
    }

    lines.forEach((line, index) => {
      let painted = this.painted[index];
      if (!painted) {
        const row = document.createElement('span');
        const content = document.createElement('span');
        content.className = 'text';
        content.setAttribute('part', 'line-content');
        row.append(content);
        if (index) code.append('\n');
        code.append(row);
        this.painted[index] = painted = { row, content };
      }
      const { row, content } = painted;
      const classes = `line ${line.variant}`;
      if (row.className !== classes) row.className = classes;
      const parts = ['line', line.variant === 'default' ? '' : `line-${line.variant}`, line.part];
      const names = parts.filter(Boolean).join(' ');
      if (row.getAttribute('part') !== names) row.setAttribute('part', names);
      // Writing the same value again still costs a style check in WebKit.
      if (row.dataset.variant !== line.variant) row.dataset.variant = line.variant;
      const number = String(start + index);
      if (row.dataset.line !== number) row.dataset.line = number;

      const found = tokens?.of(index);
      // Colours from another language or highlighter do not stay.
      const stale = painted.key !== undefined && painted.key !== tokens?.key;
      if (stale || painted.text !== line.text || (found && found !== painted.tokens)) {
        if (found) paintTokens(content, found);
        else content.textContent = line.text;
        painted.text = line.text;
        painted.tokens = found;
        painted.key = found ? tokens?.key : undefined;
      }
    });

    code.style.setProperty('--_digits', String(String(start + lines.length - 1).length));
    this.toggleAttribute('data-highlighted', Boolean(tokens) && tokens!.count >= lines.length);
  }

  override render() {
    const fade = this.fade ?? (this.wrap ? 'y' : 'x');
    // Where the fade cannot follow the scroll it would stay, over code that is all there.
    const fades = fade !== 'none' && globalThis.CSS?.supports('animation-timeline: scroll()');
    const classes = [
      this.wrap ? 'wrap' : '',
      this.lineNumbers ? 'numbered' : '',
      fades ? `scroll-fade-${fade}` : '',
      closestOfType(this, CodeBlock) ? '' : 'bare',
    ];
    // No space inside: a `pre` would show it.
    return html`<pre part="content" class=${classes.filter(Boolean).join(' ')} dir="ltr" tabindex="0" role="group" aria-label=${this.label}><code part="code"></code></pre>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.paint();
  }
}

/**
 * One line of code, where a line needs its own state: put a list of them in a
 * `shadcn-code-block-content` instead of the code. The content draws the line,
 * so style it with `::part()` on the content: give the element a `part` of your
 * own to pick it out.
 *
 * @element shadcn-code-block-line
 *
 * @slot - The text of the line.
 */
@customElement('shadcn-code-block-line')
export class CodeBlockLine extends LitElement {
  static override styles = css`
    :host {
      display: block;
      white-space: pre;
    }

    :host([hidden]) {
      display: none;
    }
  `;

  /** `added` and `removed` mark a diff line; `highlighted` calls one out. */
  @property({ type: String, reflect: true }) variant: CodeBlockLineVariant = 'default';

  override render() {
    return html`<slot></slot>`;
  }
}

/**
 * A row under the code, such as for a "Show more" button.
 *
 * @element shadcn-code-block-footer
 *
 * @slot - Anything.
 *
 * @csspart footer - The row. Set `justify-content` here.
 */
@customElement('shadcn-code-block-footer')
export class CodeBlockFooter extends LitElement {
  static override styles = css`
    :host {
      display: block;
      flex: none;
      min-width: 0;
    }

    :host([hidden]) {
      display: none;
    }

    .footer {
      display: flex;
      align-items: center;
      gap: var(--spacing-2);
      min-width: 0;
      padding-block-end: var(--_py, var(--spacing-3));
      padding-inline: var(--_px, var(--spacing-3));
      color: var(--_muted, var(--muted-foreground));
    }
  `;

  override render() {
    return html`<div part="footer" class="footer"><slot></slot></div>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-code-block': CodeBlock;
    'shadcn-code-block-header': CodeBlockHeader;
    'shadcn-code-block-title': CodeBlockTitle;
    'shadcn-code-block-actions': CodeBlockActions;
    'shadcn-code-block-copy-button': CodeBlockCopyButton;
    'shadcn-code-block-content': CodeBlockContent;
    'shadcn-code-block-line': CodeBlockLine;
    'shadcn-code-block-footer': CodeBlockFooter;
  }
}
