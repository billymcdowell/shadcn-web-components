/**
 * Names and describes a control for the labels and fields around it. Several of
 * them can speak about one control, so what each says is collected here and
 * written once, on the control, beside whatever the page wrote there itself.
 */
import { FormControl } from '../_internal/form-control.js';
import { FormElement } from '../_internal/form-element.js';
import { textOf } from '../_internal/naming.js';

export interface Association {
  labels?: readonly Element[];
  /** Name the control only if nothing else does. */
  fallbackLabels?: readonly Element[];
  labelText?: string;
  descriptions?: readonly Element[];
  descriptionText?: string;
}

interface State {
  sources: Map<object, Association>;
  labelledBy: string | null;
  label: string | null;
  describedBy: string[];
  description: string | null;
}

const states = new WeakMap<Element, State>();
let ids = 0;

const nativeLabelable = 'button, input:not([type="hidden"]), select, textarea, meter, output, progress';

/** Whether a `<label>` could name the element: a native control or a form-associated custom element. */
export const isLabelable = (element: Element): element is HTMLElement =>
  element.matches(nativeLabelable) || (element.constructor as { formAssociated?: boolean }).formAssociated === true;

/**
 * A control with a value, which a field or an input group would rather speak
 * about than a button beside it.
 */
export function hasValue(element: Element): boolean {
  if (element.matches('button, input[type="button"], input[type="submit"], input[type="reset"], input[type="image"]')) {
    return false;
  }
  if (element.matches(nativeLabelable)) return true;
  if (!isLabelable(element)) return false;
  return element instanceof FormControl || !(element instanceof FormElement);
}

const inOrder = (elements: readonly Element[]): Element[] =>
  [...new Set(elements)].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

function idOf(element: Element): string {
  element.id ||= `shadcn-ref-${(ids += 1)}`;
  return element.id;
}

/** Whether the page holds the attribute: it is there and is not what was last written here. */
const pageHolds = (control: Element, name: string, written: string | null): boolean => {
  const value = control.getAttribute(name);
  return value !== null && value !== written;
};

/** Writes or withdraws one attribute, never touching one the page holds. Returns what is now ours. */
function put(control: Element, name: string, value: string | null, written: string | null): string | null {
  if (value !== null) {
    if (control.getAttribute(name) !== value) control.setAttribute(name, value);
  } else if (written !== null && control.getAttribute(name) === written) {
    control.removeAttribute(name);
  }
  return value;
}

function writeName(control: Element, state: State): void {
  const sources = [...state.sources.values()];
  let labels = sources.flatMap((source) => source.labels ?? []);
  const native = [...((control as HTMLInputElement).labels ?? [])];
  let text = '';
  if (!labels.length) {
    text = sources.find((source) => source.labelText)?.labelText ?? '';
    if (!text && !native.length) labels = sources.flatMap((source) => source.fallbackLabels ?? []);
  }
  if (labels.length) labels = inOrder([...native, ...labels]);

  const named =
    pageHolds(control, 'aria-labelledby', state.labelledBy) || pageHolds(control, 'aria-label', state.label);
  let labelledBy: string | null = null;
  let label: string | null = null;
  if (!named) {
    const root = control.getRootNode();
    // A native control in its own label would read its value into its name. The
    // shadcn controls see to that themselves.
    const reachable = (element: Element) =>
      element.getRootNode() === root && (control instanceof FormElement || !element.contains(control));
    if (labels.length && labels.every(reachable)) labelledBy = labels.map(idOf).join(' ');
    else label = clean(labels.map((element) => textOf(element, control)).join(' ') || text) || null;
  }
  state.labelledBy = put(control, 'aria-labelledby', labelledBy, state.labelledBy);
  state.label = put(control, 'aria-label', label, state.label);
}

function writeDescription(control: Element, state: State): void {
  const sources = [...state.sources.values()];
  const elements = inOrder(sources.flatMap((source) => source.descriptions ?? []));
  const texts = sources.flatMap((source) => source.descriptionText || []);
  const root = control.getRootNode();
  // Text that is not an element of the page cannot be pointed at, so everything is copied.
  const copy = texts.length > 0 || elements.some((element) => element.getRootNode() !== root);

  const current = control.getAttribute('aria-describedby')?.split(/\s+/).filter(Boolean) ?? [];
  const page = current.filter((id) => !state.describedBy.includes(id));
  const own = copy ? [] : elements.map(idOf).filter((id) => !page.includes(id));
  const tokens = [...page, ...own];
  if (tokens.join(' ') !== current.join(' ')) {
    if (tokens.length) control.setAttribute('aria-describedby', tokens.join(' '));
    else control.removeAttribute('aria-describedby');
  }
  state.describedBy = own;

  if (pageHolds(control, 'aria-description', state.description)) return;
  const description = copy ? clean([...elements.map((element) => textOf(element, control)), ...texts].join(' ')) : '';
  state.description = put(control, 'aria-description', description || null, state.description);
}

/** Says what `owner` knows about `control`. `null` withdraws it. */
export function associate(control: Element, owner: object, association: Association | null): void {
  let state = states.get(control);
  if (!state) {
    if (!association) return;
    state = { sources: new Map(), labelledBy: null, label: null, describedBy: [], description: null };
    states.set(control, state);
  }
  if (association) state.sources.set(owner, association);
  else state.sources.delete(owner);
  writeName(control, state);
  writeDescription(control, state);
}

const disabledWatchers = new WeakMap<Node, { observer: MutationObserver; listeners: Set<() => void> }>();

/** Calls `listener` when something in the tree `node` is in is disabled or enabled. Returns how to stop. */
export function watchDisabled(node: Node, listener: () => void): () => void {
  const root = node.getRootNode();
  let watched = disabledWatchers.get(root);
  if (!watched) {
    const listeners = new Set<() => void>();
    const observer = new MutationObserver(() => listeners.forEach((each) => each()));
    observer.observe(root, { subtree: true, attributes: true, attributeFilter: ['disabled', 'data-disabled'] });
    watched = { observer, listeners };
    disabledWatchers.set(root, watched);
  }
  const { observer, listeners } = watched;
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    observer.disconnect();
    disabledWatchers.delete(root);
  };
}

/** Disabled itself, by its fieldset, or by a group marked `data-disabled` around `element`. */
export const isMuted = (element: Element, control: Element | null): boolean =>
  Boolean(control && (control.matches(':disabled') || control.hasAttribute('disabled'))) ||
  element.parentElement?.closest('[data-disabled]:not([data-disabled="false"]), fieldset:disabled') != null;
