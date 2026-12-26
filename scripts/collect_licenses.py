from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
ALLOWED = ("Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "MIT", "OFL-1.1")
GO_LICENSES = "github.com/google/go-licenses/v2@v2.0.1"
# Both emit code of their own into the bundle without being imported.
EMITTING_TOOLS = ("vite", "vite/../rolldown")

LICENSE = re.compile(r"licen[sc]e|copying", re.IGNORECASE)
NOTICE = re.compile(r"licen[sc]e|copying|copyright|notice|patents", re.IGNORECASE)
CSS_IMPORT = re.compile(r"""^@import ["']((?:@[\w.-]+/)?\w[\w.-]*)""", re.MULTILINE)


def go(*args: str, env: dict[str, str] | None = None) -> str:
    return subprocess.run(
        ["go", *args], stdout=subprocess.PIPE, encoding="utf-8", check=True, env=env
    ).stdout.strip()


def section(title: str, text: str) -> str:
    return f"{'=' * 80}\n{title}\n{'=' * 80}\n\n{text.strip()}\n"


def check_go_licenses(build: dict) -> None:
    """Fails on a module whose license is not allowed."""
    target = {s["Key"]: s["Value"] for s in build["Settings"] if s["Key"].isupper()}
    # GoReleaser runs this for all targets at once, and Windows does not replace a running program.
    tools = ROOT / "dist" / "tools" / f"{target['GOOS']}_{target['GOARCH']}"
    host = {k: v for k, v in os.environ.items() if k not in ("GOOS", "GOARCH")}
    go("install", GO_LICENSES, env=host | {"GOBIN": str(tools)})
    subprocess.run(
        [tools / "go-licenses", "check", "./cmd/reecho", f"--allowed_licenses={','.join(ALLOWED)}"],
        cwd=ROOT,
        env=os.environ | target,
        check=True,
    )


def module_notices(directory: Path) -> list[Path]:
    # The go command never builds a testdata directory.
    return sorted(
        path
        for path in directory.rglob("*")
        if NOTICE.search(path.name)
        and path.suffix != ".go"
        and path.is_file()
        and "testdata" not in path.relative_to(directory).parts
    )


def go_sections(build: dict) -> list[str]:
    goroot = Path(go("env", "GOROOT"))
    paths = [module["Path"] for module in build["Deps"]]
    modules = go("list", "-m", "-f", "{{.Path}} {{.Version}}\t{{.Dir}}", *paths).splitlines()
    linked = [(go("env", "GOVERSION"), goroot, [goroot / "LICENSE", goroot / "PATENTS"])]
    for line in modules:
        title, directory = line.split("\t")
        notices = module_notices(Path(directory))
        if not any(LICENSE.search(n.name) and n.parent == Path(directory) for n in notices):
            raise SystemExit(f"No license file in module {title}")
        linked.append((title, Path(directory), notices))
    return [
        section(
            f"{title}: {path.relative_to(directory).as_posix()}", path.read_text(encoding="utf-8")
        )
        for title, directory, notices in linked
        for path in notices
    ]


def bundled_packages() -> list[dict]:
    """The packages that the frontend build reports for its JavaScript."""
    return json.loads((WEB / "build/dist/licenses.json").read_text(encoding="utf-8"))


def worker_packages() -> list[str]:
    """The directories of the packages in the workers of the frontend, below node_modules."""
    reports = (WEB / "build/dist/assets").glob("worker-packages-*.json")
    return sorted({p for report in reports for p in json.loads(report.read_text(encoding="utf-8"))})


def installed_package(path: str) -> dict:
    """A package whose code is in the bundle and that the build does not report."""
    # pnpm places the dependencies of a package beside its real directory.
    head, _, sibling = path.partition("/../")
    directory = WEB / "node_modules" / head
    if sibling:
        directory = directory.resolve().parent / sibling
    manifest = json.loads((directory / "package.json").read_text(encoding="utf-8"))
    texts = [p.read_text(encoding="utf-8") for p in directory.iterdir() if LICENSE.match(p.name)]
    # Vite appends the licenses of the code inside its own tool.
    text = "\n".join(texts).split("\n# Licenses of bundled dependencies")[0]
    return {
        "name": manifest["name"],
        "version": manifest["version"],
        "identifier": manifest.get("license"),
        "text": text,
    }


def npm_sections() -> list[str]:
    stylesheets = "".join(p.read_text(encoding="utf-8") for p in (WEB / "src").rglob("*.css"))
    imported = sorted(set(CSS_IMPORT.findall(stylesheets)))
    unreported = (*imported, *EMITTING_TOOLS, *worker_packages())
    packages = bundled_packages() + [installed_package(p) for p in unreported]
    failures = [
        f"{p['name']} {p['version']}: {p.get('identifier')}"
        for p in packages
        if p.get("identifier") not in ALLOWED or not p.get("text", "").strip()
    ]
    if failures:
        raise SystemExit("License missing or not allowed:\n" + "\n".join(failures))
    return [
        section(f"{p['name']} {p['version']} ({p['identifier']})", p["text"])
        for p in sorted(packages, key=lambda p: p["name"])
    ]


def main(argv: list[str]) -> int:
    binary, output = argv[1], Path(argv[2])
    build = json.loads(go("version", "-m", "-json", binary))
    check_go_licenses(build)
    # Terms that linked Go code names only in its source.
    go_notices = (ROOT / "licenses" / "go-notices.txt").read_text(encoding="utf-8")
    # Shiki does not ship the terms of the grammars that it collects.
    grammar_notices = (ROOT / "licenses" / "grammar-notices.txt").read_text(encoding="utf-8")
    sections = [*go_sections(build), go_notices, *npm_sections(), grammar_notices]
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n".join(sections), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
