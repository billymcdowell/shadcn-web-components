/**
 * Dropdown Menu: the menu engine of `_internal/menu.ts` under its own tags.
 * Behaviour and look live there; this file has the names and what they document.
 */
import { css, type CSSResultGroup } from 'lit';
import { customElement, defineElements } from '../_internal/define.js';
import {
  MenuCheckboxItem,
  MenuGroup,
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSubTrigger,
  type CheckedChangeDetail,
  type MenuItemVariant,
  type ValueChangeDetail,
} from '../_internal/menu-items.js';
import { MenuContent, menuContentStyles, MenuRoot, MenuSubContent, MenuSubRoot, MenuTrigger } from '../_internal/menu.js';
import type { OpenChangeDetail, OpenChangeReason } from '../_internal/overlay-root.js';

export type { CheckedChangeDetail, MenuItemVariant, OpenChangeDetail, OpenChangeReason, ValueChangeDetail };

/**
 * Holds the open state of a menu of commands or choices. It has no box of its
 * own.
 *
 * Setting `open` from a script fires nothing. A user action fires
 * `dropdown-menu-open-change` first, on this element; `preventDefault()` keeps
 * the menu as it is.
 *
 * The menu is not modal: the page still scrolls and the menu follows its
 * trigger.
 *
 * @element shadcn-dropdown-menu
 *
 * @slot - The trigger and the content.
 *
 * @fires {CustomEvent<OpenChangeDetail>} dropdown-menu-open-change - Before a
 * user action opens or closes it. Cancelable. Detail `{ open, reason }`, where
 * `reason` is `trigger-press`, `item-press`, `escape-key`, `outside-press` or
 * `focus-out`.
 */
@customElement('shadcn-dropdown-menu')
export class DropdownMenu extends MenuRoot {
  readonly menuName = 'dropdown-menu';
}

/**
 * Opens and closes its menu. Wrap your own control, such as a `shadcn-button`,
 * or put text in it and it becomes the button itself. Down opens the menu at its
 * first item and Up at its last.
 *
 * @element shadcn-dropdown-menu-trigger
 *
 * @slot - The control, or its label.
 */
@customElement('shadcn-dropdown-menu-trigger')
export class DropdownMenuTrigger extends MenuTrigger {}

/**
 * The floating menu, anchored to the trigger and named by it; an `aria-label`
 * on this element wins. It is in the browser's top layer, so no ancestor clips
 * it, and it scrolls when there is more than fits.
 *
 * `side` (default `bottom`), `align` (default `start`), `side-offset` (default
 * 4), `align-offset` and `collision-padding` place it.
 *
 * @element shadcn-dropdown-menu-content
 *
 * @slot - Items, groups, labels, separators and submenus.
 *
 * @csspart content - The panel. Style this, not the element.
 *
 * @cssprop --available-width - Set on the panel: room to the viewport's edge.
 * @cssprop --available-height - Set on the panel: room to the viewport's edge.
 * @cssprop --anchor-width - Set on the panel: width of the trigger.
 * @cssprop --anchor-height - Set on the panel: height of the trigger.
 * @cssprop --transform-origin - Set on the panel: the point nearest the trigger.
 */
@customElement('shadcn-dropdown-menu-content')
export class DropdownMenuContent extends MenuContent {
  static override styles: CSSResultGroup = [
    ...menuContentStyles,
    css`
      .surface {
        width: var(--anchor-width);
      }
    `,
  ];
}

/**
 * A set of related items, named by the `shadcn-dropdown-menu-label` in it.
 *
 * @element shadcn-dropdown-menu-group
 *
 * @slot - A label and items.
 */
@customElement('shadcn-dropdown-menu-group')
export class DropdownMenuGroup extends MenuGroup {}

/**
 * A heading in the menu. Inside a group it names the group.
 *
 * @element shadcn-dropdown-menu-label
 *
 * @slot - Label text.
 *
 * @csspart label - The box around the text.
 */
@customElement('shadcn-dropdown-menu-label')
export class DropdownMenuLabel extends MenuLabel {}

