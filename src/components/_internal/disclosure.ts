/**
 * The panel that Collapsible and Accordion open and close. It animates to the
 * height of its content and then lets the content size it, so what grows later
 * is not cut off. Closed, it is `hidden="until-found"` where the browser has
 * that: out of the Tab order and the accessibility tree, but found by find in
 * page, which opens it.
 */
import { css, html, LitElement, type PropertyValues } from 'lit';
import { deepActiveElement, flatContains } from './focus.js';
import { mirrorAttribute } from './naming.js';

export const panelStyles = css`
  /* The boxes are inside, so that a closed panel leaves none behind. */
  :host {
    display: contents;
  }

  :host([hidden]) {
    display: none;
  }

  .panel {
    transition: height 200ms ease-out;
  }

  .panel[data-animating] {
    overflow: hidden;
  }

  /* Out of the flow, so a flex or grid parent leaves no gap for a closed panel. */
  .panel[hidden='until-found'] {
    position: absolute;
  }

  /* Keeps a child's margin inside, so the height measured is the height shown. */
  .content {
    display: flow-root;
  }

  @media (prefers-reduced-motion: reduce) {
    .panel {
      transition: none;
    }
  }
`;

export abstract class DisclosurePanel extends LitElement {
  private shown?: boolean;
  private generation = 0;
  private instant = false;

  /** Whether the panel should be open. */
  protected abstract get expanded(): boolean;

  /** A closed panel that cannot be opened by a user is not found by find in page. */
  protected get locked(): boolean {
    return false;
  }

  /** Find in page matched inside the closed panel. Returns whether it opens. */
  protected abstract reveal(): boolean;

  /** Takes focus when the panel closes around it. */
  protected abstract get returnFocusTo(): HTMLElement | undefined;

  /** For the role and name of the panel, if it has any. */
  protected get panelRole(): string | undefined {
    return undefined;
  }

  private get panel(): HTMLElement | null {
    return this.renderRoot.querySelector('.panel');
  }

  override render() {
    return html`<div part="panel" class="panel" @beforematch=${this.onBeforeMatch}>
      <div part="content" class="content"><slot></slot></div>
    </div>`;
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const panel = this.panel!;
    const open = this.expanded;
    this.dataset.state = panel.dataset.state = open ? 'open' : 'closed';
    if (this.panelRole) panel.setAttribute('role', this.panelRole);
    // Content-visibility hides what is in a closed panel, not the panel itself.
    mirrorAttribute(panel, 'aria-hidden', open ? null : 'true');

    if (open !== this.shown) {
      const animate = this.shown !== undefined && !this.instant;
      this.shown = open;
      void this.show(panel, open, animate);
    } else if (!open && panel.hasAttribute('hidden')) {
      this.hide(panel);
    }
    this.instant = false;
  }

  private async show(panel: HTMLElement, open: boolean, animate: boolean): Promise<void> {
    const generation = (this.generation += 1);
    const from = !animate || panel.hasAttribute('hidden') ? 0 : panel.getBoundingClientRect().height;

    if (open) {
      panel.removeAttribute('hidden');
    } else {
      const active = deepActiveElement();
      if (active && flatContains(panel, active)) this.returnFocusTo?.focus();
    }
    // Only while it closes: find in page passes over what is inert.
    panel.inert = !open;

    if (animate) {
      panel.setAttribute('data-animating', '');
      panel.style.height = `${from}px`;
      // Read, so that the transition starts from that height.
      void panel.offsetHeight;
      panel.style.height = open ? `${panel.firstElementChild!.scrollHeight}px` : '0px';
      await Promise.allSettled(panel.getAnimations().map((animation) => animation.finished));
      if (generation !== this.generation) return;
    }

    panel.removeAttribute('data-animating');
    panel.style.height = '';
    if (!open) {
      this.hide(panel);
      panel.inert = false;
    }
  }

  private hide(panel: HTMLElement): void {
    const value = !this.locked && 'onbeforematch' in HTMLElement.prototype ? 'until-found' : '';
    if (panel.getAttribute('hidden') !== value) panel.setAttribute('hidden', value);
  }

  /** The browser shows the panel after this event, then scrolls to the match. */
  private onBeforeMatch(event: Event): void {
    if (event.target !== event.currentTarget) return;
    const panel = event.currentTarget as HTMLElement;
    this.instant = true;
    if (this.reveal()) return;
    this.instant = false;
    // Refused: close it again once the browser is done with it.
    setTimeout(() => {
      if (!this.expanded) this.hide(panel);
    });
  }
}
