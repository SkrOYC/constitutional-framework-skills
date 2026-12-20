#!/usr/bin/env python3
"""Render all skills for the gemini-app harness into dist/gemini-app/.

Gemini App's Linux sandbox ships Debian 12 (GLIBC 2.36), which cannot execute
the prebuilt skillprism v0.6.0 Linux binary (linked against GLIBC 2.38/2.39).
This script renders the exact same skillprism templates using Python's jinja2
and validates name/description limits and rendered output so Gemini App can
install each directory under dist/gemini-app/<skill>/ via skills:save_skill.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import sys
from pathlib import Path

import jinja2
import yaml

REPO_ROOT = Path(__file__).resolve().parent.parent
SKILLS_DIR = REPO_ROOT / "skills"
OUT_DIR = REPO_ROOT / "dist" / "gemini-app"
NAME_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$")


def yaml_str(val: object) -> str:
    s = str(val)
    if (
        any(c in s for c in ":\n\"'#{}[]&*!|>%@`")
        or s.startswith((" ", "-", "?"))
        or s.endswith(" ")
    ):
        return json.dumps(s)
    return f"'{s}'"


def main() -> int:
    env = jinja2.Environment(
        keep_trailing_newline=True,
        undefined=jinja2.StrictUndefined,
    )
    env.filters["yaml_str"] = yaml_str
    env.filters["tojson"] = json.dumps

    if OUT_DIR.exists():
        shutil.rmtree(OUT_DIR)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    skill_dirs = sorted(p for p in SKILLS_DIR.iterdir() if p.is_dir())
    rendered_count = 0

    for skill_dir in skill_dirs:
        skill_yaml = skill_dir / "skill.yaml"
        if not skill_yaml.is_file():
            print(f"ERROR: missing {skill_yaml}", file=sys.stderr)
            return 1

        meta = yaml.safe_load(skill_yaml.read_text(encoding="utf-8"))
        name = str(meta["name"])
        description = str(meta["description"])

        if len(name) > 64 or not NAME_RE.match(name):
            print(f"ERROR: invalid Gemini skill name: {name!r}", file=sys.stderr)
            return 1
        if len(description) > 1024:
            print(
                f"ERROR: description for {name} exceeds 1024 chars ({len(description)})",
                file=sys.stderr,
            )
            return 1

        ctx = {
            "harness": {"id": "gemini-app"},
            "skill_name": name,
            "skill_description": description,
            "metadata": meta.get("metadata", {}),
        }

        dest_skill_dir = OUT_DIR / name
        dest_skill_dir.mkdir(parents=True, exist_ok=True)

        for root, _, files in os.walk(skill_dir):
            root_path = Path(root)
            for fn in sorted(files):
                if fn == "skill.yaml":
                    continue
                src = root_path / fn
                rel = src.relative_to(skill_dir)

                if fn == "SKILL.md" or fn.endswith(".j2"):
                    raw = src.read_text(encoding="utf-8")
                    rendered = env.from_string(raw).render(**ctx)
                    if not rendered.strip():
                        continue
                    if "{{" in rendered or "{%" in rendered:
                        print(
                            f"ERROR: unrendered Jinja tag in {name}/{rel}",
                            file=sys.stderr,
                        )
                        return 1
                    out_rel = Path(str(rel)[:-3]) if fn.endswith(".j2") else rel
                    dst = dest_skill_dir / out_rel
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    dst.write_text(rendered, encoding="utf-8")
                else:
                    # skillprism copies non-.j2 files only inside subdirectories
                    if len(rel.parts) == 1:
                        continue
                    dst = dest_skill_dir / rel
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(src, dst)

        if not (dest_skill_dir / "SKILL.md").is_file():
            print(f"ERROR: missing rendered SKILL.md for {name}", file=sys.stderr)
            return 1
        rendered_count += 1

    print(f"Rendered {rendered_count} gemini-app skills into {OUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
