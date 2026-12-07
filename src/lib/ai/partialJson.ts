// Tolerant parser for a JSON document that is still streaming in.
// Closes open strings/arrays/objects; drops a trailing incomplete key, number or literal.
// Pure, relative imports only, so partialJson.check.ts runs under plain node.

type Scan = { closers: string[]; inString: boolean; escaped: boolean; cuts: number[] };

function scan(s: string): Scan {
  const closers: string[] = [];
  const cuts: number[] = []; // places where the text can be cut and still close cleanly
  let inString = false;
  let escaped = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{" || c === "[") {
      closers.push(c === "{" ? "}" : "]");
      cuts.push(i + 1);
    } else if (c === "}" || c === "]") closers.pop();
    else if (c === ",") cuts.push(i);
  }
  return { closers, inString, escaped, cuts };
}

/** Best-effort value of a JSON prefix, or undefined when nothing usable has arrived yet. */
export function parsePartialJson(text: string): unknown {
  let s = text.trimEnd();
  for (let first = true; s; first = false) {
    const { closers, inString, escaped, cuts } = scan(s);
    // A bare number/literal at the very end may still grow ("0." → "0.78", "tr" → "true"): never show it.
    // After a cut it is followed by "," or "}" in the full text, so it is complete.
    if (inString || !first || !/[\w.+-]$/.test(s)) {
      // Inside a string: drop a dangling escape ("\" or "\u12") and close the string.
      const body = inString ? (escaped ? s.slice(0, -1) : s).replace(/\\u[0-9a-fA-F]{0,3}$/, "") + '"' : s;
      try {
        return JSON.parse(body + closers.reverse().join(""));
      } catch {
        // e.g. an unfinished key ("{"a":1,"b") or a dangling ":" / ","; cut back below.
      }
    }
    const cut = cuts.filter((c) => c < s.length).at(-1);
    if (cut === undefined) return undefined;
    s = s.slice(0, cut).trimEnd();
  }
  return undefined;
}
