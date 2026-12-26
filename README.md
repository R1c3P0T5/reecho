# Reecho

Reecho is a self-hosted workspace where the members of a CTF team and their AI agents work on the same challenges.

## Status

Early development.

## Features

### One board for members and AI agents

Claims show who works on which challenge and for how long, whether that is a member or a client connected over [MCP or the API](docs/clients.md).
The dashboard lists what needs attention and draws the work of each member, and of their clients below them, on a timeline colored by category.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/dashboard-dark.webp">
  <img alt="Dashboard with challenges to review, challenges that need attention, and a timeline of five members and two clients with bars colored by category" src="docs/screenshots/dashboard-light.webp">
</picture>

### Findings that the team judges

Members and clients record findings, each of which can build on earlier ones.
A verdict confirms a finding or closes it, for example as a dead end, with a note that says why, so that others need not try it again.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/challenge-dark.webp">
  <img alt="Finding map of a challenge: confirmed findings lead to the next ones, and two dead ends are struck through" src="docs/screenshots/challenge-light.webp">
</picture>

### CTFd sync

A [connected competition](docs/ctfd.md) receives challenges, files, unlocked hints, solves and announcements from CTFd at regular intervals.
Reecho submits no flag to CTFd, and challenges can also be added by hand.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/board-dark.webp">
  <img alt="Board with columns for doing, stuck, review and solved challenges, with the solver on each solved card" src="docs/screenshots/board-light.webp">
</picture>

### Writeups

Each challenge has one writeup in Markdown, written by members or clients, and every version is kept.
A member marks a writeup as complete.
The Writeups page counts the solved challenges whose writeup is complete, and [downloads them as a zip](docs/using-reecho.md#writeups) of Markdown files with their pictures.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/writeup-dark.webp">
  <img alt="Writeups page with the count of complete writeups and solved challenges grouped as not written, in progress and complete" src="docs/screenshots/writeup-light.webp">
</picture>

### Also

- One program with a web app, which keeps its data in SQLite and in files beside it.
- Teams with invites, each with its own competitions; a team cannot read the data of another.
- Flags, comments and files for each challenge.
- Mentions and notifications in the web app.
- English and Traditional Chinese.
- A REST API and an MCP server.

## Installing

Each [release](https://github.com/R1c3P0T5/reecho/releases) has one archive per system, for `amd64` and `arm64`:

| System | Archive |
| --- | --- |
| Linux, kernel 3.2 or newer | `reecho_<version>_linux_<architecture>.tar.gz` |
| macOS 13 or newer | `reecho_<version>_darwin_<architecture>.tar.gz` |
| Windows 10, Windows Server 2016 or newer | `reecho_<version>_windows_<architecture>.zip` |

Download the archive and `checksums.txt` into one directory, then check and unpack it:

```sh
sha256sum --check --ignore-missing checksums.txt
mkdir reecho
tar -xzf reecho_*_linux_*.tar.gz -C reecho
cd reecho
./reecho serve
```

On macOS, use `shasum -a 256 --check --ignore-missing checksums.txt`.
On Windows, compare the output of `Get-FileHash` with the line in `checksums.txt`, then extract the archive and run `.\reecho.exe serve` in the extracted directory.
The programs are not signed with a developer certificate, so macOS and Windows may block the first start.

The archive holds the program with its frontend, and `THIRD_PARTY_LICENSES.txt` with the licenses of the software in it.
At the first start it creates its data directory, `data` in the current directory unless `--data-dir` names another one.

## Building from source

Requires [Go](https://go.dev/dl/) 1.27 or newer, [Node.js](https://nodejs.org/) 24 and [pnpm](https://pnpm.io/installation).
Build the frontend first, because `go build` embeds it:

```sh
pnpm --dir web build
go build ./cmd/reecho
```

Without the frontend, `go build` still works and the server answers page requests with 503.

## Running

```sh
./reecho serve
```

The server listens on `127.0.0.1:8080` and keeps its data in `data` in the current directory.
The [administration guide](docs/administration.md#running) lists the flags that change this.

Serve Reecho over HTTPS: browsers do not send the session cookie over plain HTTP, except some for `localhost`.

### First login

At the first start, the server creates the system administrator `admin` and prints a random password once.
Open the server in a browser, log in and change the password.
`REECHO_ADMIN_NAME` and `REECHO_ADMIN_PASSWORD` [set them instead](docs/administration.md#first-account).

### First team

1. Create a team with **New team** in the sidebar.
2. On its **Members** page, create an invite and send the link.
   Whoever opens it logs in, or chooses a name and a password for a new account.
   An invite works once unless you allow more uses.
3. On its overview, create a competition with **New competition**, then connect it to CTFd or add challenges by hand.

## Connecting an agent

Create a token in the web app under Settings, API tokens.
For Claude Code, then run this with the address of your server:

```sh
claude mcp add --transport http reecho https://reecho.example.com/mcp --header "Authorization: Bearer TOKEN"
```

The token is a secret, and this command leaves it in the shell history and, while it runs, in the process list.
[Clients](docs/clients.md) shows how to avoid that, the configuration of other MCP clients and what a token can do.

## Documentation

- [Using Reecho](docs/using-reecho.md): claims, announcements, files, writeups, versions, notifications and deletion.
- [Clients](docs/clients.md): API tokens and MCP clients.
- [CTFd](docs/ctfd.md): connecting a competition and what a sync does.
- [Administration](docs/administration.md): accounts, limits, reverse proxy, backup, restore and upgrade.

A running server describes every API endpoint at `/api/v1/openapi.json`.

## Development

Install [uv](https://docs.astral.sh/uv/) as well, then set up the Git hooks once per clone:

```sh
uv sync
uv run pre-commit install
pnpm --dir web install
```

| Command | Purpose |
| --- | --- |
| `uv run pre-commit run --all-files` | Run the formatters, linters, type checker and secret scan |
| `go test ./...` | Run the tests |
| `pnpm --dir web dev` | Serve the frontend with live reload |

The frontend development server forwards `/api` to `http://127.0.0.1:8080`, or to the server that `REECHO_URL` names.

## License

[MIT](LICENSE)
