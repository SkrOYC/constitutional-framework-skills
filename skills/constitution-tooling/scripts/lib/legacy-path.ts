// Legacy v2 paths permit redundant separators and dot segments, but never traversal.
export function safeRelativePath(value: string): string | undefined {
  if (!value || value.startsWith("/") || /[\x00-\x1f\\*?{}[\]#:]/.test(value)) return;
  const parts = value.split("/");
  if (parts.some((part) => part === ".." || part.trim() !== part)) return;
  const normalized = parts.filter((part) => part && part !== ".").join("/");
  return normalized || undefined;
}

export function legacyStage3Path(value: string): string | undefined {
  const normalized = safeRelativePath(value)?.replace(/^\.constitution\//, "");
  return normalized?.startsWith("tech-spec/") && normalized !== "tech-spec/changelog.yaml" ? normalized : undefined;
}

// File references cannot use a directory spelling.
export function safeRelativeFilePath(value: string): string | undefined {
  const last = value.split("/").at(-1);
  return last && last !== "." ? safeRelativePath(value) : undefined;
}

export function legacyStage3FilePath(value: string): string | undefined {
  return safeRelativeFilePath(value) ? legacyStage3Path(value) : undefined;
}
