/**
 * For a part that takes a context from an element of another file, which a page
 * may load later, or never.
 *
 * A consumer asks for its context once, when it connects. If the element that
 * provides it is on the page but not registered yet, nobody answers, and Lit does
 * not ask again. While such an element is awaited, a `ContextRoot` remembers the
 * requests, and repeats them when it starts.
 */
import { ContextRoot } from '@lit/context';

const awaited = new Set<string>();
let root: ContextRoot | undefined;

/** Call it beside the import of the context, with the tag of the element that provides it. */
export function awaitProvider(tag: string): void {
  if (typeof document === 'undefined' || customElements.get(tag) || awaited.has(tag)) return;
  awaited.add(tag);
  root ??= new ContextRoot();
  if (awaited.size === 1) root.attach(document.documentElement);
  void customElements.whenDefined(tag).then(() => {
    awaited.delete(tag);
    if (!awaited.size) root!.detach(document.documentElement);
  });
}
