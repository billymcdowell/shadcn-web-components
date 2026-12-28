/**
 * Focus across shadow roots and slots. Everything here walks the flat tree, the
 * one that is rendered, so it sees slotted content and the controls inside other
 * shadow roots, such as the input of a `shadcn-input`. A closed shadow root
 * cannot be seen into.
 */

/** The focused element, followed through shadow roots. */
export function deepActiveElement(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

/** The node around this one as it is rendered: its slot, parent or shadow host. */
export function flatParent(node: Node): Node | null {
  return (node as Element).assignedSlot ?? node.parentNode ?? (node as ShadowRoot).host ?? null;
}

/** The nearest element of `type` that `node` is rendered inside, itself left out. */
export function closestOfType<T>(node: Node, type: abstract new (...args: never[]) => T): T | undefined {
  for (let each = flatParent(node); each; each = flatParent(each)) {
    if (each instanceof type) return each;
  }
  return undefined;
}

/** Whether `node` is `ancestor` or is rendered inside it. */
export function flatContains(ancestor: Node, node: Node | null | undefined): boolean {
  for (let each = node ?? null; each; each = flatParent(each)) {
    if (each === ancestor) return true;
  }
  return false;
}

function flatChildren(element: Element): Iterable<Element> {
  if (element.shadowRoot) return element.shadowRoot.children;
  if (element instanceof HTMLSlotElement) {
    const assigned = element.assignedElements();
    if (assigned.length) return assigned;
  }
  return element.children;
}

/** Every element rendered inside `container`, in the order Tab would meet them. */
export function flatDescendants(container: Element, skip: (element: Element) => boolean = () => false): Element[] {
  const found: Element[] = [];
  const visit = (element: Element) => {
    for (const child of flatChildren(element)) {
      if (skip(child)) continue;
      found.push(child);
      visit(child);
    }
  };
  visit(container);
  return found;
}

const focusable =
  'a[href], area[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, ' +
  'audio[controls], video[controls], [tabindex], [contenteditable]:not([contenteditable="false"])';

function isVisible(element: Element): boolean {
  // The first name is the older one, which Safari 17.4 still wants.
  return element.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true });
}

export function isDisabled(element: Element): boolean {
  return element.matches(':disabled');
}

/** Whether focus can land on `element` itself, not on something inside it. */
function isFocusable(element: Element): element is HTMLElement {
  if (!element.matches(focusable) || element.shadowRoot?.delegatesFocus) return false;
  return !isDisabled(element) && !element.closest('[inert]') && isVisible(element);
}

/** The elements inside `container` that Tab stops on, in order. */
export function tabbableElements(container: Element): HTMLElement[] {
  // A negative tabindex on a shadow host takes its whole shadow tree out.
  const skipped = (element: Element) =>
    element.hasAttribute('inert') || (element.shadowRoot !== null && element.getAttribute('tabindex') === '-1');
  return flatDescendants(container, skipped).filter(
    (element): element is HTMLElement => isFocusable(element) && element.tabIndex >= 0,
  );
}

/**
 * Focuses the element with `autofocus`, else the first one Tab would stop on,
 * else `fallback`.
 */
export function focusInitial(container: Element, fallback: HTMLElement, options?: FocusOptions): void {
  const all = flatDescendants(container);
  const wanted = all.find((element) => element.hasAttribute('autofocus') && isVisible(element));
  const target = wanted
    ? ([wanted, ...flatDescendants(wanted)].find(isFocusable) ?? (wanted as HTMLElement))
    : tabbableElements(container)[0];
  target?.focus(options);
  if (!target || !flatContains(target, deepActiveElement())) fallback.focus(options);
}

/** Waits until the custom elements inside `container` have rendered, so their controls exist. */
export async function rendered(container: Element): Promise<void> {
  const seen = new Set<Element>();
  for (;;) {
    const pending = flatDescendants(container).filter(
      (element) => 'updateComplete' in element && !seen.has(element),
    );
    if (!pending.length) return;
    pending.forEach((element) => seen.add(element));
    await Promise.all(pending.map((element) => (element as { updateComplete?: Promise<unknown> }).updateComplete));
  }
}

/** Focuses the first of `targets` that takes focus. */
export function focusFirstAvailable(targets: Iterable<Element | null | undefined>, options?: FocusOptions): boolean {
  for (const target of targets) {
    if (!target?.isConnected) continue;
    (target as HTMLElement).focus(options);
    if (flatContains(target, deepActiveElement())) return true;
  }
  return false;
}

/** Whether Tab treats two radios as one stop. */
function sameRadioGroup(a: Element, b: Element): boolean {
  if (!(a instanceof HTMLInputElement) || !(b instanceof HTMLInputElement)) return false;
  if (a.type !== 'radio' || b.type !== 'radio' || !a.name || a.name !== b.name) return false;
  return a.form === b.form && a.getRootNode() === b.getRootNode();
}

/**
 * Sends Tab from the last stop in `container` to the first, and Shift+Tab the
 * other way, as the dialog pattern asks. A native modal dialog would let focus
 * leave for the browser's own controls.
 */
export function wrapTab(event: KeyboardEvent, container: Element, fallback: HTMLElement): void {
  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  const stops = tabbableElements(container).filter(
    (element, _, all) => !all.some((other) => other !== element && sameRadioGroup(element, other) && (other as HTMLInputElement).checked),
  );
  const active = deepActiveElement();
  if (!stops.length) {
    event.preventDefault();
    fallback.focus();
    return;
  }
  const index = stops.findIndex((element) => element === active || (!!active && sameRadioGroup(element, active)));
  const rest = event.shiftKey ? stops.slice(0, Math.max(index, 0)) : stops.slice(index + 1);
  const atEdge = index < 0 ? active === fallback && event.shiftKey : rest.every((element) => sameRadioGroup(element, stops[index]));
  if (!atEdge) return;
  event.preventDefault();
  (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
}
