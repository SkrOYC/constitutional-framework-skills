import { posix as paths } from "node:path";

const REMOTE = /^(?:[a-z][\w+.-]*:|\/\/)/i;
const STAGE1 = /^\.constitution\/prd(?=\/|$)/;
const INTERVIEW = /^\.constitution\/reports\/[^/]*-interview-prd\.md$/;
const ESCAPE = /%[0-9a-f]{2}/i;
const REPOSITORY = "/repository/";

function resolveLocal(base: string, path: string): string {
  return path.startsWith("/") ? paths.normalize(path).slice(1) : paths.join(base, path);
}

function resolveEncoded(rel: string, path: string): string | undefined {
  const source = Bun.pathToFileURL(`${REPOSITORY}.constitution/${rel}`);
  try {
    const resolved = Bun.fileURLToPath(new URL(path.startsWith("/") ? REPOSITORY + path.slice(1) : path, source));
    return resolved.startsWith(REPOSITORY) ? resolved.slice(REPOSITORY.length) : undefined;
  } catch {
    return undefined;
  }
}

/** Resolve relative to the document's original location and retain the literal query and fragment. */
export function migrateLinkDestination(rel: string, target: string, filenames: boolean): { after: string; review?: string } {
  const path = target.split(/[?#]/, 1)[0] ?? "";
  if (!path || REMOTE.test(path)) return { after: target };

  const source = rel.replace(/^product\//, "prd/");
  const base = paths.dirname(paths.join(".constitution", source));
  const resolved = resolveLocal(base, path);
  let fixed = path;
  if (STAGE1.test(resolved)) {
    fixed = path.replace(/(^|\/)prd(?=\/|$)/g, (match, slash: string, index: number) =>
      resolveLocal(base, path.slice(0, index + match.length)) === ".constitution/prd" ? `${slash}product` : match);
  } else if (filenames && INTERVIEW.test(resolved)) {
    fixed = path.replace(/-interview-prd\.md$/, "-interview-product.md");
  }

  if (ESCAPE.test(path)) {
    const decoded = resolveEncoded(source, path);
    if (!decoded) return { after: target };
    const migrated = STAGE1.test(decoded)
      ? decoded.replace(STAGE1, ".constitution/product")
      : filenames && INTERVIEW.test(decoded) ? decoded.replace(/-interview-prd\.md$/, "-interview-product.md") : decoded;
    if (decoded === migrated) return { after: target };
    if (resolveEncoded(rel, fixed) !== migrated) return { after: target, review: migrated };
  }
  return { after: fixed + target.slice(path.length) };
}

interface Destination {
  start: number;
  end: number;
}

interface Link {
  end: number;
  labelEnd?: number;
  destination?: Destination;
  reference?: string;
}

const OPENING = /\[|(?:[a-z][\w+.-]*:)?\/\/[^\s<>]+/gi;
// Protect quoted URL scalars up to their YAML delimiter. Bare URLs are handled by the prose pass.
const YAML_OPENING = /\[|(?<=")(?:[a-z][\w+.-]*:)?\/\/[^\s<>"]+|(?<=')(?:[a-z][\w+.-]*:)?\/\/[^\s<>']+/gi;
const GAP = /^[ \t]*(?:\r?\n[ \t]*)?/;
const END_OF_LINE = /^[ \t]*\r?(?:\n|$)/;
const BLANK_LINE = /^\r?\n[ \t]*\r?\n/;

function escaped(text: string, index: number): boolean {
  let previous = index - 1;
  while (text[previous] === "\\") previous--;
  return (index - previous) % 2 === 0;
}

function labelEnd(text: string, start: number): number | undefined {
  let depth = 0;
  for (let end = start; end < text.length; end++) {
    const char = text[end];
    if (char === "\\") { end++; continue; }
    if ((char === "\r" || char === "\n") && BLANK_LINE.test(text.slice(end))) break;
    if (char === "[") depth++;
    if (char === "]" && --depth === 0) return end + 1;
  }
  return undefined;
}

function destinationEnd(text: string, start: number): number | undefined {
  const wrapped = text[start] === "<";
  let depth = 0;
  let end = wrapped ? start + 1 : start;
  for (; end < text.length; end++) {
    const char = text[end] ?? "";
    if (char === "\\" && end + 1 < text.length) { end++; continue; }
    if (wrapped) {
      if (char === ">") return end + 1;
      if (char === "<" || /[\r\n]/.test(char)) break;
    } else {
      if (/\s/.test(char) || (char === ")" && depth === 0)) break;
      if (char === "(") depth++;
      if (char === ")") depth--;
    }
  }
  return !wrapped && depth === 0 ? end : undefined;
}

function afterGap(text: string, start: number): number {
  return start + (GAP.exec(text.slice(start))?.[0].length ?? 0);
}

function titleEnd(text: string, start: number, yaml: boolean): number | undefined {
  const opening = text[start];
  const delimiter = yaml && /^(?:\\"|'')/.test(text.slice(start)) ? text.slice(start, start + 2) : opening;
  if (!delimiter || !["(", "'", '"', '\\"', "''"].includes(delimiter)) return undefined;
  const closing = delimiter === "(" ? ")" : delimiter;
  for (let end = start + delimiter.length; end < text.length; end++) {
    const char = text[end];
    if ((char === "\r" || char === "\n") && BLANK_LINE.test(text.slice(end))) break;
    if (text.startsWith(closing, end)) return end + closing.length;
    if (char === "\\") end++;
    else if (opening === "(" && char === "(") break;
  }
  return undefined;
}

function linkAt(text: string, start: number, markdownIndent: number | undefined): Link | undefined {
  if (escaped(text, start)) return undefined;
  const label = labelEnd(text, start);
  if (label === undefined) return undefined;
  const yaml = markdownIndent === undefined;
  const separator = text[label];
  if (separator === "[") {
    const end = labelEnd(text, label);
    return end === undefined ? undefined : { end, labelEnd: label - 1 };
  }
  const inline = separator === "(";
  const reference = () => text.slice(start + 1, label - 1).trim().replace(/\s+/g, " ").toLowerCase();
  if (!inline) {
    if (separator !== ":") return yaml ? undefined : { end: label, labelEnd: label - 1, reference: reference() };
    const lineStart = text.lastIndexOf("\n", start - 1) + 1;
    const indent = text.slice(lineStart, start);
    if (markdownIndent === undefined) {
      if (!/^[ \t]*$/.test(indent)) return undefined;
    } else if (indent.length < markdownIndent || indent.length > markdownIndent + 3 || /[^ ]/.test(indent)) {
      return undefined;
    }
  }

  const rawStart = afterGap(text, label + 1);
  const rawEnd = destinationEnd(text, rawStart);
  if (rawEnd === undefined || (!inline && rawEnd === rawStart)) return undefined;
  const titleStart = afterGap(text, rawEnd);
  const title = titleStart > rawEnd ? titleEnd(text, titleStart, yaml) : undefined;
  let end = title ?? rawEnd;
  if (inline) {
    end = afterGap(text, end);
    if (text[end] !== ")") return undefined;
    end++;
  } else if (!END_OF_LINE.test(text.slice(end))) {
    if (title === undefined || !END_OF_LINE.test(text.slice(rawEnd))) return undefined;
    end = rawEnd;
  }
  const wrapped = text[rawStart] === "<";
  const destination = { start: rawStart + Number(wrapped), end: rawEnd - Number(wrapped) };
  if (inline) return { end, destination, labelEnd: label - 1 };
  return yaml ? { end, destination } : { end, destination, reference: reference() };
}

function findLinks(text: string, markdownIndent: number | undefined): { start: number; link: Link }[] {
  const links: { start: number; link: Link }[] = [];
  const definitions = new Set<string>();
  let coveredUntil = 0;
  for (const match of text.matchAll(markdownIndent === undefined ? YAML_OPENING : OPENING)) {
    const start = match.index;
    if (start < coveredUntil) continue;
    const link = match[0] === "[" ? linkAt(text, start, markdownIndent) : { end: start + match[0].length };
    if (!link) continue;
    if (link.destination && link.reference !== undefined) definitions.add(link.reference);
    if (link.destination || link.reference === undefined) coveredUntil = link.end;
    links.push({ start, link });
  }
  return links.filter(({ link }) => link.reference === undefined || definitions.has(link.reference));
}

/** An image in link text owns a separate destination. Other bracketed text stays part of the label. */
function linkDestinations(text: string, start: number, link: Link, markdownIndent: number | undefined): Destination[] {
  const destinations: Destination[] = [];
  if (link.labelEnd !== undefined) {
    let cursor = start + 1;
    for (let image = text.indexOf("![", cursor); image !== -1 && image < link.labelEnd; image = text.indexOf("![", cursor)) {
      cursor = image + 2;
      if (escaped(text, image)) continue;
      const candidate = linkAt(text, image + 1, markdownIndent);
      if (!candidate?.destination || candidate.end > link.labelEnd) continue;
      destinations.push(candidate.destination);
      cursor = candidate.end;
    }
  }
  if (link.destination) destinations.push(link.destination);
  return destinations;
}

interface ProtectionOptions {
  markdownIndent: (line: number) => number | undefined;
  excluded: ReadonlySet<number>;
  rewrite: (destination: string, line: number) => string;
}

/** Protect link labels, URLs, and titles from the line-based YAML and prose passes. */
export function protectLinks(lines: string[], options: ProtectionOptions): { lines: string[]; restore: (line: string) => string } {
  const original = lines.join("\n");
  let marker = "\uE000";
  while (original.includes(marker)) marker += "\uE000";
  const parts: string[] = [];
  const token = new RegExp(`${marker}(\\d+)\uE001`, "g");
  const restore = (text: string) => text.replace(token, (match, index: string) => parts[Number(index)] ?? match);

  const protectRegion = (firstLine: number, endLine: number): string[] => {
    const text = lines.slice(firstLine, endLine).join("\n");
    const markdownIndent = options.markdownIndent(firstLine);
    let line = firstLine;
    let cursor = 0;
    let masked = "";
    for (const { start, link } of findLinks(text, markdownIndent)) {
      if (start < cursor) continue;
      const prefix = text.slice(cursor, start);
      line += prefix.split("\n").length - 1;
      let offset = start;
      let replacement = "";
      for (const destination of linkDestinations(text, start, link, markdownIndent)) {
        const before = text.slice(destination.start, destination.end);
        const destinationLine = line + text.slice(start, destination.start).split("\n").length - 1;
        replacement += text.slice(offset, destination.start) + options.rewrite(before, destinationLine);
        offset = destination.end;
      }
      replacement += text.slice(offset, link.end);
      const pieces = replacement.split("\n");
      masked += prefix + pieces.map((part) => `${marker}${parts.push(part) - 1}\uE001`).join("\n");
      line += pieces.length - 1;
      cursor = link.end;
    }
    return (masked + text.slice(cursor)).split("\n");
  };

  const masked = [...lines];
  let start = 0;
  while (start < lines.length) {
    if (options.excluded.has(start)) { start++; continue; }
    const markdownIndent = options.markdownIndent(start);
    let end = start + 1;
    while (end < lines.length && !options.excluded.has(end) && options.markdownIndent(end) === markdownIndent) end++;
    for (const [offset, line] of protectRegion(start, end).entries()) masked[start + offset] = line;
    start = end;
  }
  return { lines: masked, restore };
}
