/** Reads `<shadcn-…>` tags in HTML, Lit, JSX, Vue, Svelte and Angular, and says what is wrong with them. */
import { readFileSync } from 'node:fs';

const packageRoot = new URL('../../', import.meta.url);

export const { name: packageName, version } = JSON.parse(readFileSync(new URL('package.json', packageRoot), 'utf8'));

const dashed = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** The words an attribute takes, if its type is a list of them. */
function wordsOf(type = '') {
  const parts = type.split(' | ').filter((part) => !/^(?:null|undefined)$/.test(part));
  return parts.length && parts.every((part) => /^'.*'$/.test(part)) ? parts.map((part) => part.slice(1, -1)) : undefined;
}

/** What each tag has, from the custom elements manifest. */
export function readElements() {
  const elements = new Map();
  for (const module of JSON.parse(readFileSync(new URL('custom-elements.json', packageRoot), 'utf8')).modules) {
    for (const declaration of module.declarations ?? []) {
      if (!declaration.tagName) continue;
      const fields = (declaration.members ?? []).filter((member) => member.kind === 'field' && !member.privacy);
      elements.set(declaration.tagName, {
        // `src/components/dialog/dialog.ts` is imported from `/dialog`, and `src/ai/chat/chat.ts` from `/ai/chat`.
        subpath: module.path.replace(/^src\/(?:components\/)?(.*)\/[^/]*$/, '$1'),
        names: new Set(fields.flatMap((field) => [field.name, field.attribute]).filter(Boolean)),
        attributes: new Map(
          (declaration.attributes ?? []).map(({ name, type, default: value }) => [
            name,
            { words: wordsOf(type?.text), isBoolean: type?.text === 'boolean', isOnByDefault: value === 'true' },
          ]),
        ),
        events: new Set((declaration.events ?? []).map((event) => event.name).filter(Boolean)),
        currentEvents: (declaration.events ?? [])
          .filter((event) => event.name && !/^Deprecated/.test(event.description ?? ''))
          .map((event) => event.name),
      });
    }
  }
  return elements;
}

/** Attributes of HTML that every element may have, and those that the frameworks and libraries of other people read. */
const everywhere = new RegExp(
  `^(?:${[
    'accesskey|autocapitalize|autocorrect|autofocus|class|className|contenteditable|dir|draggable|enterkeyhint|exportparts',
    'form\\w*|hidden|id|inert|inputmode|is|item\\w+|key|lang|nonce|part|popover|ref|role|slot|spellcheck|style|tabindex|title|translate',
    'aria-[a-z]+|data-.+|\\w+:.+|(?:hx|ng|sl|up|v|x)-.+|[#*_].*|routerLink|suppressHydrationWarning',
  ].join('|')})$`,
  'i',
);
const nativeEvents = new Set(
  'click dblclick input change invalid submit focus blur focusin focusout keydown keyup pointerdown pointerup pointermove pointerenter pointerleave scroll load error'.split(' '),
);

/**
 * Each tag in `text`, with its attributes, whether a template adds more of them, and
 * the place its contents start. Values may hold `>`, in quotes or braces.
 */
