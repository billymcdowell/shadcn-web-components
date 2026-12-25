/**
 * Types for the elements in Svelte 5 templates. Load them once, anywhere in the
 * project:
 *
 *     import type {} from '@billy_mcdowell/shadcn-web-components/svelte';
 */
import type { HTMLAttributes } from 'svelte/elements';
import type { ElementOf, EventOn, EventsOf, Props, Tag } from './props.js';

type Handlers<T extends Tag> = {
  [Name in keyof EventsOf<T> & string as `on${Name}`]?: ((event: EventOn<T, Name>) => void) | undefined;
};

export type SvelteProps<T extends Tag> = Omit<HTMLAttributes<ElementOf<T>>, keyof Props<T> | keyof Handlers<T>> &
  Props<T> &
  Handlers<T>;

type SvelteElements = { [T in Tag]: SvelteProps<T> };

declare module 'svelte/elements' {
  interface SvelteHTMLElements extends SvelteElements {}
}
