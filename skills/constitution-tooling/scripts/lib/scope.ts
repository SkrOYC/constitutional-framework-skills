import { statSync } from "node:fs";
import { areasOverlap, ownsFile } from "./glob.ts";
import { repositoryPath, type Model } from "./model.ts";

/** Compare ownership using concrete matching when either area resolves to a file. */
export function scopeAreasOverlap(m: Model, a: string, b: string): boolean {
  const isFile = (path: string): boolean => {
    if (/[*?]/.test(path)) return false;
    try { return statSync(repositoryPath(m, path)).isFile(); } catch { return false; }
  };
  if (isFile(a)) return ownsFile(b, a);
  if (isFile(b)) return ownsFile(a, b);
  return areasOverlap(a, b);
}
