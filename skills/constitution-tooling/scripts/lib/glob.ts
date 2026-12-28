import { posix } from "node:path";

// Minimal glob matching: ** (any depth), * (within a segment), ? (one char). Paths are repository-relative with forward slashes.
export function globToRegExp(glob: string): RegExp {
  let re = "^";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        const slashAfter = glob[i + 2] === "/";
        re += slashAfter ? "(?:.*/)?" : ".*";
        i += slashAfter ? 2 : 1;
      } else re += "[^/]*";
    } else if (c === "?") re += "[^/]";
    else re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(re + "$");
}

export function matchesAny(path: string, globs: string[]): boolean {
  return globs.some((g) => globToRegExp(g).test(path) || path === g || path.startsWith(g.replace(/\/$/, "") + "/"));
}

/** True when one path is the other or lies inside it (directory prefix). */
export function overlaps(a: string, b: string): boolean {
  const x = a.replace(/\/$/, "");
  const y = b.replace(/\/$/, "");
  return x === y || x.startsWith(y + "/") || y.startsWith(x + "/");
}

/** A concrete file can be inside a directory matched by the ownership pattern. */
export function ownsFile(area: string, file: string): boolean {
  const scope = posix.normalize(area).replace(/\/$/, "");
  const path = posix.normalize(file);
  if (scope === "." || overlaps(scope, path)) return true;
  if (!/[*?]/.test(scope)) return false;
  const pattern = globToRegExp(scope);
  for (let end = path.length; end > 0; end = path.lastIndexOf("/", end - 1)) {
    if (pattern.test(path.slice(0, end))) return true;
  }
  return false;
}

/** Whether two single-segment patterns can match the same string. */
function segmentPatternsOverlap(a: string, b: string): boolean {
  const pending: [number, number][] = [[0, 0]];
  const visited = new Set<string>();
  while (pending.length > 0) {
    const [i, j] = pending.pop()!;
    const key = `${i},${j}`;
    if (visited.has(key)) continue;
    visited.add(key);
    if (i === a.length && j === b.length) return true;
    if (a[i] === "*") pending.push([i + 1, j]);
    if (b[j] === "*") pending.push([i, j + 1]);
    if (i === a.length || j === b.length) continue;
    if (a[i] === "*" && b[j] !== "*") pending.push([i, j + 1]);
    else if (b[j] === "*" && a[i] !== "*") pending.push([i + 1, j]);
    else if (a[i] !== "*" && b[j] !== "*" && (a[i] === "?" || b[j] === "?" || a[i] === b[j])) pending.push([i + 1, j + 1]);
  }
  return false;
}

/** Compare repository areas conservatively: an area includes descendants of a match. */
export function areasOverlap(a: string, b: string): boolean {
  const segments = (path: string) => {
    const normalized = posix.normalize(path).replace(/\/$/, "");
    return normalized === "." ? [] : normalized.split("/").filter(Boolean);
  };
  const left = segments(a);
  const right = segments(b);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    const x = left[i];
    const y = right[i];
    // Recursive wildcards can consume any number of segments. Even a path with
    // a file-like suffix may be a directory containing a match, so retain it.
    if (x.includes("**") || y.includes("**")) return true;
    const xPattern = /[*?]/.test(x);
    const yPattern = /[*?]/.test(y);
    if (!xPattern && !yPattern && x !== y) return false;
    if (xPattern && !yPattern && !globToRegExp(x).test(y)) return false;
    if (!xPattern && yPattern && !globToRegExp(y).test(x)) return false;
    if (xPattern && yPattern && !segmentPatternsOverlap(x, y)) return false;
  }
  return true;
}
