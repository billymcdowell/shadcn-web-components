---
"@billy_mcdowell/shadcn-web-components": patch
---

On a touch screen, an item of Context Menu, Dropdown Menu, Menubar, Select, Combobox and Command now lights up while your finger is on it. The highlight goes away if you scroll or slide off instead.

Holding a menu item, a button or another control in Safari no longer selects its text, which could keep the press from choosing anything. Safari before 27.3 needs `-webkit-user-select` for this, and it is now set everywhere the library sets `user-select`.
