/**
 * The ranking of cmdk, the library upstream's Command is built on, so results
 * come in the order people know from it.
 *
 * Ported from cmdk/src/command-score.ts, https://github.com/pacocoursey/cmdk
 *
 * MIT License, Copyright (c) 2022 Paco Coursey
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

// A continuous match of the characters scores 1, the best there is.
const continueMatch = 1;
// A match at the start of a word beats one inside it: people type the starts.
const spaceWordJump = 0.9;
const nonSpaceWordJump = 0.8;
const characterJump = 0.17;
// Two letters typed in the wrong order.
const transposition = 0.1;
// Each character skipped, or typed in another case, counts a little against it.
const penaltySkipped = 0.999;
const penaltyCaseMismatch = 0.9999;
// Text left over after the last typed character.
const penaltyNotComplete = 0.99;

const isGap = /[\\/_+.#"@[({&]/;
const gaps = /[\\/_+.#"@[({&]/g;
const isSpace = /[\s-]/;
const spaces = /[\s-]/g;

interface Search {
  string: string;
  abbreviation: string;
  lowerString: string;
  lowerAbbreviation: string;
  memo: Map<string, number>;
}

function scoreFrom(search: Search, stringIndex: number, abbreviationIndex: number): number {
  const { string, abbreviation, lowerString, lowerAbbreviation, memo } = search;
  if (abbreviationIndex === abbreviation.length) {
    return stringIndex === string.length ? continueMatch : penaltyNotComplete;
  }

  const key = `${stringIndex},${abbreviationIndex}`;
  const known = memo.get(key);
  if (known !== undefined) return known;

  const character = lowerAbbreviation.charAt(abbreviationIndex);
  let index = lowerString.indexOf(character, stringIndex);
  let highest = 0;

  while (index >= 0) {
    let score = scoreFrom(search, index + 1, abbreviationIndex + 1);
    if (score > highest) {
      if (index === stringIndex) {
        score *= continueMatch;
      } else if (isGap.test(string.charAt(index - 1))) {
        score *= nonSpaceWordJump;
        const skipped = string.slice(stringIndex, index - 1).match(gaps);
        if (skipped && stringIndex > 0) score *= penaltySkipped ** skipped.length;
      } else if (isSpace.test(string.charAt(index - 1))) {
        score *= spaceWordJump;
        const skipped = string.slice(stringIndex, index - 1).match(spaces);
        if (skipped && stringIndex > 0) score *= penaltySkipped ** skipped.length;
      } else {
        score *= characterJump;
        if (stringIndex > 0) score *= penaltySkipped ** (index - stringIndex);
      }
      if (string.charAt(index) !== abbreviation.charAt(abbreviationIndex)) score *= penaltyCaseMismatch;
    }

    const next = lowerAbbreviation.charAt(abbreviationIndex + 1);
    const before = lowerString.charAt(index - 1);
    // Swapped letters, or a letter typed twice.
    if (
      (score < transposition && before === next) ||
      (next === character && before !== character)
    ) {
      const swapped = scoreFrom(search, index + 1, abbreviationIndex + 2);
      if (swapped * transposition > score) score = swapped * transposition;
    }

    if (score > highest) highest = score;
    index = lowerString.indexOf(character, index + 1);
  }

  memo.set(key, highest);
  return highest;
}

// Every kind of space matches the others.
const comparable = (text: string) => text.toLowerCase().replace(spaces, ' ');

/** How well `search` matches `value`, from 0 (not at all) to 1. */
export function commandScore(value: string, search: string, keywords: readonly string[] = []): number {
  const string = keywords.length ? `${value} ${keywords.join(' ')}` : value;
  return scoreFrom(
    { string, abbreviation: search, lowerString: comparable(string), lowerAbbreviation: comparable(search), memo: new Map() },
    0,
    0,
  );
}
