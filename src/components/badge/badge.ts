import { css, html, LitElement, nothing, type PropertyValues } from 'lit';
import { property, state } from 'lit/decorators.js';
import { customElement, defineElements } from '../_internal/define.js';
import { NamingController } from '../_internal/naming.js';
import { focusStyle, invalidStyle } from '../_internal/state-styles.js';

export type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline' | 'ghost' | 'link';

/**
 * A small label for a status, a count or a category, or with `href` a link that
 * looks like one. Without `href` it is plain text and cannot be focused.
 *
 * `aria-label`, `aria-labelledby` and `aria-describedby` set on the element reach
 * the link. A badge that is not a link is named by its text only.
 *
 * The element has `data-variant`.
 *
 * @element shadcn-badge
 *
 * @slot - Text. Mark an icon or a `shadcn-spinner` beside it with `data-icon="inline-start"` or `"inline-end"`.
 *
 * @csspart badge - The pill, or the link when `href` is set.
 *
 * @cssprop --badge-bg - Background color override
 * @cssprop --badge-color - Text color override
 * @cssprop --badge-border - Border color override
 */
@customElement('shadcn-badge')
export class Badge extends LitElement {
  static override styles = css`
    :host {
      display: inline-flex;
      max-width: 100%;
      vertical-align: middle;
    }

    :host([hidden]) {
      display: none;
    }

    .badge {
      --_padding: var(--spacing-2);
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--spacing-1);
      height: var(--spacing-5);
      max-width: 100%;
      overflow: hidden;
      padding-inline: var(--_padding);
      white-space: nowrap;
      font-family: var(--font-sans);
      font-size: var(--font-size-xs);
      font-weight: var(--font-medium);
      line-height: 1rem;
      text-decoration: none;
      color: var(--badge-color, var(--foreground));
      background-color: var(--badge-bg, transparent);
      border: 1px solid var(--badge-border, transparent);
      border-radius: var(--radius-4xl, 9999px);
      outline: none;
      /* Spinners inside are the size of an icon. */
      --spinner-size: 0.75rem;
      transition:
        color var(--transition-fast),
        background-color var(--transition-fast),
        border-color var(--transition-fast),
        box-shadow var(--transition-fast);
    }

    .default {
      color: var(--badge-color, var(--primary-foreground));
      background-color: var(--badge-bg, var(--primary));
    }

    .secondary {
      color: var(--badge-color, var(--secondary-foreground));
      background-color: var(--badge-bg, var(--secondary));
    }

    .destructive {
      /* Upstream's red is under 4.5:1 on its tint, so it is moved towards the text color. */
      color: var(--badge-color, color-mix(in oklab, var(--destructive) 85%, var(--foreground)));
      background-color: var(
        --badge-bg,
        light-dark(
          color-mix(in oklab, var(--destructive) 10%, transparent),
          color-mix(in oklab, var(--destructive) 20%, transparent)
        )
      );
    }

    .outline {
      border-color: var(--badge-border, var(--border));
    }

    .link {
      color: var(--badge-color, var(--primary));
      text-underline-offset: 4px;
    }

    a.badge {
      cursor: pointer;
    }

    @media (hover: hover) {
      a.default:hover {
        background-color: var(--badge-bg, color-mix(in oklab, var(--primary) 80%, transparent));
      }

      a.secondary:hover {
        background-color: var(--badge-bg, color-mix(in oklab, var(--secondary) 80%, transparent));
      }

      a.destructive:hover {
        /* The stronger tint needs darker text than the resting one. */
        color: var(--badge-color, color-mix(in oklab, var(--destructive) 75%, var(--foreground)));
        background-color: var(
          --badge-bg,
          light-dark(
            color-mix(in oklab, var(--destructive) 20%, transparent),
            color-mix(in oklab, var(--destructive) 30%, transparent)
          )
        );
      }

      /* Muted text on the muted background is under 4.5:1 as upstream has it. */
      a.outline:hover,
      .ghost:hover {
        color: var(--badge-color, color-mix(in oklab, var(--muted-foreground) 85%, var(--foreground)));
        background-color: var(--badge-bg, var(--muted));
      }

      .ghost:hover {
        background-color: var(
          --badge-bg,
          light-dark(var(--muted), color-mix(in oklab, var(--muted) 50%, transparent))
        );
      }

      a.link:hover {
        text-decoration: underline;
      }
    }

    .icon-start {
      padding-inline-start: var(--spacing-1-5);
    }

    .icon-end {
      padding-inline-end: var(--spacing-1-5);
    }

    .badge:focus-visible {
      ${focusStyle}
    }

    .destructive:focus-visible {
      box-shadow: 0 0 0 3px
        light-dark(
          color-mix(in oklab, var(--destructive) 20%, transparent),
          color-mix(in oklab, var(--destructive) 40%, transparent)
        );
    }

    :host([aria-invalid]:not([aria-invalid='false'])) .badge {
      ${invalidStyle}
    }

    ::slotted(svg) {
      width: 0.75rem;
      height: 0.75rem;
      flex-shrink: 0;
      pointer-events: none;
    }
  `;

  /** Visual style */
  @property({ type: String, reflect: true }) variant: BadgeVariant = 'default';

  /** Makes the badge a link to this URL */
  @property({ type: String }) href?: string;

  /** Where a link opens */
  @property({ type: String }) target?: string;

  /** Relationship of a link to its target */
  @property({ type: String }) rel?: string;

  /** Makes a link download its target, under this file name if not empty */
  @property({ type: String }) download?: string;

  // The page's styles beat `::slotted()`, so the space beside a marked icon is
  // taken off the badge's own padding.
  @state() private _iconStart = false;
  @state() private _iconEnd = false;

  constructor() {
    super();
    new NamingController(this, { target: () => this.renderRoot.querySelector('a') });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.dataset.slot = 'badge';
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    this.dataset.variant = this.variant;
  }

  override render() {
    const icons = `${this._iconStart ? ' icon-start' : ''}${this._iconEnd ? ' icon-end' : ''}`;
    const classes = `badge ${this.variant}${icons}`;
    const content = html`<slot @slotchange=${this._findIcons}></slot>`;

    // `== null` because removing the attribute sets the property to null.
    if (this.href == null) return html`<span part="badge" class=${classes}>${content}</span>`;
    return html`<a
      part="badge"
      class=${classes}
      href=${this.href}
      target=${this.target ?? nothing}
      rel=${this.rel ?? nothing}
      download=${this.download ?? nothing}
      >${content}</a
    >`;
  }

  private _findIcons(event: Event): void {
    const marked = (event.currentTarget as HTMLSlotElement).assignedElements({ flatten: true }).map((each) => each.getAttribute('data-icon'));
    this._iconStart = marked.includes('inline-start');
    this._iconEnd = marked.includes('inline-end');
  }
}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-badge': Badge;
  }
}
