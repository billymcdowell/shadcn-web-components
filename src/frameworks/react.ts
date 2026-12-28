/**
 * Types for the elements in JSX, for React 19. Load them once, anywhere in the
 * project:
 *
 *     import type {} from '@billy_mcdowell/shadcn-web-components/react';
 */
import type { DetailedHTMLProps, HTMLAttributes } from 'react';
import type { ElementOf, EventOn, EventsOf, Props, Tag } from './props.js';

type NativeProps<T extends Tag> = DetailedHTMLProps<HTMLAttributes<ElementOf<T>>, ElementOf<T>>;

/** React listens to `onselect-value-change` for an event called `select-value-change`. */
type Handlers<T extends Tag> = {
  [Name in keyof EventsOf<T> & string as Name extends 'input' | 'change' ? never : `on${Name}`]?:
    | ((event: EventOn<T, Name>) => void)
    | undefined;
};

export type ReactProps<T extends Tag> = Omit<NativeProps<T>, keyof Props<T>> & Props<T> & Handlers<T>;

type ReactElements = { [T in Tag]: ReactProps<T> };

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements extends ReactElements {}
  }
}
