/**
 * The one stack of everything that is open, modal or floating, in the order it
 * is painted. It decides which layer Escape, a press outside and a focus move
 * reach, and which layers were opened from which.
 *
 * To open: `openLayer(layer, opener)`, show the element in the browser's top
 * layer, then `raiseAbove(layer)`. To close: `closeLayer(layer)`, which closes
 * what was opened from it. When the element leaves the page: `removeLayer`.
 *
 * A layer is never closed by the stack. It is asked, through `dismiss`, and may
 * refuse.
 */
import { isComposing } from './composing.js';
import { flatContains } from './focus.js';
import type { OpenChangeReason } from './overlay-root.js';

export type DismissReason = Extract<OpenChangeReason, 'escape-key' | 'outside-press' | 'focus-out'>;

export interface Layer {
  /** The element whose rendered tree is the layer's content. */
  readonly element: HTMLElement;
  /** Modal layers make the rest of the page inert. */
  readonly modal: boolean;
  /** Whether focus moving elsewhere dismisses it. */
  readonly dismissOnFocusOut?: boolean;
  /** The element a press has to be in to count as inside. */
  surface(): Element | null | undefined;
  /** Elements that open and close it. A press or focus on one counts as inside. */
  triggers(): Iterable<Element>;
  /** The user asked for it to close. */
  dismiss(reason: DismissReason): void;
  /** A layer it was opened from has closed. `reason` is absent when a script closed that one. */
  closeWithParent(reason?: OpenChangeReason): void;
  /** Puts its element back on top of the browser's top layer, after a lower one was shown. */
  restack(): void;
  /** The stack changed. */
  stackChanged?(): void;
}

const stack: Layer[] = [];
const parents = new Map<Layer, Layer>();

const isBelowModal = (index: number) => stack.slice(index + 1).some((layer) => layer.modal);

/** Whether a modal layer is open underneath `layer`. */
export function hasModalBelow(layer: Layer): boolean {
  return stack.slice(0, Math.max(stack.indexOf(layer), 0)).some((each) => each.modal);
}

export function topLayer(): Layer | undefined {
  return stack[stack.length - 1];
}

const watchers = new Set<() => void>();

/** Calls `listener` whenever a layer opens or closes, for what is not a layer. Returns how to stop. */
export function watchLayers(listener: () => void): () => void {
  watchers.add(listener);
  return () => watchers.delete(listener);
}

/** The content element of the topmost modal, which everything else is inert behind. */
export function topModalElement(): HTMLElement | undefined {
  return [...stack].reverse().find((layer) => layer.modal)?.element;
}

function notify(): void {
  [...stack].forEach((layer) => layer.stackChanged?.());
  watchers.forEach((listener) => listener());
}

/** What belongs to the page as a whole, such as toasts. */
const bystanders = new Set<Element>();

/**
 * A press or a focus move on `element` closes nothing: it is neither in any
 * layer nor outside one. Returns how to stop.
 */
export function keepLayersOpenFor(element: Element): () => void {
  bystanders.add(element);
  return () => bystanders.delete(element);
}

const isBystander = (path: EventTarget[]) => path.some((node) => bystanders.has(node as Element));

/** Whether `node` is in the layer, on one of its triggers, or in a layer opened from it. */
function isWithin(layer: Layer, node: Node): boolean {
  if (flatContains(layer.element, node)) return true;
  if ([...layer.triggers()].some((trigger) => flatContains(trigger, node))) return true;
  return stack.some((child) => parents.get(child) === layer && isWithin(child, node));
}

/** Adds `layer` on top, or underneath any open layer that is inside it. */
export function openLayer(layer: Layer, opener?: Element | null): void {
  if (stack.includes(layer)) return;
  let index = stack.findIndex((other) => flatContains(layer.element, other.element));
  if (index < 0) index = stack.length;

  // The topmost layer underneath that holds this one, its trigger or what opened it.
  const origins = [layer.element, ...layer.triggers(), opener];
  for (let below = index - 1; below >= 0; below -= 1) {
    const other = stack[below];
    if (!origins.some((node) => node && flatContains(other.element, node))) continue;
    parents.set(layer, other);
    break;
  }
  for (const inside of stack.slice(index)) {
    const parent = parents.get(inside);
    if (!parent || !flatContains(layer.element, parent.element)) {
      if (flatContains(layer.element, inside.element)) parents.set(inside, layer);
    }
  }

  stack.splice(index, 0, layer);
  if (stack.length === 1) listen(true);
  notify();
}

/** Keeps the layers above `layer` painted above it, once it has been shown. */
export function raiseAbove(layer: Layer): void {
  const index = stack.indexOf(layer);
  if (index >= 0) stack.slice(index + 1).forEach((above) => above.restack());
}

function forget(layer: Layer): boolean {
  const index = stack.indexOf(layer);
  if (index < 0) return false;
  stack.splice(index, 1);
  return true;
}

function reparent(layer: Layer): void {
  const parent = parents.get(layer);
  for (const child of stack.filter((each) => parents.get(each) === layer)) {
    if (parent) parents.set(child, parent);
    else parents.delete(child);
  }
}

