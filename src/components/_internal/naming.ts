/**
 * Carries names and descriptions from outside a shadow root to the element
 * inside it that assistive technology meets:
 *
 *     new NamingController(this, {
 *       target: () => this.renderRoot.querySelector('[role="dialog"]'),
 *       labelledBy: () => [this.querySelector('shadcn-dialog-title')],
 *       describedBy: () => [this.querySelector('shadcn-dialog-description')],
 *     });
 *
 * What the page says on the host wins over the component's own elements:
 * `aria-labelledby`, then `aria-label`, then `labelledBy`, then the `<label>` and
 * `shadcn-label` elements that name the host. Descriptions come from
 * `aria-describedby`, then `aria-description`, then `describedBy`. A `title` is
 * copied as it is, and `aria-controls` is pointed at the same elements.
 *
 * Form controls get this from `FormElement` and need not add it.
 */
import type { ReactiveController, ReactiveControllerHost } from 'lit';

type Elements = () => Iterable<Element | null | undefined>;

export interface NamingOptions {
  /** The element in the shadow root to name. Its ARIA naming belongs to this controller. */
  target: () => Element | null | undefined;
  /** Elements of the component that name the target when the page does not. */
  labelledBy?: Elements;
  /** Elements of the component that describe the target when the page does not. */
  describedBy?: Elements;
  /** Elements that name the target when nothing else does, not even a label. */
  fallbackLabelledBy?: Elements;
}

type ReferenceProperty = 'ariaLabelledByElements' | 'ariaDescribedByElements' | 'ariaControlsElements';
type Referencing = Element & Partial<Record<ReferenceProperty, readonly Element[] | null>>;

/** What a batch of mutations did, worked out once for everyone watching the tree. */
export interface Changes {
  /** The nodes something changed in, and all their ancestors. */
  touched: ReadonlySet<Node>;
  /** A label came or went, or points somewhere else. */
  labels: boolean;
  /** An element with an `id` came or went, or an `id` changed. */
  ids: boolean;
}

function summarize(records: MutationRecord[]): Changes {
  const touched = new Set<Node>();
  let labels = false;
  let ids = false;
  const label = 'label, shadcn-label';
  for (const record of records) {
    for (let node: Node | null = record.target; node && !touched.has(node); node = node.parentNode) touched.add(node);
    if (record.attributeName === 'for') labels = true;
    if (record.attributeName === 'id') labels = ids = true;
    for (const node of [...record.addedNodes, ...record.removedNodes]) {
      if (!(node instanceof Element)) continue;
      labels ||= node.matches(label) || node.querySelector(label) !== null;
      ids ||= node.id !== '' || node.querySelector('[id]') !== null;
    }
  }
  return { touched, labels, ids };
}

type RootListener = (changes: Changes) => void;

const roots = new WeakMap<Node, { observer: MutationObserver; listeners: Set<RootListener> }>();

/** Watches the tree `node` is in, with one observer for all who watch it. Returns how to stop. */
export function observeRoot(node: Node, listener: RootListener): () => void {
  const root = node.getRootNode();
  let watched = roots.get(root);
  if (!watched) {
    const listeners = new Set<RootListener>();
    const observer = new MutationObserver((records) => {
      const changes = summarize(records);
      listeners.forEach((each) => each(changes));
    });
    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        'id',
        'for',
        'title',
        'alt',
        'hidden',
        'value',
        'label',
        'aria-hidden',
        'aria-label',
        'aria-labelledby',
        'aria-describedby',
        'aria-description',
      ],
    });
    watched = { observer, listeners };
    roots.set(root, watched);
  }
  watched.listeners.add(listener);
  const { observer, listeners } = watched;
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    observer.disconnect();
    roots.delete(root);
  };
}

const written = new WeakMap<Element, Set<string>>();

/**
 * Sets an attribute, or with `null` removes it only if this function set it, so a
 * default written in a template survives.
 */
export function mirrorAttribute(target: Element, name: string, value: string | null): void {
  let own = written.get(target);
  if (!own) written.set(target, (own = new Set()));
  if (value !== null) {
    own.add(name);
    if (target.getAttribute(name) !== value) target.setAttribute(name, value);
  } else if (own.delete(name)) {
    target.removeAttribute(name);
  }
}

/** The elements an ARIA reference attribute on `element` points at. */
function referenced(element: Element, attribute: string, property: ReferenceProperty): Element[] {
  if (!element.hasAttribute(attribute)) return [];
  if (property in Element.prototype) return [...((element as Referencing)[property] ?? [])];
  const root = element.getRootNode() as Document | ShadowRoot;
  const ids = element.getAttribute(attribute)?.split(/\s+/).filter(Boolean) ?? [];
  return ids.flatMap((id) => root.getElementById?.(id) ?? []);
}

/**
 * Points `target` at `elements` where the browser takes element references, which
 * reach out of a shadow root but not into another one.
 */
function refer(target: Element, property: ReferenceProperty, elements: Element[]): boolean {
  if (!(property in Element.prototype)) return false;
  const element = target as Referencing;
  const current = element[property];
  if (current?.length === elements.length && elements.every((each, index) => current[index] === each)) return true;
  element[property] = elements;
  if (element[property]?.length === elements.length) return true;
  element[property] = null;
  return false;
}

const references = new WeakMap<Element, Set<ReferenceProperty>>();

