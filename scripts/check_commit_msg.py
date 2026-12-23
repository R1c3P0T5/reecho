from __future__ import annotations

import re
import sys
from pathlib import Path

ALLOWED_TYPES = (
    "feat",
    "fix",
    "perf",
    "refactor",
    "docs",
    "test",
    "build",
    "ci",
    "style",
    "chore",
)

MAX_HEADER_LENGTH = 72
MAX_BODY_LINE_LENGTH = 72

HEADER = re.compile(r"(?P<type>[a-z]+)(?:\([a-z0-9_-]+\))?!?: (?P<subject>\S.*)")
AI_TRAILER = re.compile(
    r"^(?:Co-Authored-By:.*(?:anthropic|claude|openai|codex)|Claude-Session:)",
    re.IGNORECASE | re.MULTILINE,
)
SCISSORS = re.compile(r"^# -+ >8 -+$", re.MULTILINE)
CLAUSE_OBJECT = re.compile(r"[a-z-]+ (?:what|whether|which|who|whom|when|where|why|how)\b")
FIRST_WORD = re.compile(r"[a-z][a-z0-9-]*")
UNBREAKABLE = re.compile(r"https?://\S+|(?:BREAKING CHANGE|[A-Za-z][A-Za-z0-9-]*)(?:: | #).+")

VAGUE_SUBJECTS = frozenset({"misc changes", "stuff", "updates", "fixes"})
IMPERATIVE_ED = frozenset({"embed", "exceed", "proceed", "speed"})


def check_subject(subject: str) -> list[str]:
    errors = []
    first_word = subject.split()[0]

    if subject.casefold() in VAGUE_SUBJECTS or re.fullmatch(r"update \S+", subject):
        errors.append("Subject is too vague. Name the action and its object.")
    if CLAUSE_OBJECT.match(subject):
        errors.append("Subject must not take a clause as its object. Name the thing acted on.")
    if subject.endswith((".", "!", "?")):
        errors.append("Subject must not end with punctuation.")

    if not FIRST_WORD.fullmatch(first_word):
        errors.append("Subject must start with a lowercase imperative verb.")
    elif (
        first_word.endswith("ed") and len(first_word) > 4 and first_word not in IMPERATIVE_ED
    ) or (first_word.endswith("ing") and len(first_word) > 5):
        errors.append("Subject must use the imperative mood, as in 'add' and not 'added'.")

    return errors


def check_body(lines: list[str]) -> list[str]:
    errors = []
    if lines and lines[0].strip():
        errors.append("Body must be separated from the header by a blank line.")

    for number, line in enumerate(lines, start=2):
        if len(line) > MAX_BODY_LINE_LENGTH and not UNBREAKABLE.fullmatch(line.strip()):
            errors.append(
                f"Body line {number} must be at most {MAX_BODY_LINE_LENGTH} characters "
                f"(got {len(line)})."
            )
    return errors


def check_message(message: str) -> list[str]:
    message = SCISSORS.split(message, maxsplit=1)[0]
    lines = [line for line in message.splitlines() if not line.startswith("#")]
    if not any(line.strip() for line in lines):
        return ["Commit message must not be empty."]

    header = re.sub(r"^(?:(?:fixup|squash|amend)! )+", "", lines[0])
    if header.startswith(("Merge ", "Revert ")):
        return []

    errors = []
    if AI_TRAILER.search(message):
        errors.append("Commit message must not carry an AI signature.")
    if len(header) > MAX_HEADER_LENGTH:
        errors.append(f"Header must be at most {MAX_HEADER_LENGTH} characters (got {len(header)}).")

    match = HEADER.fullmatch(header)
    if match is None:
        errors.append("Header must follow 'type(scope): subject' or 'type: subject'.")
    else:
        if match["type"] not in ALLOWED_TYPES:
            errors.append(f"Type '{match['type']}' must be one of: {', '.join(ALLOWED_TYPES)}.")
        errors += check_subject(match["subject"])

    return errors + check_body(lines[1:])


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print("Usage: check_commit_msg.py <commit-message-file>", file=sys.stderr)
        return 2

    errors = check_message(Path(argv[1]).read_text(encoding="utf-8"))
    if not errors:
        return 0

    print("Commit message rejected:", file=sys.stderr)
    for error in errors:
        print(f"- {error}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