/**
 * A command, or with `href` a link. Choosing it fires `dropdown-menu-select` and
 * closes the menu.
 *
 * @element shadcn-dropdown-menu-item
 *
 * @fires {CustomEvent} dropdown-menu-select - It was chosen. Cancelable:
 * `preventDefault()` keeps the menu open. It does not stop a link.
 * @fires select - Deprecated: use `dropdown-menu-select`.
 *
 * @slot - Text, with an optional icon before it and a
 * `shadcn-dropdown-menu-shortcut` after it.
 * @slot shortcut - Deprecated: use `shadcn-dropdown-menu-shortcut`.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-dropdown-menu-item')
export class DropdownMenuItem extends MenuItem {}

/**
 * An item that is on or off. It keeps the menu open unless `close-on-click` is
 * set.
 *
 * @element shadcn-dropdown-menu-checkbox-item
 *
 * @fires {CustomEvent<CheckedChangeDetail>} dropdown-menu-checked-change -
 * Before a user action changes it. Cancelable. Detail `{ checked }`.
 * @fires {CustomEvent} dropdown-menu-select - It was chosen. Cancelable.
 * @fires change - Deprecated: use `dropdown-menu-checked-change`. Does not
 * bubble. Detail `{ checked }`.
 *
 * @slot - Item text.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-dropdown-menu-checkbox-item')
export class DropdownMenuCheckboxItem extends MenuCheckboxItem {}

/**
 * Items of which one is chosen. `value` is the chosen item's.
 *
 * @element shadcn-dropdown-menu-radio-group
 *
 * @fires {CustomEvent<ValueChangeDetail>} dropdown-menu-value-change - Before a
 * user action changes it. Cancelable. Detail `{ value }`.
 *
 * @slot - A label and radio items.
 */
@customElement('shadcn-dropdown-menu-radio-group')
export class DropdownMenuRadioGroup extends MenuRadioGroup {}

/**
 * One choice of a radio group. It keeps the menu open unless `close-on-click` is
 * set.
 *
 * @element shadcn-dropdown-menu-radio-item
 *
 * @fires {CustomEvent} dropdown-menu-select - It was chosen. Cancelable.
 *
 * @slot - Item text.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-dropdown-menu-radio-item')
export class DropdownMenuRadioItem extends MenuRadioItem {}

/**
 * A line between sets of items.
 *
 * @element shadcn-dropdown-menu-separator
 *
 * @csspart separator - The line.
 */
@customElement('shadcn-dropdown-menu-separator')
export class DropdownMenuSeparator extends MenuSeparator {}

/**
 * The keys that run an item's action, shown at its end. It binds nothing.
 *
 * @element shadcn-dropdown-menu-shortcut
 *
 * @slot - The keys.
 *
 * @csspart shortcut - The text.
 */
@customElement('shadcn-dropdown-menu-shortcut')
export class DropdownMenuShortcut extends MenuShortcut {}

/**
 * A submenu: put a `shadcn-dropdown-menu-sub-trigger` and a
 * `shadcn-dropdown-menu-sub-content` in it.
 *
 * @element shadcn-dropdown-menu-sub
 *
 * @fires {CustomEvent<OpenChangeDetail>} dropdown-menu-sub-open-change - Before
 * a user action opens or closes it. Cancelable unless the whole menu is closing.
 * Detail `{ open, reason }`; `reason` can also be `trigger-hover` or
 * `close-press` (the arrow key that goes back).
 *
 * @slot - The sub trigger and the sub content.
 */
@customElement('shadcn-dropdown-menu-sub')
export class DropdownMenuSub extends MenuSubRoot {}

/**
 * The item that opens a submenu: on press, on Enter, Space or the arrow towards
 * the submenu, and when the pointer rests on it.
 *
 * @element shadcn-dropdown-menu-sub-trigger
 *
 * @slot - Item text, with an optional icon before it.
 *
 * @csspart item - The element with the role, which has the background.
 */
@customElement('shadcn-dropdown-menu-sub-trigger')
export class DropdownMenuSubTrigger extends MenuSubTrigger {}

/**
 * The submenu's panel, named by the sub trigger. It opens towards inline end and
 * flips where there is no room. `side`, `align`, `side-offset` (default 0) and
 * `align-offset` (default -3) place it.
 *
 * @element shadcn-dropdown-menu-sub-content
 *
 * @slot - Items, groups, labels, separators and submenus.
 *
 * @csspart content - The panel.
 */
@customElement('shadcn-dropdown-menu-sub-content')
export class DropdownMenuSubContent extends MenuSubContent {}

defineElements();

declare global {
  interface HTMLElementTagNameMap {
    'shadcn-dropdown-menu': DropdownMenu;
    'shadcn-dropdown-menu-trigger': DropdownMenuTrigger;
    'shadcn-dropdown-menu-content': DropdownMenuContent;
    'shadcn-dropdown-menu-group': DropdownMenuGroup;
    'shadcn-dropdown-menu-label': DropdownMenuLabel;
    'shadcn-dropdown-menu-item': DropdownMenuItem;
    'shadcn-dropdown-menu-checkbox-item': DropdownMenuCheckboxItem;
    'shadcn-dropdown-menu-radio-group': DropdownMenuRadioGroup;
    'shadcn-dropdown-menu-radio-item': DropdownMenuRadioItem;
    'shadcn-dropdown-menu-separator': DropdownMenuSeparator;
    'shadcn-dropdown-menu-shortcut': DropdownMenuShortcut;
    'shadcn-dropdown-menu-sub': DropdownMenuSub;
    'shadcn-dropdown-menu-sub-trigger': DropdownMenuSubTrigger;
    'shadcn-dropdown-menu-sub-content': DropdownMenuSubContent;
  }
}
