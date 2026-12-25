import { describe, expect, test } from 'vitest';
import { cleanOutput, parseAnsi, stripColors } from './ansi.js';

const e = '\x1b';

describe('cleaning terminal output', () => {
  test('keeps colour codes and drops the rest', () => {
    expect(cleanOutput(`${e}[32mok${e}[0m`)).toBe(`${e}[32mok${e}[0m`);
    expect(cleanOutput(`${e}[2J${e}[1;1H${e}[?25lready${e}(B${e}=${e}[>4;2m`)).toBe('ready');
    expect(cleanOutput(`${e}]8;;https://example.com${e}\\link${e}]8;;\x07 ${e}]0;title\x07done\x07`)).toBe('link done');
    expect(cleanOutput('a\r\nb')).toBe('a\nb');
  });

  test('leaves out a code cut off at the end of a chunk, until the rest arrives', () => {
    const whole = `one ${e}[1;38;5;196mtwo`;
    for (let end = 4; end < whole.length; end += 1) {
      const shown = cleanOutput(whole.slice(0, end));
      expect(stripColors(shown), JSON.stringify(whole.slice(0, end))).toMatch(/^one (t|tw)?$/);
    }
    expect(cleanOutput(`${e}]0;half a ti`)).toBe('');
  });

  test('starts a line again at a carriage return, keeping its colour', () => {
    expect(cleanOutput('10%\r50%\r100%\nnext')).toBe('100%\nnext');
    expect(cleanOutput('50%\r')).toBe('50%');
    expect(cleanOutput(`${e}[31mold\rnew${e}[0m`)).toBe(`${e}[31mnew${e}[0m`);
    expect(cleanOutput(`kept\r${e}[0m`)).toBe(`kept${e}[0m`);
  });

  test('takes back what a backspace takes back', () => {
    expect(cleanOutput(`ab\bc`)).toBe('ac');
    expect(cleanOutput(`a${e}[1m\bb`)).toBe(`${e}[1mb`);
  });

  test('stays quick when many backspaces follow many colour codes', () => {
    const many = 50_000;
    const start = performance.now();
    expect(cleanOutput(`ab${`${e}[1m`.repeat(many)}${'\b'.repeat(many)}c`)).toBe(`${`${e}[1m`.repeat(many)}c`);
    // It took seconds when each backspace looked back over every code.
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe('reading ANSI codes', () => {
  const classes = (line: string) => parseAnsi(cleanOutput(line)).segments.map((segment) => segment.classes.join(' '));

  test('makes text and classes of the styles', () => {
    expect(parseAnsi(`a ${e}[1;31mb${e}[22mc${e}[39md`).segments).toEqual([
      { text: 'a ', classes: [] },
      { text: 'b', classes: ['bold', 'fg-red'] },
      { text: 'c', classes: ['fg-red'] },
      { text: 'd', classes: [] },
    ]);
    expect(classes(`${e}[2;3;4;7;9mx`)).toEqual(['dim italic underline strikethrough inverse']);
    expect(classes(`${e}[91;44mx${e}[mz`)).toEqual(['fg-bright-red bg-blue', '']);
  });

  test('takes the larger sets of colours as the nearest of the sixteen', () => {
    expect(classes(`${e}[38;5;196mx`)).toEqual(['fg-bright-red']);
    expect(classes(`${e}[38;5;12mx`)).toEqual(['fg-bright-blue']);
    expect(classes(`${e}[38;5;244mx`)).toEqual(['fg-bright-black']);
    expect(classes(`${e}[48;2;0;200;0mx`)).toEqual(['bg-green']);
    expect(classes(`${e}[38:2::255:0:0mx`)).toEqual(['fg-bright-red']);
    expect(classes(`${e}[38;5;999;1mx`)).toEqual(['bold']);
  });

  test('carries the style on, without changing what it was given', () => {
    const first = parseAnsi(`${e}[32mon`);
    const before = { ...first.state };
    const second = parseAnsi(`still${e}[0m`, first.state);
    expect(second.segments).toEqual([{ text: 'still', classes: ['fg-green'] }]);
    expect(first.state).toEqual(before);
    expect(second.state).toEqual({});
  });
});
