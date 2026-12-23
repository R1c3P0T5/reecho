from __future__ import annotations

import re
import subprocess
import sys

from check_commit_msg import ALLOWED_TYPES

MAX_WORDS = 4
MAX_SLUG_LENGTH = 30

BRANCH = re.compile(r"(?P<type>[a-z]+)/(?P<slug>[a-z0-9]+(?:-[a-z0-9]+)*)")


def check_branch(name: str) -> list[str]:
    if name in {"main", "HEAD"}:
        return []

    match = BRANCH.fullmatch(name)
    if match is None or match["type"] not in ALLOWED_TYPES:
        return [f"Name must follow 'type/few-words' with type one of: {', '.join(ALLOWED_TYPES)}."]

    errors = []
    slug = match["slug"]
    words = slug.count("-") + 1
    if words > MAX_WORDS:
        errors.append(f"Name must be at most {MAX_WORDS} words after the type (got {words}).")
    if len(slug) > MAX_SLUG_LENGTH:
        errors.append(
            f"Name must be at most {MAX_SLUG_LENGTH} characters after the type (got {len(slug)})."
        )
    return errors


def current_branch() -> str:
    return subprocess.run(
        ["git", "rev-parse", "--abbrev-ref", "HEAD"], capture_output=True, text=True, check=True
    ).stdout.strip()


def main(argv: list[str]) -> int:
    name = argv[1] if len(argv) > 1 else current_branch()
    errors = check_branch(name)
    if not errors:
        return 0

    print(f"Branch name '{name}' rejected:", file=sys.stderr)
    for error in errors:
        print(f"- {error}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
