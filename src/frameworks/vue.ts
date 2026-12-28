/**
 * Types for the elements in Vue templates. Load them once, anywhere in the
 * project:
 *
 *     import type {} from '@billy_mcdowell/shadcn-web-components/vue';
 */
import type { HTMLAttributes, VNodeRef } from 'vue';
import type { ElementOf, EventOn, EventsOf, Props, Tag } from './props.js';

type CamelCase<Name extends string> = Name extends `${infer Head}-${infer Rest}`
  ? `${Head}${Capitalize<CamelCase<Rest>>}`
  : Name;

/** Vue calls the listener of `@select-value-change` by the name `onSelectValueChange`. */
type Handlers<T extends Tag> = {
  [Name in keyof EventsOf<T> & string as `on${Capitalize<CamelCase<Name>>}`]?: (event: EventOn<T, Name>) => void;
};

export type VueProps<T extends Tag> = Omit<HTMLAttributes, keyof Props<T> | keyof Handlers<T>> &
  Props<T> &
  Handlers<T> & { ref?: VNodeRef; key?: PropertyKey };

type VueElements = { [T in Tag]: new () => ElementOf<T> & { $props: VueProps<T> } };

declare module 'vue' {
  interface GlobalComponents extends VueElements {}
}