function settle(layer: Layer): void {
  parents.delete(layer);
  if (!stack.length) listen(false);
  notify();
}

/** Takes `layer` out because it left the page. Its children look after themselves. */
export function removeLayer(layer: Layer): void {
  if (!forget(layer)) return;
  reparent(layer);
  settle(layer);
}

/**
 * Takes `layer` out because it closed, and closes what was opened from it. A
 * modal opened from it but written outside it stays open.
 */
export function closeLayer(layer: Layer, reason?: OpenChangeReason): void {
  if (!forget(layer)) return;
  const children = stack.filter((each) => parents.get(each) === layer);
  for (const child of children.reverse()) {
    if (child.modal && !flatContains(layer.element, child.element)) continue;
    closeLayer(child, reason);
    child.closeWithParent(reason);
  }
  reparent(layer);
  settle(layer);
}

// --- What reaches the layers --------------------------------------------------

/** An Escape press is being handled, so a `cancel` event is its doing. */
let escaping = false;

export const isEscaping = (): boolean => escaping;

function onKeyDownFirst(event: KeyboardEvent): void {
  // A press in progress that never saw its release must not hide focus moves.
  press = null;
  if (event.key !== 'Escape' || !stack.some((layer) => layer.modal)) return;
  escaping = true;
  setTimeout(() => (escaping = false));

  // Something that stops the event keeps it from this module, but the browser
  // would still close the native dialog. Stopping it claims the key.
  const { stopPropagation, stopImmediatePropagation } = event;
  event.stopPropagation = () => {
    event.preventDefault();
    stopPropagation.call(event);
  };
  event.stopImmediatePropagation = () => {
    event.preventDefault();
    stopImmediatePropagation.call(event);
  };
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  const composing = isComposing(event);
  // Cancels the browser's own close request, which does not know this order.
  if (!composing || stack.some((layer) => layer.modal)) event.preventDefault();
  if (!composing) topLayer()?.dismiss('escape-key');
}

interface Press {
  path: EventTarget[];
  open: Layer[];
  primary: boolean;
}

let press: Press | null = null;

const isOn = (layer: Layer, path: EventTarget[]) => {
  const surface = layer.surface();
  return (!!surface && path.includes(surface)) || [...layer.triggers()].some((trigger) => path.includes(trigger));
};

function onPointerDown(event: PointerEvent): void {
  const path = event.composedPath();
  // A press on a scrollbar of a modal's overlay scrolls; it is not a press outside.
  const target = path[0];
  if (target instanceof HTMLDialogElement) {
    const start = target.getBoundingClientRect().left + target.clientLeft;
    if (event.clientX < start || event.clientX >= start + target.clientWidth) return;
  }
  if (isBystander(path)) {
    press = null;
    return;
  }
  press = { path, open: [...stack], primary: event.button === 0 };
  // A secondary press often has no release: the context menu takes it.
  if (!press.primary) dismissOutside(press, path);
}

/** A press is judged when released, so a drag that starts inside closes nothing. */
function onPointerUp(event: PointerEvent): void {
  const down = press;
  press = null;
  if (down?.primary) dismissOutside(down, event.composedPath());
}

function onPointerCancel(): void {
  press = null;
}

function dismissOutside({ path, open, primary }: Press, release: EventTarget[]): void {
  const layers = open.filter((layer) => stack.includes(layer));
  let inside = -1;
  let modal = -1;
  layers.forEach((layer, index) => {
    if (isOn(layer, path) || isOn(layer, release)) inside = index;
    if (layer.modal) modal = index;
  });

  const floating = layers.slice(Math.max(inside, modal) + 1);
  if (floating.length) {
    floating.reverse().forEach((layer) => stack.includes(layer) && layer.dismiss('outside-press'));
    return;
  }
  // One press closes at most one modal, and only from its own overlay.
  if (inside >= modal || !primary) return;
  const top = layers[modal];
  if (path.includes(top.element) && release.includes(top.element)) top.dismiss('outside-press');
}

function onFocusIn(event: FocusEvent): void {
  // While the pointer is down, the press decides.
  if (press) return;
  const target = event.composedPath()[0];
  if (!(target instanceof Node) || isBystander(event.composedPath())) return;
  for (const layer of [...stack].reverse()) {
    const index = stack.indexOf(layer);
    if (index < 0 || layer.modal || !layer.dismissOnFocusOut || isBelowModal(index)) continue;
    if (!isWithin(layer, target)) layer.dismiss('focus-out');
  }
}

let listening: AbortController | undefined;

function listen(on: boolean): void {
  listening?.abort();
  listening = undefined;
  press = null;
  if (!on) return;
  listening = new AbortController();
  const { signal } = listening;
  const capture = { capture: true, signal };
  window.addEventListener('keydown', onKeyDownFirst, capture);
  window.addEventListener('keydown', onKeyDown, { signal });
  window.addEventListener('pointerdown', onPointerDown, capture);
  window.addEventListener('pointerup', onPointerUp, capture);
  window.addEventListener('pointercancel', onPointerCancel, capture);
  window.addEventListener('focusin', onFocusIn, capture);
}
