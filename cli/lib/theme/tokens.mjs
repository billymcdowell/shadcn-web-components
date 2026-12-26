/**
 * Every color token of `tokens.css`, in its order. Only append: the index of a
 * token is in the codes.
 * @typedef {{
 *   name: TokenName,
 *   group: string,
 *   description: string,
 *   foreground?: TokenName,
 *   surface?: TokenName,
 * }} ColorToken
 * `foreground` is the token for text on this one; `surface` is the token a
 * foreground token is for.
 */

/** name, group, description, foreground */
const rows = /** @type {const} */ ([
  ['background', 'Page', 'The page', 'foreground'],
  ['foreground', 'Page', 'Text on the page'],
  ['card', 'Page', 'Cards', 'card-foreground'],
  ['card-foreground', 'Page', 'Text on cards'],
  ['popover', 'Page', 'Menus, popovers and other floating surfaces', 'popover-foreground'],
  ['popover-foreground', 'Page', 'Text in floating surfaces'],
  ['primary', 'Action', 'The main action', 'primary-foreground'],
  ['primary-foreground', 'Action', 'Text on the main action'],
  ['secondary', 'Action', 'Quieter actions', 'secondary-foreground'],
  ['secondary-foreground', 'Action', 'Text on quieter actions'],
  ['muted', 'Quiet', 'Subtle surfaces', 'muted-foreground'],
  ['muted-foreground', 'Quiet', 'Secondary text'],
  ['accent', 'Quiet', 'Hover and highlighted items', 'accent-foreground'],
  ['accent-foreground', 'Quiet', 'Text on highlighted items'],
  ['destructive', 'Status', 'Destructive actions and errors', 'destructive-foreground'],
  ['destructive-foreground', 'Status', 'Deprecated: no component reads it'],
  ['border', 'Lines', 'Borders'],
  ['input', 'Lines', 'Borders of form controls'],
  ['ring', 'Lines', 'The focus ring'],
  ['chart-1', 'Charts', 'First chart color'],
  ['chart-2', 'Charts', 'Second chart color'],
  ['chart-3', 'Charts', 'Third chart color'],
  ['chart-4', 'Charts', 'Fourth chart color'],
  ['chart-5', 'Charts', 'Fifth chart color'],
  ['sidebar', 'Sidebar', 'The sidebar', 'sidebar-foreground'],
  ['sidebar-foreground', 'Sidebar', 'Text in the sidebar'],
  ['sidebar-primary', 'Sidebar', 'The main action in the sidebar', 'sidebar-primary-foreground'],
  ['sidebar-primary-foreground', 'Sidebar', 'Text on the main action in the sidebar'],
  ['sidebar-accent', 'Sidebar', 'Highlighted items in the sidebar', 'sidebar-accent-foreground'],
  ['sidebar-accent-foreground', 'Sidebar', 'Text on highlighted items in the sidebar'],
  ['sidebar-border', 'Sidebar', 'Borders in the sidebar'],
  ['sidebar-ring', 'Sidebar', 'The focus ring in the sidebar'],
]);

/** @typedef {(typeof rows)[number][0]} TokenName */

/** @type {readonly ColorToken[]} */
export const colorTokens = /** @type {readonly (readonly [TokenName, string, string, TokenName?])[]} */ (rows).map(([name, group, description, foreground]) => {
  const surface = rows.find((row) => /** @type {string} */ (row[3]) === name)?.[0];
  return { name, group, description, ...(foreground && { foreground }), ...(surface && { surface }) };
});

/** @type {readonly string[]} */
export const tokenNames = colorTokens.map((token) => token.name);

/** Pairs of [surface, text on it]. @type {readonly (readonly [string, string])[]} */
export const textPairs = colorTokens.filter((token) => token.foreground).map((token) => [token.name, /** @type {string} */ (token.foreground)]);
