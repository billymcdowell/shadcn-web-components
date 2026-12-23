/*!
 * @license
 * Icon shapes from Lucide 1.96.0 (https://lucide.dev).
 *
 * ISC License
 *
 * Copyright (c) 2026 Lucide Icons and Contributors
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 *
 * Some of these icons (among them check, the chevrons, x, info, minus and
 * search) come from the Feather project, under the MIT License:
 *
 * Copyright (c) 2013-present Cole Bemis
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import { html, nothing, svg, type SVGTemplateResult, type TemplateResult } from 'lit';

/**
 * Each icon is hidden from assistive technology unless given a label. It is
 * 1rem square until CSS says otherwise, and takes the text colour. Arrows are
 * not mirrored right to left; the component that uses one decides that.
 */
const icon = (shapes: SVGTemplateResult, label?: string): TemplateResult => html`<svg
  xmlns="http://www.w3.org/2000/svg"
  width="1rem"
  height="1rem"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  role=${label ? 'img' : nothing}
  aria-label=${label || nothing}
  aria-hidden=${label ? nothing : 'true'}
>${shapes}</svg>`;

export const arrowDownIcon = (label?: string) => icon(svg`<path d="M12 5v14" /><path d="m19 12-7 7-7-7" />`, label);

export const checkIcon = (label?: string) => icon(svg`<path d="M20 6 9 17l-5-5" />`, label);

export const chevronDownIcon = (label?: string) => icon(svg`<path d="m6 9 6 6 6-6" />`, label);

export const chevronLeftIcon = (label?: string) => icon(svg`<path d="m15 18-6-6 6-6" />`, label);

export const chevronRightIcon = (label?: string) => icon(svg`<path d="m9 18 6-6-6-6" />`, label);

export const chevronUpIcon = (label?: string) => icon(svg`<path d="m18 15-6-6-6 6" />`, label);

export const circleCheckIcon = (label?: string) =>
  icon(svg`<circle cx="12" cy="12" r="10" /><path d="m16 9-5.5 5.5L8 12" />`, label);

export const ellipsisIcon = (label?: string) =>
  icon(svg`<circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" />`, label);

export const infoIcon = (label?: string) =>
  icon(svg`<circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />`, label);

export const loaderCircleIcon = (label?: string) => icon(svg`<path d="M21 12a9 9 0 1 1-6.219-8.56" />`, label);

export const minusIcon = (label?: string) => icon(svg`<path d="M5 12h14" />`, label);

export const octagonXIcon = (label?: string) =>
  icon(
    svg`<path d="m15 9-6 6" /><path d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z" /><path d="m9 9 6 6" />`,
    label,
  );

export const panelLeftIcon = (label?: string) =>
  icon(svg`<rect width="18" height="18" x="3" y="3" rx="2" /><path d="M9 3v18" />`, label);

export const searchIcon = (label?: string) =>
  icon(svg`<path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" />`, label);

export const triangleAlertIcon = (label?: string) =>
  icon(
    svg`<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" />`,
    label,
  );

export const xIcon = (label?: string) => icon(svg`<path d="M18 6 6 18" /><path d="m6 6 12 12" />`, label);
