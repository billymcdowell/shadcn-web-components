import { ContextConsumer, createContext } from '@lit/context';
import type { LitElement, ReactiveController } from 'lit';
import { mirrorAttribute } from '../_internal/naming.js';
import type { SidebarMenuItem } from './menu.js';
import type { SidebarProvider } from './provider.js';
import type { Sidebar } from './sidebar.js';

// A new object for each change, so that the parts render again.
export interface ProviderState {
  provider: SidebarProvider;
}

export interface SidebarState {
  sidebar: Sidebar;
  /** Collapsed to the rail of icons. */
  icons: boolean;
  /** The edge it is on, as it looks. */
  side: 'left' | 'right';
}

export interface MenuItemState {
  item: SidebarMenuItem;
  size: 'default' | 'sm' | 'lg';
  hasAction: boolean;
  /** The button is active or under the pointer, so it has the accent behind it. */
  accented: boolean;
}

export const providerContext = createContext<ProviderState>(Symbol('shadcn-sidebar-provider'));
export const sidebarContext = createContext<SidebarState>(Symbol('shadcn-sidebar'));
export const menuItemContext = createContext<MenuItemState>(Symbol('shadcn-sidebar-menu-item'));

/**
 * Tells a part about its sidebar, and marks it with `data-collapsible="icon"`
 * while that is a rail of icons.
 */
export class SidebarController implements ReactiveController {
  private readonly consumer: ContextConsumer<typeof sidebarContext, LitElement>;

  constructor(private readonly host: LitElement) {
    this.consumer = new ContextConsumer(host, { context: sidebarContext, subscribe: true });
    host.addController(this);
  }

  get state(): SidebarState | undefined {
    return this.consumer.value;
  }

  hostUpdate(): void {
    mirrorAttribute(this.host, 'data-collapsible', this.state?.icons ? 'icon' : null);
  }
}
