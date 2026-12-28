/**
 * Types for the elements' events in `addEventListener`. The package root brings
 * them along. With imports of single components, load them once, anywhere in the
 * project:
 *
 *     import type {} from '@billy_mcdowell/shadcn-web-components/dom';
 */
import type { EventsOf, Tag } from './props.js';

type Names = { [T in Tag]: keyof EventsOf<T> }[Tag];

/** An event that several elements fire is whichever of theirs it may be. */
type Named<Name> = { [T in Tag]: Name extends keyof EventsOf<T> ? EventsOf<T>[Name] : never }[Tag];

/** Names without a dash, such as `change`, are the browser's own. */
type ElementEvents = { [Name in Extract<Names, `${string}-${string}`>]: Named<Name> };

declare global {
  // They bubble out of shadow roots, so a page may listen on the document too.
  interface GlobalEventHandlersEventMap extends ElementEvents {}
}
