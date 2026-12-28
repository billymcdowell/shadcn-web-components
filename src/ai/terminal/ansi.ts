/**
 * The colours and weights of terminal output, from its ANSI escape codes. It
 * only ever makes text and class names, so nothing in the output can become
 * markup or CSS.
 */
import type { CodeHighlighter, CodeToken } from '../../components/code-block/highlighter.js';

const names = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;

export type AnsiColor = (typeof names)[number] | `bright-${(typeof names)[number]}`;

const colors: AnsiColor[] = [...names, ...names.map((name) => `bright-${name}` as const)];

export interface AnsiStyle {
  bold?: boolean;
  dim?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikethrough?: boolean;
  inverse?: boolean;
  hidden?: boolean;
  color?: AnsiColor;
  background?: AnsiColor;
}

export interface AnsiSegment {
  text: string;
  /** `bold`, `dim`, `italic`, `underline`, `strikethrough`, `inverse`, `hidden`, `fg-red`, `bg-bright-blue`. */
  classes: string[];
}

/* eslint-disable no-control-regex */
const stringSequences = /\x1b[\]P_^X][^\x07\x1b\n]*(?:\x07|\x1b\\)?/g;
const controlSequences = /\x1b\[([0-?]*)([ -/]*)([@-~])/g;
const unfinished = /\x1b\[[0-?]*[ -/]*$/;
// Any escape that is not one of the colour codes left by now.
const otherEscapes = /\x1b(?!\[[0-9;]*m)[ -/]*[0-~]?/g;
const colorCodes = /\x1b\[[0-9;]*m/g;
const units = /\x1b\[[0-9;]*m|[^]/gu;
const controls = /[\x00-\x08\x0b-\x1a\x1c-\x1f\x7f]/g;
/* eslint-enable no-control-regex */

/** The text without its colour codes. */
export const stripColors = (text: string): string => text.replace(colorCodes, '');

/** A carriage return starts the line again: what was written last is what shows. */
function overwrite(line: string): string {
  if (!line.includes('\r')) return line;
  const runs = line.split('\r');
  let last = runs.length - 1;
  while (last > 0 && !stripColors(runs[last])) last -= 1;
  // The colour codes of what was written over still hold.
  const codes = (part: string[]) => part.join('').match(colorCodes)?.join('') ?? '';
  return codes(runs.slice(0, last)) + runs[last] + codes(runs.slice(last + 1));
}

function backspace(line: string): string {
  if (!line.includes('\b')) return line;
  const kept: string[] = [];
  // Where the characters are. A colour code takes no room, so nothing deletes it.
  const characters: number[] = [];
  for (const unit of line.match(units) ?? []) {
    if (unit === '\b') {
      const last = characters.pop();
      if (last !== undefined) kept[last] = '';
      continue;
    }
    if (!unit.startsWith('\x1b')) characters.push(kept.length);
    kept.push(unit);
  }
  return kept.join('');
}

/**
 * Output as a terminal would show it, with only the colour codes left in. A code
 * cut off at the end, where a stream stopped for now, is left out until the rest
 * of it arrives.
 */
export function cleanOutput(output: string): string {
  return output
    .replace(stringSequences, '')
    .replace(controlSequences, (_, parameters: string, intermediates: string, final: string) =>
      final === 'm' && !intermediates && /^[0-9;:]*$/.test(parameters)
        ? `\x1b[${parameters.replace(/([345]8:2)::/g, '$1:').replace(/:/g, ';')}m`
        : '',
    )
    .replace(unfinished, '')
    .replace(otherEscapes, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => backspace(overwrite(line)).replace(controls, ''))
    .join('\n');
}

// What xterm draws the sixteen as, to find the nearest to a colour of the larger sets.
const reference: [number, number, number][] = [
  [0, 0, 0],
  [205, 0, 0],
  [0, 205, 0],
  [205, 205, 0],
  [0, 0, 238],
  [205, 0, 205],
  [0, 205, 205],
  [229, 229, 229],
  [127, 127, 127],
  [255, 0, 0],
  [0, 255, 0],
  [255, 255, 0],
  [92, 92, 255],
  [255, 0, 255],
  [0, 255, 255],
  [255, 255, 255],
];

function nearest(red: number, green: number, blue: number): AnsiColor {
  let best = 0;
  let distance = Infinity;
  reference.forEach(([r, g, b], index) => {
    const each = (red - r) ** 2 + (green - g) ** 2 + (blue - b) ** 2;
    if (each < distance) [best, distance] = [index, each];
  });
  return colors[best];
}

/** One of the 256 colours, as one of the sixteen. */
function indexed(index: number): AnsiColor | undefined {
  if (!(index >= 0 && index < 256)) return undefined;
  if (index < 16) return colors[index];
  if (index >= 232) {
    const grey = 8 + (index - 232) * 10;
    return nearest(grey, grey, grey);
  }
  const cube = index - 16;
  const level = (step: number) => (step ? 55 + step * 40 : 0);
  return nearest(level(Math.floor(cube / 36)), level(Math.floor(cube / 6) % 6), level(cube % 6));
}

/** The style after one code's numbers. */
function apply(before: AnsiStyle, parameters: number[]): AnsiStyle {
  let style: AnsiStyle = { ...before };
  for (let index = 0; index < parameters.length; index += 1) {
    const code = parameters[index];
    if (code === 0) style = {};
    else if (code === 1) style.bold = true;
    else if (code === 2) style.dim = true;
    else if (code === 3) style.italic = true;
    else if (code === 4) style.underline = true;
    else if (code === 7) style.inverse = true;
    else if (code === 8) style.hidden = true;
    else if (code === 9) style.strikethrough = true;
    else if (code === 22) style.bold = style.dim = false;
    else if (code === 23) style.italic = false;
    else if (code === 24) style.underline = false;
    else if (code === 27) style.inverse = false;
    else if (code === 28) style.hidden = false;
    else if (code === 29) style.strikethrough = false;
    else if (code >= 30 && code <= 37) style.color = colors[code - 30];
    else if (code === 39) style.color = undefined;
    else if (code >= 40 && code <= 47) style.background = colors[code - 40];
    else if (code === 49) style.background = undefined;
    else if (code >= 90 && code <= 97) style.color = colors[code - 82];
    else if (code >= 100 && code <= 107) style.background = colors[code - 92];
    else if (code === 38 || code === 48 || code === 58) {
      let color: AnsiColor | undefined;
      const form = parameters[index + 1];
      if (form === 5) {
        color = indexed(parameters[index + 2]);
        index += 2;
      } else if (form === 2) {
        const [red, green, blue] = parameters.slice(index + 2, index + 5);
        if (blue !== undefined) color = nearest(red, green, blue);
        index += 4;
      }
      if (code === 38) style.color = color;
      else if (code === 48) style.background = color;
    }
  }
  return style;
}

function classesOf(style: AnsiStyle): string[] {
  const flags = ['bold', 'dim', 'italic', 'underline', 'strikethrough', 'inverse', 'hidden'] as const;
  const classes: string[] = flags.filter((flag) => style[flag]);
  if (style.color) classes.push(`fg-${style.color}`);
  if (style.background) classes.push(`bg-${style.background}`);
  return classes;
}

/** Cuts a line of cleaned output where its style changes. `state` is where the line before left off. */
export function parseAnsi(line: string, state: AnsiStyle = {}): { segments: AnsiSegment[]; state: AnsiStyle } {
  const segments: AnsiSegment[] = [];
  let style = state;
  let from = 0;
  const push = (to: number) => {
    if (to > from) segments.push({ text: line.slice(from, to), classes: classesOf(style) });
  };
  for (const match of line.matchAll(colorCodes)) {
    push(match.index);
    style = apply(style, match[0].slice(2, -1).split(';').map(Number));
    from = match.index + match[0].length;
  }
  push(line.length);
  return { segments, state: style };
}

// In a light theme and in a dark one, each readable on the code block.
const palette: Record<AnsiColor, [string, string]> = {
  black: ['#18181b', '#a1a1aa'],
  red: ['#b91c1c', '#f87171'],
  green: ['#15803d', '#4ade80'],
  yellow: ['#a16207', '#facc15'],
  blue: ['#1d4ed8', '#60a5fa'],
  magenta: ['#a21caf', '#e879f9'],
  cyan: ['#0e7490', '#22d3ee'],
  white: ['#52525b', '#e4e4e7'],
  'bright-black': ['#71717a', '#a1a1aa'],
  'bright-red': ['#dc2626', '#fca5a5'],
  'bright-green': ['#15803d', '#86efac'],
  'bright-yellow': ['#a16207', '#fde047'],
  'bright-blue': ['#2563eb', '#93c5fd'],
  'bright-magenta': ['#c026d3', '#f0abfc'],
  'bright-cyan': ['#0e7490', '#67e8f9'],
  'bright-white': ['#3f3f46', '#fafafa'],
};

function token({ text, classes }: AnsiSegment): CodeToken {
  const has = (name: string) => classes.includes(name);
  const named = (prefix: string) =>
    classes.find((name) => name.startsWith(prefix))?.slice(prefix.length) as AnsiColor | undefined;
  const light = (color: AnsiColor) => `var(--ansi-${color}, ${palette[color][0]})`;
  const dark = (color: AnsiColor) => `var(--ansi-${color}, ${palette[color][1]})`;
  const tint = (color: string) => `color-mix(in oklab, ${color} 25%, transparent)`;

  const color = named('fg-');
  const background = named('bg-');
  const result: CodeToken = { content: text };
  if (has('inverse')) {
    result.color = background ? light(background) : 'var(--background)';
    result.darkColor = background ? dark(background) : 'var(--background)';
    result.background = color ? light(color) : 'var(--foreground)';
    result.darkBackground = color ? dark(color) : 'var(--foreground)';
  } else {
    if (color) [result.color, result.darkColor] = [light(color), dark(color)];
    else if (has('dim')) result.color = 'var(--muted-foreground)';
    if (background) [result.background, result.darkBackground] = [tint(light(background)), tint(dark(background))];
  }
  if (has('hidden')) result.color = result.darkColor = 'transparent';
  if (has('bold')) result.fontWeight = '600';
  if (has('italic')) result.fontStyle = 'italic';
  const lines = [has('underline') && 'underline', has('strikethrough') && 'line-through'].filter(Boolean);
  if (lines.length) result.textDecoration = lines.join(' ');
  return result;
}

/** Colours a code block's `ansi` content, carrying the style from one line to the next. */
export const ansiHighlighter: CodeHighlighter = {
  load: () => Promise.resolve(true),
  highlight(code, _language, state) {
    let style = (state as AnsiStyle | undefined) ?? {};
    const lines = code.split('\n').map((line) => {
      const parsed = parseAnsi(line, style);
      style = parsed.state;
      return parsed.segments.map(token);
    });
    return { lines, state: style };
  },
};
