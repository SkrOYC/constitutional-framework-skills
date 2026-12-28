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

/** Compare repository areas conservatively: an area includes descendants of a match. */
export function areasOverlap(a: string, b: string): boolean {
  const segments = (path: string) => {
    const normalized = posix.normalize(path);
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
    if (xPattern && yPattern) {
      const xSuffix = x.slice(Math.max(x.lastIndexOf("*"), x.lastIndexOf("?")) + 1);
      const ySuffix = y.slice(Math.max(y.lastIndexOf("*"), y.lastIndexOf("?")) + 1);
      if (!xSuffix.endsWith(ySuffix) && !ySuffix.endsWith(xSuffix)) return false;
    }
    // Two patterns in one segment may intersect; do not claim disjointness.
  }
  return true;
}
