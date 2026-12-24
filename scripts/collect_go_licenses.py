from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

LICENSE = re.compile(r"(?:un)?licen[sc]e|copying", re.IGNORECASE)
NOTICE = re.compile(r"(?:un)?licen[sc]e|copying|copyright|notice|patents", re.IGNORECASE)


def go(*args: str) -> str:
    return subprocess.run(
        ["go", *args], stdout=subprocess.PIPE, encoding="utf-8", check=True
    ).stdout.strip()


def linked_modules(binary: str) -> list[tuple[str, Path]]:
    paths = [module["Path"] for module in json.loads(go("version", "-m", "-json", binary))["Deps"]]
    modules = go("list", "-m", "-f", "{{.Path}} {{.Version}}\t{{.Dir}}", *paths).splitlines()
    return [(title, Path(directory)) for title, directory in (line.split("\t") for line in modules)]


def module_notices(directory: Path) -> list[Path]:
    # The go command never builds a testdata directory.
    return sorted(
        path
        for path in directory.rglob("*")
        if NOTICE.match(path.name)
        and path.suffix != ".go"
        and path.is_file()
        and "testdata" not in path.relative_to(directory).parts
    )


def section(title: str, directory: Path, notices: list[Path]) -> str:
    return "\n".join(
        f"{'=' * 80}\n{title}: {path.relative_to(directory).as_posix()}\n{'=' * 80}\n\n"
        f"{path.read_text(encoding='utf-8')}\n"
        for path in notices
    )


def main(argv: list[str]) -> int:
    binary, output = argv[1], Path(argv[2])
    goroot = Path(go("env", "GOROOT"))
    sections = [section(go("env", "GOVERSION"), goroot, [goroot / "LICENSE", goroot / "PATENTS"])]
    unlicensed = []
    for title, directory in linked_modules(binary):
        notices = module_notices(directory)
        if not any(LICENSE.match(notice.name) for notice in notices if notice.parent == directory):
            unlicensed.append(title)
        sections.append(section(title, directory, notices))

    if unlicensed:
        print(f"No license file in modules linked into {binary}:", file=sys.stderr)
        for title in unlicensed:
            print(f"- {title}", file=sys.stderr)
        return 1

    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n".join(sections), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
