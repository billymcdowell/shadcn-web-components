import { css, html, LitElement } from 'lit';
import { customElement, defineElements } from '../_internal/define.js';

/**
 * A key or a key combination, as text.
 *
 * @element shadcn-kbd
 *
 * @slot - The key, such as `Ctrl`, `K` or `⌘`, or an icon.
 *
 * @csspart kbd - The `kbd` element.
 *
 * @cssprop --kbd-bg - Background color override
 * @cssprop --kbd-color - Text color override
 * @cssprop --kbd-border - Border color override
 */
@customElement('shadcn-kbd')
export class Kbd extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      max-width: 100%;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .kbd {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-1);
      height: var(--spacing-5);
      min-width: var(--spacing-5);
      max-width: 100%;
      overflow: hidden;
      /* With the border this is upstream's 4px. */
      padding-inline: 3px;
      white-space: nowrap;
      -webkit-user-select: none;
      user-select: none;
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-weight: var(--font-medium);
      line-height: 1rem;
      /* Muted text on the muted background is under 4.5:1 as upstream has it. */
      color: var(--kbd-color, color-mix(in oklab, var(--muted-foreground) 85%, var(--foreground)));
      background-color: var(--kbd-bg, var(--muted));
      border: 1px solid var(--kbd-border, transparent);
      border-radius: var(--radius-sm);
    }

    ::slotted(svg) {
      width: 0.75rem;
      height: 0.75rem;
      flex-shrink: 0;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'kbd';
  }

  override render() {
    return html`<kbd part="kbd" class="kbd"><slot></slot></kbd>`;
  }
}

/**
 * Keys that are pressed together or in turn.
 *
 * @element shadcn-kbd-group
 *
 * @slot - `shadcn-kbd` elements, and any text between them.
 *
 * @csspart group - The `kbd` element around the keys.
 */
@customElement('shadcn-kbd-group')
export class KbdGroup extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      max-width: 100%;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .group {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--spacing-1);
      font-family: var(--font-sans);
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'kbd-group';
  }

  override render() {
    return html`<kbd part="group" class="group"><slot></slot></kbd>`;
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-kbd': Kbd;
    'shadcn-kbd-group': KbdGroup;
  }
}
