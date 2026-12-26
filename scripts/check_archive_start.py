"""Unpacks the release archive of this system as the README says and uses the server in it."""

from __future__ import annotations

import json
import os
import platform
import re
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

WINDOWS = sys.platform == "win32"
FILE = bytes(range(256)) * 4096
BOUNDARY = "archive-start-boundary"
NEW_PASSWORD = "archive-start-changed"
RESET_PASSWORD = "archive-start-reset"
LISTENING = re.compile(r"listening on (http://127\.0\.0\.1:\d+)")
PASSWORD = re.compile(r"^Password: (\S+)", re.MULTILINE)
# A proxy from the environment must not see requests to this machine.
HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def run(*command: str | Path, **options) -> str:
    print("$", *command, flush=True)
    return subprocess.run(
        command, check=True, stdout=subprocess.PIPE, encoding="utf-8", timeout=120, **options
    ).stdout


def unpack(archives: Path, into: Path) -> Path:
    """Checks the archive of this system against checksums.txt and returns the program in it."""
    system = platform.system().lower()
    machine = platform.machine().lower()
    architecture = {"x86_64": "amd64", "aarch64": "arm64"}.get(machine, machine)
    extension = "zip" if WINDOWS else "tar.gz"
    [archive] = archives.glob(f"reecho_*_{system}_{architecture}.{extension}")
    into.mkdir()

    if WINDOWS:
        # The paths go through the environment, where PowerShell does not parse them.
        env = os.environ | {"ARCHIVE": str(archive), "TARGET": str(into)}
        powershell = ("pwsh", "-NoProfile", "-NonInteractive", "-Command")
        digest = run(*powershell, "(Get-FileHash $env:ARCHIVE).Hash", env=env).strip().lower()
        if f"{digest}  {archive.name}" not in (archives / "checksums.txt").read_text().splitlines():
            raise SystemExit(f"checksums.txt has no line with the hash {digest} of {archive.name}")
        run(*powershell, "Expand-Archive $env:ARCHIVE $env:TARGET", env=env)
    else:
        check = ["shasum", "-a", "256"] if system == "darwin" else ["sha256sum"]
        print(run(*check, "--check", "--ignore-missing", "checksums.txt", cwd=archives))
        run("tar", "-xzf", archive.resolve(), "-C", into)
    return into / ("reecho.exe" if WINDOWS else "reecho")


class Server:
    def __init__(self, program: Path, log: Path):
        self.log = log
        with log.open("wb") as output:
            self.process = subprocess.Popen(
                # Port 0 takes a free one; the data directory stays the default one.
                [program, "serve", "--addr", "127.0.0.1:0"],
                cwd=program.parent,
                env=environment(),
                stdin=subprocess.DEVNULL,
                stdout=output,
                stderr=subprocess.STDOUT,
                # Windows sends a console event only to a process group.
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if WINDOWS else 0,
            )
        self.url = self.wait_for(LISTENING)

    def output(self) -> str:
        return self.log.read_text(encoding="utf-8", errors="replace")

    def wait_for(self, pattern: re.Pattern) -> str:
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            if match := pattern.search(self.output()):
                return match[1]
            if self.process.poll() is not None:
                break
            time.sleep(0.1)
        self.kill()
        raise SystemExit(f"no line matches {pattern.pattern!r} in:\n{redact(self.output())}")

    def stop(self) -> None:
        # A new process group ignores Ctrl+C. The Go runtime reports Ctrl+Break as an interrupt too.
        self.process.send_signal(signal.CTRL_BREAK_EVENT if WINDOWS else signal.SIGINT)
        code = self.process.wait(timeout=30)
        if code != 0 or "stopped" not in self.output():
            raise SystemExit(f"stop ended with code {code}:\n{redact(self.output())}")
        print("stopped the server", flush=True)

    def kill(self) -> None:
        if self.process.poll() is None:
            self.process.kill()
            self.process.wait()


def environment() -> dict[str, str]:
    return {k: v for k, v in os.environ.items() if not k.startswith("REECHO_")}


def redact(output: str) -> str:
    return PASSWORD.sub("Password: (hidden)", output)


class Client:
    def __init__(self, url: str, name: str, password: str):
        self.url = url + "/api/v1"
        self.cookie = ""
        headers, account = self.send("POST", "/session", {"name": name, "password": password})
        # The cookie is for HTTPS only, so a cookie jar would not send it back here.
        self.cookie = headers["Set-Cookie"].split(";")[0]
        self.account = json.loads(account)
        print(f"logged in as {name}", flush=True)

    def send(self, method: str, path: str, body=None, content_type="application/json"):
        if body is not None and not isinstance(body, bytes):
            body = json.dumps(body).encode()
        request = urllib.request.Request(self.url + path, data=body, method=method)
        request.add_header("Content-Type", content_type)
        request.add_header("Cookie", self.cookie)
        print(method, path, flush=True)
        with HTTP.open(request, timeout=30) as response:
            return response.headers, response.read()

    def create(self, path: str, body: dict) -> dict:
        return json.loads(self.send("POST", path, body)[1])

    def upload(self, challenge: str, name: str, content: bytes) -> str:
        """Returns the path of the download."""
        form = (
            f"--{BOUNDARY}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="{name}"\r\n'
            "Content-Type: application/octet-stream\r\n\r\n"
        ).encode() + content
        form += f"\r\n--{BOUNDARY}--\r\n".encode()
        content_type = f"multipart/form-data; boundary={BOUNDARY}"
        path = f"/challenges/{challenge}/attachments"
        attachment = json.loads(self.send("POST", path, form, content_type)[1])
        version = attachment["versions"][-1]["version"]
        return f"/attachments/{attachment['id']}/versions/{version}"

    def check_download(self, path: str) -> None:
        if self.send("GET", path)[1] != FILE:
            raise SystemExit("the downloaded file differs from the uploaded one")


def check(program: Path, logs: Path) -> None:
    server = Server(program, logs / "first.log")
    try:
        password = server.wait_for(PASSWORD)
        client = Client(server.url, "admin", password)
        change = {"current_password": password, "new_password": NEW_PASSWORD}
        client.send("PUT", "/me/password", change)
        team = client.create("/teams", {"handle": "archive", "name": "Archive"})
        competition = client.create(
            f"/teams/{team['id']}/competitions", {"handle": "start", "name": "Start"}
        )
        challenge = client.create(
            f"/competitions/{competition['id']}/challenges", {"name": "Challenge"}
        )
        download = client.upload(challenge["id"], "file.bin", FILE)
        client.check_download(download)
        server.stop()
    finally:
        server.kill()

    server = Server(program, logs / "second.log")
    try:
        if PASSWORD.search(server.output()):
            raise SystemExit("the second start created a new account")
        client = Client(server.url, "admin", NEW_PASSWORD)
        client.check_download(download)
        run(
            program,
            "passwd",
            "admin",
            cwd=program.parent,
            env=environment(),
            input=RESET_PASSWORD + "\n",
        )
        Client(server.url, "admin", RESET_PASSWORD)
        server.stop()
    finally:
        server.kill()


def main(argv: list[str]) -> int:
    archives = Path(argv[1]).resolve()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as temporary:
        directory = Path(temporary)
        program = unpack(archives, directory / "reecho")
        check(program, directory)
    print(f"the archive works on {platform.platform()}, {platform.machine()}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