export function* tagsIn(text) {
  const opening = /<(shadcn-[a-z0-9-]+)(?=[\s/>])/g;
  for (let match = opening.exec(text); match; match = opening.exec(text)) {
    const attributes = [];
    let hasMore = false;
    let at = opening.lastIndex;
    for (;;) {
      at += /^\s*/.exec(text.slice(at))[0].length;
      if (at >= text.length || text[at] === '>' || text.startsWith('/>', at)) break;
      // What a template puts in, such as `${attributes}`, `{...props}`, `{{ attributes }}` or `<?= $attributes ?>`.
      if (text.startsWith('${', at) || text[at] === '{') {
        at = closing(text, text.indexOf('{', at));
        hasMore = true;
        continue;
      }
      if (/^<[?%]/.test(text.slice(at, at + 2))) {
        at = text.indexOf('>', at) + 1 || text.length;
        hasMore = true;
        continue;
      }
      const name = /^[^\s=>/{$]+/.exec(text.slice(at))?.[0];
      if (!name) {
        at += 1;
        continue;
      }
      const attribute = { name, index: at };
      at += name.length;
      const isPartOfName = text.startsWith('${', at) || text[at] === '{';
      if (isPartOfName) at = closing(text, text.indexOf('{', at));
      if (text[at] === '=') {
        const start = at + 1;
        const quote = text[start];
        if (quote === '"' || quote === "'") {
          at = text.indexOf(quote, start + 1) + 1 || text.length;
          attribute.value = text.slice(start + 1, at - 1);
        } else if (quote === '{' || quote === '$') at = closing(text, text.indexOf('{', at));
        else {
          at = start + /^[^\s>]*/.exec(text.slice(start))[0].length;
          attribute.value = text.slice(start, at);
        }
      }
      if (!isPartOfName) attributes.push(attribute);
    }
    // Half a tag, in a string that a script puts together, runs on into the code after it.
    const isWhole = attributes.every(({ name }) => /^[\w@:.#*()[\]-]+$/.test(name));
    yield { tag: match[1], attributes: isWhole ? attributes : [], hasMore: hasMore || !isWhole, index: match.index, end: at + 1, isSelfClosed: text.startsWith('/>', at) };
  }
}

/** The place after the brace that closes the one at `from`. */
function closing(text, from) {
  let depth = 0;
  for (let at = from; at < text.length; at += 1) {
    if (text[at] === '{') depth += 1;
    if (text[at] === '}' && (depth -= 1) === 0) return at + 1;
  }
  return text.length;
}

/** How many letters have to change to make `b` of `a`. */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

/** The name that `written` is a slip of, if one is close. */
export function closest(written, names) {
  const [best] = [...names].map((name) => [distance(written, name), name]).sort(([a], [b]) => a - b);
  return best && best[0] <= Math.max(1, Math.floor(written.length / 3)) ? best[1] : undefined;
}

/** What shadcn/ui in React calls something that is another thing here. */
const fromReact = {
  'as-child': 'Put your own control inside the element instead.',
  'default-value': 'Set `value`: the attribute is the first value.',
  'default-open': 'Set `open`: the attribute is the first state.',
  'default-checked': 'Set `checked`: the attribute is the first state.',
  'default-pressed': 'Set `pressed`: the attribute is the first state.',
  'html-for': 'Set `for`.',
  label: 'Use a <shadcn-label>, or `aria-label`.',
};

const letters = (name) => name.toLowerCase().replace(/[^a-z]/g, '');

/** The event that someone who knows shadcn/ui in React means by `written`. */
export function eventMeant(written, events) {
  const wanted = letters(written);
  return events.find((event) => letters(event).endsWith(wanted)) ?? (/change$/.test(wanted) ? events.find((event) => event === 'change') : undefined);
}

/** The parts of shadcn/ui in React that are not elements here, and what to write instead. */
const partsOfReact = [
  [/.*-icon$/, 'Icons are not elements: put an inline <svg> there.'],
  [/^shadcn-form$/, 'Use a <form>. Fields and buttons work in it as native ones do.'],
  [/^shadcn-form-(?:item|field)$/, 'Use <shadcn-field>.'],
  [/^shadcn-form-(label|description)$/, 'Use <shadcn-field-$1>.'],
  [/^shadcn-form-message$/, 'Use <shadcn-field-error>.'],
  [/^shadcn-form-control$/, 'Leave it out: put the control in <shadcn-field>.'],
  [/^shadcn-radio-group-item$/, 'Use <shadcn-radio>.'],
  [/^shadcn-native-select-option$/, 'Use <option>.'],
  [/^shadcn-native-select-opt-?group$/, 'Use <optgroup>.'],
  [/^shadcn-chart-.*/, 'Leave it out: <shadcn-chart> draws its tooltip and legend.'],
  [/^shadcn-toast-(?:provider|viewport)$/, 'Use <shadcn-toaster>.'],
  [/.*-(?:portal|viewport|overlay|anchor|collection|scroll-up-button|scroll-down-button)$/, 'Leave it out: the content does this itself.'],
];

/** What to use instead of a tag that does not exist. */
export function describeUnknown(tag, elements) {
  const part = partsOfReact.find(([name]) => name.test(tag));
  if (part) return tag.replace(...part);
  const near = closest(tag, elements.keys());
  return near ? `Did you mean <${near}>?` : `\`npx ${packageName} docs\` lists what there is.`;
}

/**
 * What is wrong with an attribute, as HTML, Lit, JSX, Vue, Svelte and Angular write
 * them. With `isHtml`, only the browser reads it, and the name of a property does
 * nothing. An event may come from something inside the element. With `isProject` one
 * that no element fires may be the project's own, and is reported only if it looks
 * like one of the element's.
 */
export function problemWith(element, { name: written, value }, { isHtml = false, isProject = false } = {}) {
  const event = /^(?:@|on|v-on:|\((?=.*\)$))([a-zA-Z][\w-]*)\)?/.exec(written)?.[1];
  if (event && !element.names.has(written)) {
    if (element.events.has(event) || nativeEvents.has(event.toLowerCase())) return undefined;
    const meant = eventMeant(event, element.currentEvents);
    if (isProject && (!meant || (event.includes('-') && !/^(?:open|value|checked|pressed)-change$/.test(event)))) return undefined;
    return `has no event "${event}".${meant ? ` Listen to "${meant}".` : ''}`;
  }
  const name = written.replace(/^(?:v-bind:|[:.?[])/, '').replace(/^attr\./, '').replace(/(?:\.\w+)?\]?$/, '');
  if (everywhere.test(written) || everywhere.test(name)) return undefined;
  const isBound = name !== written;
  const attribute = element.attributes.get(isHtml && !isBound ? name.toLowerCase() : name) ?? (isBound ? undefined : element.attributes.get(dashed(name)));
  const isKnown = isHtml && !isBound ? element.attributes.has(name.toLowerCase()) : element.names.has(name) || element.attributes.has(name);
  if (!isKnown) {
    const dash = dashed(name);
    if (element.attributes.has(dash)) return `has no attribute "${name}". Write \`${dash}\`.`;
    const near = closest(name, [...element.names, ...element.attributes.keys()]);
    const hint = fromReact[dash] ?? (near && `Did you mean "${near}"?`) ?? '';
    return `has no attribute or property "${name}". ${hint}`.trim();
  }
  if (!attribute || isBound || value === undefined || /[{<]|\$\{/.test(value)) return undefined;
  if (attribute.isBoolean && value === 'false' && !attribute.isOnByDefault) return `has \`${name}="false"\`, which turns it on. Leave the attribute out.`;
  if (attribute.words && !attribute.words.includes(value)) {
    return `has no ${name} "${value}". Use ${attribute.words.map((word) => `"${word}"`).join(', ')}.`;
  }
  return undefined;
}

/** What opens as a dialog, and the element that names it. */
const dialogs = new Map(['dialog', 'alert-dialog', 'sheet', 'drawer'].map((name) => [`shadcn-${name}-content`, `shadcn-${name}-title`]));

/** What is wrong with an element that a screen reader has nothing to say of. What a template or another component puts in may be the name. */
export function problemWithName({ tag, attributes, hasMore, end, isSelfClosed }, text) {
  const has = (name) => attributes.some((each) => each.name.replace(/^(?:v-bind:|[:.?[])/, '').replace(/\]$/, '').toLowerCase() === name.toLowerCase());
  if (hasMore || isSelfClosed || ['aria-label', 'aria-labelledby', 'ariaLabel', 'title'].some(has)) return undefined;
  const close = text.indexOf(`</${tag}>`, end);
  const contents = text.slice(end, close);
  if (close < 0 || /[{…]|\.{3}|<slot\b|<[A-Z]|<\?|<%/.test(contents)) return undefined;

  const title = dialogs.get(tag);
  if (title) return contents.includes(`<${title}`) ? undefined : `has no name. Put a <${title}> in it, or set \`aria-label\`.`;
  const isIcon = tag === 'shadcn-button' && attributes.some(({ name, value }) => name === 'size' && value?.startsWith('icon'));
  if (isIcon && !contents.replace(/<[^>]*>/g, '').trim()) return 'shows only an icon and has no name. Say what it does in `aria-label`.';
  return undefined;
}
