---
"@billy_mcdowell/shadcn-web-components": major
---

Theming follows current shadcn, and tokens set on your page now reach components.

**The page is light by default.** It was dark. To keep a dark page dark, add
`class="dark"` or `data-theme="dark"` to `<html>`:

```html
<html lang="en" class="dark">
```

`.dark`, `.light` and `data-theme` now work on any element and its subtree, at any
depth, not only on the root. Any element that already has a `dark` or `light`
class or a `data-theme` of `dark` or `light` is themed. The operating system
setting is not followed on its own.

**Components need `tokens.css` for their scales as well as their colours.** They
no longer declare spacing, radius, type, shadow or transition tokens on
themselves. If you did not load `styles/tokens.css`, load it now.

**Your overrides now apply.** A token such as `--font-sans`, `--spacing-4` or
`--shadow-md` set on `:root` or a container used to be ignored inside components.
Check for values you set before that had no effect. `--calendar-cell-size` can
now be set on a container too.

**Radius steps are multiples of `--radius`.** At the default `0.625rem`, `sm` is
6px, `md` 8px, `lg` 10px, `xl` 14px and `2xl` 18px (they were 6, 8, 10, 14 and
18px, so only a changed `--radius` looks different). `3xl` and `4xl` are new. If
a stylesheet sets `--radius` on an element that is not `:root` or themed, add
`data-theme="inherit"` to that element.

Other changes to the tokens:

- Dark `--popover` and `--accent` are darker, and dark `--sidebar-ring` is lighter.
- `--font-sans` starts with Geist and `--font-mono` with Geist Mono. No font is
  loaded, so nothing changes unless your page provides them.
- `--shadow-sm` is a little stronger.
- New: `--transition-faster`, `--spacing-0-5`, `--spacing-2-5`, `--spacing-3-5`,
  `--spacing-7` and `--spacing-9`.
- Under reduced motion the transition tokens stay at zero even if your
  stylesheet sets them on `:root`.
- `--destructive-foreground` is deprecated.

Deprecated in `./styles`: `tokens` and `tokensBase`. They still work in your own
Lit components, but they override the page's tokens there.

Right-to-left layouts are better in Accordion, Breadcrumb, Button Group, Combobox,
Command, Context Menu, Data Table, Date Picker, Dialog, Dropdown Menu, Input
Group, Input OTP, Menubar, Native Select, Pagination, Progress, Select, Sidebar,
Switch, Table, Toggle Group and Typography. Positioned menus and overlays and
the Slider are not mirrored yet.

The library needs Chrome or Edge 123, Firefox 121 or Safari 17.5, or newer. The
README listed older versions, which the components did not work fully in.

Also fixed: Combobox text has its padding, and the coloured Sonner toasts are
readable on a light page.
