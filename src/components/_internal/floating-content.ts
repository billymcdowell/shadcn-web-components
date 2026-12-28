/**
 * The base of non-modal floating content: popovers, menus, tooltips, hover
 * cards and pickers. It renders a surface that `FloatingController` places
 * against the trigger, takes part in the layer stack, mirrors `data-state`,
 * `data-side` and `data-align` onto the host, and returns focus.
 *
 * A subclass says where its open state is (`root`), sets `surfaceRole`, styles
 * `.surface`, and overrides what it does differently: whether it takes focus,
 * whether focus leaving closes it, and its anchor.
 */
import { html, LitElement, nothing, type CSSResultGroup, type PropertyValues } from 'lit';
import { property } from 'lit/decorators.js';
import { deepActiveElement, flatContains, focusFirstAvailable, focusInitial, rendered } from './focus.js';
import { FloatingController, floatingStyles, type Align, type Point, type Side } from './floating.js';
import { closeLayer, openLayer, raiseAbove, removeLayer, type DismissReason, type Layer } from './layers.js';
import type { OpenChangeReason, OverlayRoot } from './overlay-root.js';

/** The element around this one as it is rendered: its slot, parent or shadow host. */
function flatParent(element: Element): Element | null {
  const root = element.getRootNode();
  return element.assignedSlot ?? element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

export abstract class FloatingContent extends LitElement {
  static override styles: CSSResultGroup = floatingStyles;

  /** The side of the trigger to open on. It flips when there is no room. */
  @property({ type: String }) side: Side = 'bottom';

  /** How the content lines up along that side. `start` and `end` follow the text direction. */
  @property({ type: String }) align: Align = 'center';

  /** Distance from the trigger in pixels. */
  @property({ type: Number, attribute: 'side-offset' }) sideOffset = 4;

  /** Shift along the side in pixels. */
  @property({ type: Number, attribute: 'align-offset' }) alignOffset = 0;

  /** Room kept between the content and the edges of the viewport, in pixels. */
  @property({ type: Number, attribute: 'collision-padding' }) collisionPadding = 5;

  private readonly floating: FloatingController;
  private readonly layer: Layer;
  private opener: Element | null = null;

  constructor() {
    super();
    this.floating = new FloatingController(this, {
      surface: () => this.surface,
      anchor: () => this.anchor,
      position: () => this,
      arrow: () => this.renderRoot.querySelector<HTMLElement>('.arrow'),
      placed: () => this.mirrorState(),
    });
    const content = () => this;
    this.layer = {
      element: this,
      modal: false,
      get dismissOnFocusOut() {
        return content().dismissOnFocusOut;
      },
      surface: () => this.surface,
      triggers: () => this.root?.triggers ?? [],
      dismiss: (reason) => this.dismiss(reason),
      closeWithParent: (reason) => this.closeWithParent(reason),
      restack: () => this.floating.restack(),
    };
  }

  /** The element that holds the open state. */
  protected abstract get root(): OverlayRoot | undefined;

  /** The ARIA role of the surface. */
  protected readonly surfaceRole?: string;

  /** Whether focus moves into the content when it opens, and back when it closes. */
  protected get takesFocus(): boolean {
    return false;
  }

  /** Whether focus that is still in the content goes back when it closes. */
  protected get returnsFocus(): boolean {
    return this.takesFocus;
  }

  /** Whether focus moving elsewhere closes it. */
  protected get dismissOnFocusOut(): boolean {
    return false;
  }

  /**
   * What the content is placed against: the trigger's control, or a point.
   * Without a trigger, the nearest ancestor that has a box, since the root has none.
   */
  protected get anchor(): Element | Point | null {
    const trigger = this.root?.triggers[0];
    if (trigger) return trigger.control;
    let element = flatParent(this);
    while (element && element.getClientRects().length === 0) element = flatParent(element);
    return element;
  }

  /** The element in the shadow root that floats. */
  protected get surface(): HTMLElement | null {
    return this.renderRoot.querySelector('.surface');
  }

  override connectedCallback(): void {
    super.connectedCallback();
    // Shown again after a move: removal took it out of the top layer.
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    removeLayer(this.layer);
  }

  protected override updated(changed: PropertyValues): void {
    super.updated(changed);
    const root = this.root;
    if (root) root.contentElement = this;
    // An update that was pending when it was removed: it must not go back on the stack of layers.
    if (!this.isConnected) return;
    const open = root?.open === true;
    if (open && this.floating.state !== 'open') void this.show();
    else if (!open && this.floating.state === 'open') void this.hide();
    else if (open) void this.floating.update();
  }

  private mirrorState(): void {
    const { surface } = this;
    for (const name of ['state', 'side', 'align']) {
      const value = surface?.dataset[name];
      if (value) this.dataset[name] = value;
    }
  }

  private async show(): Promise<void> {
    const reopened = this.floating.state === 'closing';
    if (!reopened) this.opener = deepActiveElement();
    openLayer(this.layer, this.opener);
    const shown = this.floating.show();
    raiseAbove(this.layer);
    this.mirrorState();
    if (!(await shown)) return;
    if (!this.takesFocus) return;
    await rendered(this);
    const { surface } = this;
    // Something in the content may have taken focus itself.
    const active = deepActiveElement();
    if (this.floating.state !== 'open' || !surface || (active !== surface && flatContains(surface, active))) return;
    this.takeFocus(surface);
  }

  /** Moves focus in once it has opened: to `autofocus`, the first Tab stop or the surface. */
  protected takeFocus(surface: HTMLElement): void {
    focusInitial(surface, surface, { preventScroll: true });
  }

  private async hide(): Promise<void> {
    const reason = this.root?.changeReason;
    closeLayer(this.layer, reason);
    // Not modal, so focus can go back at once, while the content fades.
    if (this.returnsFocus) this.returnFocus(reason);
    const hidden = this.floating.hide();
    this.mirrorState();
    await hidden;
  }

  /** @internal Where neither its side nor the opposite one has room for it. */
  get mayGoBeside(): boolean {
    return true;
  }

  /** Puts focus back where it came from, if it is still in here. */
  protected returnFocus(reason: OpenChangeReason | undefined): void {
    const active = deepActiveElement();
    const inside = !!active && flatContains(this, active);
    // A press or a focus move elsewhere has already chosen where focus goes.
    const asked =
      reason === 'escape-key' || reason === 'close-press' || reason === 'item-press' || reason === 'trigger-press';
    if (!inside && !(asked && (active === null || active === document.body))) return;
    focusFirstAvailable(this.root?.focusTargets(this.opener) ?? [this.opener], { preventScroll: true });
  }

  /** The user asked for it to close. */
  protected dismiss(reason: DismissReason): void {
    this.root?.requestOpenChange(false, reason);
  }

  private closeWithParent(reason?: OpenChangeReason): void {
    if (reason) this.root?.requestOpenChange(false, reason, { cancelable: false });
    else if (this.root) this.root.open = false;
  }

  /** What goes on the surface. */
  protected renderSurface(): unknown {
    return html`<slot></slot>`;
  }

  override render() {
    return html`<div
      part="content"
      class="surface"
      popover="manual"
      tabindex="-1"
      role=${this.surfaceRole ?? nothing}
    >
      ${this.renderSurface()}
    </div>`;
  }
}
