---
"@billy_mcdowell/shadcn-web-components": minor
---

**Breaking.** Carousel, Chart and Data Table now have the current shadcn look and behaviour.

**New**

- Carousel: `align`, `autoplay` with `autoplay-delay` and
  `shadcn-carousel-autoplay`, mouse dragging, slides of any width, reading and
  setting `index` from a script, `count`, `canScrollPrevious`, `canScrollNext`,
  `scrollToSlide()`, and a cancelable `carousel-value-change`.
- Chart: `shadcn-chart-tooltip` and `shadcn-chart-legend`, a `config` with a
  label, color and icon for each series, the `area` and `radial` types, `grid`,
  `description`, `show-data`, keyboard access to every point, and a data table
  for screen readers.
- Data Table: row menus (`rowActions`, `data-table-row-action`), server-side
  use with `manual` and `row-count`, `columnFilters`, `page-size-options`,
  `accessorFn`, `headerContent`, `error-message`, the `toolbar`, `empty` and
  `error` slots, `refresh()`, and labels that can be translated.

**What you must do**

- **Carousel: check your controls and slides.** `shadcn-carousel-previous` and
  `-next` draw a `shadcn-button`; `::part(button)` still reaches it. Slides now
  line up at the start of the carousel.
- **Chart: check its height.** It was 20rem. It now follows its width, 16 to 9,
  and round charts are square and at most 250px. Set `--chart-height: 20rem`
  for the old height.
- **Chart: check its legend.** The component draws it now, not Chart.js, and
  clicking an entry no longer hides a series. `shadcn-chart-legend` sets where
  it is, or turns it off with `hidden`.
- **Chart: install `chart.js`** if you have not. It is loaded when a chart first
  has data, so await `updateComplete` before using `chart.chart`.
- **Data Table: read `event.detail`, not the element.** The `data-table-*`
  events now fire before the change, so that `preventDefault()` can stop it.
- **Data Table: they fire for the user only.** `nextPage()` and `previousPage()`
  no longer fire `data-table-page-change`.
- **Data Table: style cells from inside.** The table is a `shadcn-table`, so
  `::part(table)` is no longer a native `<table>`. A header that is sorted has
  `aria-sort`; the others no longer have `aria-sort="none"`.
- **Data Table: it has no minimum width.** It was 36rem. Set
  `--data-table-min-width` for one.

**Deprecated**

- The `carousel-select` event of `shadcn-carousel-content`. Use
  `carousel-change`.
- `align: 'left'` and `'right'` of a data table column. Use `'start'` and
  `'end'`, which follow the text direction.
