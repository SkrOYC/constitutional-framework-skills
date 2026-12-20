#!/usr/bin/env python3
"""Render all skills for the gemini-app harness into dist/gemini-app/.

Gemini App's Linux sandbox ships Debian 12 (GLIBC 2.36), which cannot execute
the prebuilt skillprism v0.6.0 Linux binary (linked against GLIBC 2.38/2.39).
The default output preserves the development tree for independent checkouts.
Use --package to stage managed uploads under dist/gemini-app-install/.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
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


def install_frontmatter(rendered: str, revision: str) -> str:
    """Adapt the two literal fields read by the managed skill importer."""
    _, header, body = rendered.split("---\n", 2)
    fields = yaml.safe_load(header)
    # A colon followed by a space would start another YAML mapping.
    fields["description"] = fields["description"].replace(": ", " — ")
    lines = header.splitlines()
    for index, line in enumerate(lines):
        key = line.partition(":")[0]
        if key in ("name", "description"):
            lines[index] = f"{key}: {fields[key]}"
    plain = "\n".join(lines)
    if yaml.safe_load(plain) != fields or len(fields["description"]) > 1024:
        raise ValueError(f"Unsafe plain frontmatter for {fields['name']}")
    pin = (
        f"Framework commit `{revision}`. Before delegating, retrieve "
        "`references/gemini-app.md` from `user:constitution-tooling` with "
        "`get_skill_resources` and supply the pinned checkout procedure."
    )
    return f"---\n{plain}\n---\n\n{pin}\n{body}"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--package", action="store_true",
        help="Stage managed uploads in dist/gemini-app-install from a clean Git revision.",
    )
    args = parser.parse_args()
    output = OUT_DIR
    if args.package:
        output = OUT_DIR.with_name("gemini-app-install")
        git = ["git", "-C", str(REPO_ROOT)]
        inputs = ["skills", "scripts/render-gemini-app.py"]
        if subprocess.check_output(git + ["status", "--porcelain", "--", *inputs]):
            sys.exit("Commit skill and renderer changes before packaging so agents can fetch the same revision.")
        revision = subprocess.check_output(git + ["rev-parse", "HEAD"], text=True).strip()

    env = jinja2.Environment(
        keep_trailing_newline=True,
        undefined=jinja2.StrictUndefined,
    )
    env.filters["yaml_str"] = yaml_str
    env.filters["tojson"] = json.dumps

    if output.exists():
        shutil.rmtree(output)
    output.mkdir(parents=True, exist_ok=True)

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

        dest_skill_dir = output / name
        dest_skill_dir.mkdir(parents=True, exist_ok=True)

        for root, _, files in os.walk(skill_dir):
            root_path = Path(root)
            for fn in sorted(files):
                if fn == "skill.yaml":
                    continue
                src = root_path / fn
                rel = src.relative_to(skill_dir)

                if args.package and (
                    rel.parts[:2] == ("assets", "fixtures") or fn.removesuffix(".j2").endswith(".test.ts")
                ):
                    continue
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
                    if args.package and rel == Path("SKILL.md"):
                        rendered = install_frontmatter(rendered, revision)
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
        if args.package and sum(1 for _ in dest_skill_dir.rglob("*")) > 100:
            sys.exit(f"{name} exceeds the Gemini App limit of 100 archive entries")
        rendered_count += 1

    print(f"Rendered {rendered_count} gemini-app skills into {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