function unrefer(target: Element, property: ReferenceProperty): void {
  if (references.get(target)?.delete(property)) (target as Referencing)[property] = null;
}

/** Copies a reference attribute of the host onto the target. */
function mirrorReference(host: Element, target: Element, attribute: string, property: ReferenceProperty): void {
  const elements = referenced(host, attribute, property);
  if (elements.length && refer(target, property, elements)) {
    let own = references.get(target);
    if (!own) references.set(target, (own = new Set()));
    own.add(property);
    return;
  }
  unrefer(target, property);
  mirrorAttribute(target, attribute, host.getAttribute(attribute));
}

/** The text of an element as a name would read it, leaving out `skip` and what is in it. */
export function textOf(node: Node, skip: Node, nested = false): string {
  if (node === skip) return '';
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
  if (!(node instanceof Element) || node.matches('style, script, template')) return '';
  if (nested && node.matches('[hidden], [aria-hidden="true"]')) return '';
  const own = nested ? (node.getAttribute('aria-label') ?? node.getAttribute('alt')) : null;
  if (own) return ` ${own} `;
  let children: Node[] = [...(node.shadowRoot ?? node).childNodes];
  if (node instanceof HTMLSlotElement && node.assignedNodes().length) children = node.assignedNodes();
  return children.map((child) => textOf(child, skip, true)).join('');
}

/** The `<label>` and `shadcn-label` elements that name `host`. */
function labelsOf(host: HTMLElement): Element[] {
  const native = (host as { labels?: NodeList | null }).labels ?? [];
  const root = host.getRootNode() as Element | Document | ShadowRoot;
  const pointing = host.id ? root.querySelectorAll(`shadcn-label[for="${CSS.escape(host.id)}"]`) : [];
  const wrapping = host.closest('shadcn-label');
  return [...new Set([...([...native] as Element[]), ...pointing, ...(wrapping ? [wrapping] : [])])];
}

const present = (elements: Elements | undefined): Element[] =>
  [...(elements?.() ?? [])].filter((element): element is Element => Boolean(element));

export class NamingController implements ReactiveController {
  private sources: Element[] = [];
  private stop?: () => void;

  constructor(
    private readonly host: ReactiveControllerHost & HTMLElement,
    private readonly options: NamingOptions,
  ) {
    host.addController(this);
  }

  hostConnected(): void {
    this.stop?.();
    this.stop = observeRoot(this.host, (changes) => {
      if (this.concerns(changes)) this.update();
    });
    // A moved element does not render again, but may have other labels now.
    void this.host.updateComplete.then(() => this.update());
  }

  hostDisconnected(): void {
    this.stop?.();
  }

  hostUpdated(): void {
    this.update();
  }

  private concerns({ touched, labels, ids }: Changes): boolean {
    const { host } = this;
    // A label finds an element by its id; the ARIA attributes find theirs by id.
    if (labels && host.id) return true;
    const refers = ['aria-labelledby', 'aria-describedby', 'aria-controls'].some((name) => host.hasAttribute(name));
    if (ids && refers) return true;
    return touched.has(host) || this.sources.some((source) => touched.has(source));
  }

  /** Names the target again. Only needed after a change nothing on the page shows. */
  update(): void {
    const { host } = this;
    const target = this.options.target();
    if (!target) return;

    const labelledBy = referenced(host, 'aria-labelledby', 'ariaLabelledByElements');
    const label = labelledBy.length ? '' : (host.getAttribute('aria-label')?.trim() ?? '');
    let names = labelledBy;
    if (!names.length && !label) names = present(this.options.labelledBy);
    if (!names.length && !label) names = labelsOf(host);
    if (!names.length && !label) names = present(this.options.fallbackLabelledBy);

    const describedBy = referenced(host, 'aria-describedby', 'ariaDescribedByElements');
    const description = describedBy.length ? '' : (host.getAttribute('aria-description')?.trim() ?? '');
    const descriptions = describedBy.length || description ? describedBy : present(this.options.describedBy);

    this.sources = [...names, ...descriptions];
    this.apply(target, 'ariaLabelledByElements', 'aria-label', names, label);
    this.apply(target, 'ariaDescribedByElements', 'aria-description', descriptions, description);
    mirrorAttribute(target, 'title', host.getAttribute('title'));
    mirrorReference(host, target, 'aria-controls', 'ariaControlsElements');
  }

  private apply(
    target: Element,
    property: ReferenceProperty,
    attribute: string,
    elements: Element[],
    text: string,
  ): void {
    // A wrapping label would read the control's own value into its name.
    const copy = elements.some((element) => element.contains(this.host));
    if (elements.length && !copy && refer(target, property, elements)) {
      let own = references.get(target);
      if (!own) references.set(target, (own = new Set()));
      own.add(property);
      mirrorAttribute(target, attribute, null);
      return;
    }
    unrefer(target, property);
    const copied = elements.map((element) => textOf(element, this.host)).join(' ');
    mirrorAttribute(target, attribute, (elements.length ? copied : text).replace(/\s+/g, ' ').trim() || null);
  }
}

/** The first `tag` that belongs to `host`, and not to another element like it nested inside. */
export function ownPart(host: Element, tag: string): Element | undefined {
  return [...host.querySelectorAll(tag)].find((element) => element.parentElement?.closest(host.localName) === host);
}
