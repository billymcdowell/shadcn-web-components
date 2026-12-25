import type { DataTableColumn, DataTableRowAction } from '../index.js';
import type { ElementTypes } from './elements.js';

export type Tag = keyof ElementTypes;
export type ElementOf<T extends Tag> = ElementTypes[T]['element'];
export type EventsOf<T extends Tag> = ElementTypes[T]['events'];

/**
 * An attribute for a boolean that is on unless the attribute says `"false"`.
 * The property takes `false` itself: `showCloseButton={false}`.
 */
export type OnByDefault = true | '' | 'true' | 'false';

/** What an attribute can hold for a property of type `Value`. */
export type AttributeOf<Value> = [NonNullable<Value>] extends [boolean]
  ? true | ''
  : NonNullable<Value> extends number
    ? number | `${number}`
    : Extract<Value, string | number>;

/** Markup has no way to say what type a data table's rows have, so it takes any. */
interface AnyRows {
  data: object[];
  columns: DataTableColumn<never>[];
  rowActions: DataTableRowAction[] | ((row: never) => DataTableRowAction[]) | undefined;
}

type PropertyOf<T extends Tag, Name> = T extends 'shadcn-data-table'
  ? Name extends keyof AnyRows
    ? AnyRows[Name]
    : OwnProperty<T, Name>
  : OwnProperty<T, Name>;

type OwnProperty<T extends Tag, Name> = Name extends keyof ElementOf<T> ? ElementOf<T>[Name] : never;

/**
 * What markup can set on an element. A name such as `showCloseButton` sets the
 * property, and `show-close-button` the attribute.
 */
export type Props<T extends Tag> = {
  [Name in ElementTypes[T]['properties']]?: PropertyOf<T, Name> | undefined;
} & {
  [Name in keyof ElementTypes[T]['attributes']]?: ElementTypes[T]['attributes'][Name] | undefined;
};

/** An event as its handler on the element sees it. */
export type EventOn<T extends Tag, Name extends keyof EventsOf<T>> = EventsOf<T>[Name] & {
  readonly currentTarget: ElementOf<T>;
};
