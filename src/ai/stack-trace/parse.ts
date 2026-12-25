/** Reads the text of `error.stack` as V8 (Node, Chrome), Firefox and Safari write it. */

export interface AiStackFrame {
  /** The line as it was, without its indent. */
  raw: string;
  functionName?: string;
  file?: string;
  line?: number;
  column?: number;
  /** A frame of the runtime or of a dependency, not of the app. */
  internal: boolean;
}

export interface AiParsedStackTrace {
  /** The lines before the first frame. Empty when there are none, as in Firefox and Safari. */
  message: string;
  frames: AiStackFrame[];
  /** Lines among the frames that are not frames, such as "Caused by". */
  notes: string[];
}

const positioned = /^(.*?):(\d+)(?::(\d+))?$/;
const internals =
  /node_modules|^node:|^internal\/|\[native code\]|^native$|^index \d+$|-extension:\/\/|webpack\/(?:runtime|bootstrap)/;

function frameAt(raw: string, location: string, functionName?: string): AiStackFrame {
  const match = location.match(positioned);
  const file = match ? match[1] : location;
  return {
    raw,
    functionName: functionName || undefined,
    file: file || undefined,
    line: match ? Number(match[2]) : undefined,
    column: match?.[3] ? Number(match[3]) : undefined,
    internal: internals.test(file) || (file === '<anonymous>' && !match),
  };
}

const balanced = (text: string): boolean => text.split('(').length === text.split(')').length;

/** `at name (location)` or `at location`. */
function v8(raw: string): AiStackFrame | undefined {
  const rest = raw.match(/^at (?:async )?(.+)$/)?.[1];
  if (!rest) return undefined;
  const named = rest.match(/^(.+?) \((.*)\)$/);
  let location = named ? named[2] : rest;
  // Code run by `eval` says where the `eval` was.
  location = location.match(/^eval at .*?\(([^()]+:\d+:\d+)\)/)?.[1] ?? location;
  if (!positioned.test(location) && !/^(?:native|<anonymous>|index \d+)$/.test(location)) return undefined;
  // A line still arriving has a bracket open.
  if (!named && !balanced(rest)) return undefined;
  return frameAt(raw, location, named?.[1]);
}

/** `name@location`, as Firefox and Safari write it. */
function gecko(raw: string): AiStackFrame | undefined {
  if (raw === '[native code]') return frameAt(raw, raw);
  const at = raw.indexOf('@');
  const name = raw.slice(0, Math.max(at, 0));
  // An address with an `@` in it, or a sentence with one.
  if (at >= 0 && !/^(?:[a-z-]+:\/\/|\/|file:|[A-Za-z]:\\)|: /.test(name)) {
    const location = raw.slice(at + 1);
    if (location === '[native code]' || /:\d+:\d+$/.test(location)) return frameAt(raw, location, name);
  }
  return /^\S*[/\\.]\S*:\d+:\d+$/.test(raw) ? frameAt(raw, raw) : undefined;
}

/** No frame is this long, and the patterns would take minutes over a line made to slow them down. */
const longestFrame = 1000;

export function parseStackTrace(stack: string): AiParsedStackTrace {
  const message: string[] = [];
  const frames: AiStackFrame[] = [];
  const notes: string[] = [];
  for (const each of stack.split(/\r\n?|\n/)) {
    const raw = each.trim();
    const frame = raw.length > longestFrame ? undefined : (v8(raw) ?? gecko(raw));
    if (frame) frames.push(frame);
    else if (!frames.length) message.push(each);
    else if (raw) notes.push(raw);
  }
  return { message: message.join('\n').trim(), frames, notes };
}
