#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd -- "$repo_root"

version_file="$repo_root/VERSION"
if [[ ! -f "$version_file" ]]; then
  printf 'Missing %s; cannot determine the plugin version\n' "$version_file" >&2
  exit 1
fi
plugin_version="$(tr -d '[:space:]' < "$version_file")"
if [[ -z "$plugin_version" ]]; then
  printf '%s is empty; cannot determine the plugin version\n' "$version_file" >&2
  exit 1
fi
bun "$repo_root/scripts/sync-skill-versions.ts" --check
export SKILLPRISM_VERSION=0.6.0
bunx skillprism@0.6.0 build --force

skill_count="$(find dist/devin-cloud -mindepth 2 -maxdepth 2 -name SKILL.md -type f | wc -l)"
if [[ "$skill_count" -ne 14 ]]; then
  printf 'Expected 14 Devin Cloud skills, found %s\n' "$skill_count" >&2
  exit 1
fi

plugin_dir="$repo_root/dist/devin-cloud-plugin"
rm -rf -- "$plugin_dir"
mkdir -p -- "$plugin_dir/.devin-plugin" "$plugin_dir/skills"
cp -R -- "$repo_root/dist/devin-cloud/." "$plugin_dir/skills/"
printf '{"name":"constitutional-framework-skills","version":"%s","description":"Constitution-driven planning, execution, and independent review skills for Devin cloud sessions.","platforms":["cloud"]}\n' "$plugin_version" > "$plugin_dir/.devin-plugin/plugin.json"
printf 'Packaged 14 skills into %s\n' "$plugin_dir"
